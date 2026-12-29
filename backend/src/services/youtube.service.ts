import youtubedl from "youtube-dl-exec";
import { AppError } from "../utils/appError";
import { isVideoId, toWatchUrl, type YoutubeLink } from "../utils/youtube";
import type { SongInput } from "../utils/track";
import { LANGUAGES } from "../utils/catalog";

export interface AudioInfo {
  title: string;
  thumbnail: string;
  duration: number;
  audioUrl: string;
  headers: Record<string, string>;
}

const PLAYLIST_LIMIT = 200;
const MIX_LIMIT = 40;
const CACHE_MS = 60 * 60 * 1000;
const CACHE_SIZE = 100;
// Players send many range requests per song, so yt-dlp results are reused.
const cache = new Map<string, { info: Promise<AudioInfo>; expires: number }>();

// yt-dlp needs a JavaScript runtime for YouTube; use the one running the server.
const jsRuntime = `${process.versions.bun ? "bun" : "node"}:${process.execPath}`;

async function loadAudioInfo(videoId: string): Promise<AudioInfo> {
  try {
    const info = (await youtubedl(toWatchUrl(videoId), {
      dumpSingleJson: true,
      noWarnings: true,
      noPlaylist: true,
      // m4a plays on both Android and iOS.
      format: "bestaudio[ext=m4a]/bestaudio",
      jsRuntimes: jsRuntime,
    } as any)) as any;

    // YouTube answers 403 until this time, a few seconds after the lookup.
    const waitMs = (info.available_at ?? 0) * 1000 - Date.now();
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs + 500));
    }

    return {
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      audioUrl: info.url,
      headers: info.http_headers ?? {},
    };
  } catch (error) {
    console.error("yt-dlp failed:", error);
    throw new AppError("Could not load this video", 422);
  }
}

const mixes = new Map<string, { songs: Promise<SongInput[]>; expires: number }>();

async function listEntries(url: string, limit: number, failure: string) {
  let info: any;
  try {
    info = await youtubedl(url, {
      dumpSingleJson: true,
      flatPlaylist: true,
      yesPlaylist: true,
      playlistEnd: limit,
      noWarnings: true,
      jsRuntimes: jsRuntime,
    } as any);
  } catch (error) {
    console.error("yt-dlp failed:", error);
    throw new AppError(failure, 422);
  }

  const entries: SongInput[] = (info.entries ?? [])
    .filter(
      (e: any) =>
        isVideoId(e?.id ?? "") &&
        !["[Private video]", "[Deleted video]"].includes(e.title),
    )
    .map((e: any) => ({
      videoId: e.id,
      title: e.title ?? e.id,
      duration: Math.round(e.duration ?? 0),
    }));

  return { title: (info.title ?? "Playlist") as string, entries };
}

const images = new Map<string, Promise<string | null>>();

// A screen asks for many photos at once; run those lookups one after another.
let queue: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch(() => {});
  return result;
}

const resultsUrl = (query: string, filter: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=${filter}`;

/** Single songs only: no Shorts, jukeboxes or hour-long mixes. */
async function songsFrom(url: string, limit: number) {
  const { entries } = await listEntries(url, limit, "Could not load songs");
  return entries.filter((e) => e.duration >= 90 && e.duration <= 480);
}

const songLists = new Map<string, { songs: Promise<SongInput[]>; expires: number }>();

function cachedSongs(key: string, load: () => Promise<SongInput[]>) {
  const cached = songLists.get(key);
  if (cached && cached.expires > Date.now()) return cached.songs;

  const songs = load();
  songLists.delete(key);
  songLists.set(key, { songs, expires: Date.now() + 6 * CACHE_MS });
  if (songLists.size > CACHE_SIZE) songLists.delete(songLists.keys().next().value!);
  songs.catch(() => songLists.delete(key));
  return songs;
}

export class YoutubeService {
  static getAudioInfo(videoId: string): Promise<AudioInfo> {
    const cached = cache.get(videoId);
    if (cached && cached.expires > Date.now()) return cached.info;

    const info = loadAudioInfo(videoId);
    cache.delete(videoId);
    cache.set(videoId, { info, expires: Date.now() + CACHE_MS });
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
    info.catch(() => cache.delete(videoId));

    return info;
  }

  static async getPlaylist({ videoId, listId }: YoutubeLink, limit = PLAYLIST_LIMIT) {
    // Mixes (RD...) only open from a video page.
    const url = videoId
      ? `${toWatchUrl(videoId)}&list=${listId}`
      : `https://www.youtube.com/playlist?list=${listId}`;

    const info = await listEntries(url, limit, "Could not load this playlist");
    if (info.entries.length === 0) {
      throw new AppError("This playlist has no playable videos", 422);
    }
    return info;
  }

  static async search(query: string) {
    const { entries } = await listEntries(`ytsearch20:${query}`, 20, "Search failed");
    return entries;
  }

  /** The songs YouTube would play after this one. */
  static getMix(videoId: string): Promise<SongInput[]> {
    const cached = mixes.get(videoId);
    if (cached && cached.expires > Date.now()) return cached.songs;

    const songs = listEntries(
      `${toWatchUrl(videoId)}&list=RD${videoId}`,
      MIX_LIMIT,
      "Could not load the mix",
    ).then((info) => info.entries.filter((e) => e.videoId !== videoId));

    mixes.delete(videoId);
    mixes.set(videoId, { songs, expires: Date.now() + CACHE_MS });
    if (mixes.size > CACHE_SIZE) mixes.delete(mixes.keys().next().value!);
    songs.catch(() => mixes.delete(videoId));
    return songs;
  }

  /** This month's most watched songs in a language. */
  static trending(language: string) {
    // Titles that name a different language are usually dubs or other films.
    const others = LANGUAGES.filter((l) => l !== language);
    return cachedSongs(`trending:${language}`, async () => {
      const songs = await songsFrom(resultsUrl(`${language} songs`, "CAMSBAgEEAE%3D"), 60);
      return songs.filter(
        ({ title }) =>
          new RegExp(language, "i").test(title) ||
          !others.some((l) => new RegExp(`\\b${l}\\b`, "i").test(title)),
      );
    });
  }

  static artistSongs(name: string) {
    return cachedSongs(`artist:${name.toLowerCase()}`, () =>
      songsFrom(`ytsearch40:${name} songs`, 40),
    );
  }

  /** Photo of the artist's channel, or null. */
  static artistImage(name: string): Promise<string | null> {
    const key = name.toLowerCase();
    let image = images.get(key);
    if (!image) {
      image = oneAtATime(async () => {
        const info = (await youtubedl(resultsUrl(name, "EgIQAg%3D%3D"), {
          dumpSingleJson: true,
          flatPlaylist: true,
          playlistEnd: 5,
          noWarnings: true,
          jsRuntimes: jsRuntime,
        } as any)) as any;
        const channels: any[] = info.entries ?? [];
        const match =
          channels.find((c) => c.title?.toLowerCase() === key) ?? channels[0];
        const url: string | undefined = match?.thumbnails?.at(-1)?.url;
        if (!url) return null;
        return url.startsWith("//") ? `https:${url}` : url;
      });
      images.set(key, image);
      image.catch(() => images.delete(key));
      if (images.size > 500) images.delete(images.keys().next().value!);
    }
    return image;
  }

  static forgetAudioInfo(videoId: string) {
    cache.delete(videoId);
  }
}
