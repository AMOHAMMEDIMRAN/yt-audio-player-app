import type { Request, Response } from "express";
import { Readable } from "stream";
import { once } from "events";
import { AppError } from "../utils/appError";
import { isVideoId, parseYoutubeUrl } from "../utils/youtube";
import { CATALOG, LANGUAGES } from "../utils/catalog";
import { toTrack, videoIdSchema } from "../utils/track";
import { YoutubeService } from "../services/youtube.service";

// YouTube slows large requests to a crawl, so audio is fetched in pieces.
const CHUNK = 1024 * 1024;

async function fetchChunk(
  videoId: string,
  start: number,
  end: number,
  signal: AbortSignal,
) {
  const request = async () => {
    const info = await YoutubeService.getAudioInfo(videoId);
    return fetch(info.audioUrl, {
      headers: { ...info.headers, Range: `bytes=${start}-${end}` },
      signal,
    });
  };

  let upstream = await request();

  // The cached link may have expired; get a new one and try once more.
  if (upstream.status === 403 || upstream.status === 410) {
    await upstream.body?.cancel();
    YoutubeService.forgetAudioInfo(videoId);
    upstream = await request();
  }

  return upstream;
}

function artistName(req: Request) {
  const name = String(req.query.name ?? "").trim().slice(0, 100);
  if (!name) throw new AppError("Artist name is required", 400);
  return name;
}

export class YoutubeController {
  static async convert(req: Request, res: Response) {
    const link = parseYoutubeUrl(req.body?.url);

    if (link.listId) {
      const { title, entries } = await YoutubeService.getPlaylist(link);
      const found = entries.findIndex((e) => e.videoId === link.videoId);
      const startIndex = Math.max(found, 0);

      // Look up the first track now, so the player does not time out waiting.
      // If it fails, the player skips it like any other broken track.
      await YoutubeService.getAudioInfo(entries[startIndex]!.videoId).catch(() => {});

      res.json({
        success: true,
        data: { title, startIndex, tracks: entries.map(toTrack) },
      });
      return;
    }

    const videoId = link.videoId!;
    const { title, duration } = await YoutubeService.getAudioInfo(videoId);

    res.json({
      success: true,
      data: {
        title,
        startIndex: 0,
        tracks: [toTrack({ videoId, title, duration: Math.round(duration ?? 0) })],
      },
    });
  }

  static async search(req: Request, res: Response) {
    const query = String(req.query.q ?? "").trim().slice(0, 200);
    if (!query) throw new AppError("Type something to search", 400);

    const songs = await YoutubeService.search(query);
    res.json({ success: true, data: songs.map(toTrack) });
  }

  static async mix(req: Request, res: Response) {
    const videoId = videoIdSchema.parse(req.params.videoId);
    const songs = await YoutubeService.getMix(videoId);
    res.json({ success: true, data: songs.map(toTrack) });
  }

  static async languages(req: Request, res: Response) {
    res.json({ success: true, data: LANGUAGES });
  }

  static async trending(req: Request, res: Response) {
    const language = String(req.query.language ?? "");
    if (!LANGUAGES.includes(language)) throw new AppError("Unknown language", 400);
    const songs = await YoutubeService.trending(language);
    res.json({ success: true, data: songs.map(toTrack) });
  }

  static async artists(req: Request, res: Response) {
    const wanted = String(req.query.languages ?? "").split(",");
    const names = wanted.flatMap((l) => CATALOG[l] ?? []);
    res.json({ success: true, data: [...new Set(names)] });
  }

  static async artistSongs(req: Request, res: Response) {
    const songs = await YoutubeService.artistSongs(artistName(req));
    res.json({ success: true, data: songs.map(toTrack) });
  }

  static async artistImage(req: Request, res: Response) {
    const image = await YoutubeService.artistImage(artistName(req));
    if (!image) throw new AppError("No photo found", 404);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.redirect(image);
  }

  static async stream(req: Request, res: Response) {
    const videoId = req.params.videoId as string;
    if (!isVideoId(videoId)) {
      throw new AppError("Invalid video ID", 400);
    }

    // Stop downloading when the player skips or disconnects.
    const abort = new AbortController();
    res.on("close", () => abort.abort());

    const asked = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    let start = asked ? Number(asked[1]) : 0;
    const askedEnd = asked?.[2] ? Number(asked[2]) : Infinity;

    try {
      let upstream = await fetchChunk(
        videoId,
        start,
        Math.min(askedEnd, start + CHUNK - 1),
        abort.signal,
      );

      const total = Number(upstream.headers.get("content-range")?.split("/")[1]);

      if (upstream.status === 416) {
        await upstream.body?.cancel();
        res.status(416).end();
        return;
      }
      if (upstream.status !== 206 || !total) {
        await upstream.body?.cancel();
        throw new AppError("Failed to stream audio", 502);
      }

      const end = Math.min(askedEnd, total - 1);

      res.status(asked ? 206 : 200);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", upstream.headers.get("content-type")!);
      res.setHeader("Content-Length", end - start + 1);
      if (asked) {
        res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
      }

      if (req.method === "HEAD") {
        await upstream.body?.cancel();
        res.end();
        return;
      }

      while (true) {
        // pipeline() would leave listeners on the response after every piece.
        for await (const piece of Readable.fromWeb(upstream.body as any)) {
          if (!res.write(piece)) {
            await once(res, "drain", { signal: abort.signal });
          }
        }

        start += CHUNK;
        if (start > end) break;

        upstream = await fetchChunk(
          videoId,
          start,
          Math.min(end, start + CHUNK - 1),
          abort.signal,
        );
        if (upstream.status !== 206) {
          await upstream.body?.cancel();
          throw new AppError("Failed to stream audio", 502);
        }
      }
      res.end();
    } catch (error) {
      if (!abort.signal.aborted) throw error;
    }
  }
}
