import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { LibraryService } from "../services/library.service";
import { LANGUAGES } from "../utils/catalog";
import { songSchema, videoIdSchema } from "../utils/track";

const router = Router();

const nameSchema = z.object({ name: z.string().trim().min(1, "Name is required").max(100) });

/** Runs a handler for the calling phone and wraps what it returns. */
const route =
  (handler: (deviceId: string, req: Request) => Promise<unknown>) =>
  async (req: Request, res: Response) => {
    const data = await handler(res.locals.deviceId as string, req);
    res.json({ success: true, data: data ?? null });
  };

const playlistId = (req: Request) => String(req.params.id);
const videoId = (req: Request) => videoIdSchema.parse(req.params.videoId);

const profileSchema = z.object({
  name: nameSchema.shape.name.optional(),
  languages: z.array(z.enum(LANGUAGES)).max(LANGUAGES.length).optional(),
});
router.put("/", route((d, req) => LibraryService.updateProfile(d, profileSchema.parse(req.body))));
router.get("/library", route((d) => LibraryService.getLibrary(d)));
router.get("/recommendations", route((d) => LibraryService.recommendations(d)));
router.get("/autoplay/:videoId", route((d, req) => LibraryService.autoplay(d, videoId(req))));

router.put("/favorites", route((d, req) => LibraryService.addFavorite(d, songSchema.parse(req.body))));
router.delete("/favorites/:videoId", route((d, req) => LibraryService.removeFavorite(d, videoId(req))));

const eventSchema = songSchema.extend({
  kind: z.enum(["play", "download"]).default("play"),
  listened: z.number().nonnegative().transform(Math.round).default(0),
});
router.post(
  "/events",
  route((d, req) => {
    const { kind, listened, ...song } = eventSchema.parse(req.body);
    return LibraryService.addEvent(d, song, kind, listened);
  }),
);
router.delete("/events", route((d) => LibraryService.clearEvents(d)));

const playlistSchema = nameSchema.extend({ tracks: z.array(songSchema).max(200).default([]) });
router.post(
  "/playlists",
  route((d, req) => {
    const { name, tracks } = playlistSchema.parse(req.body);
    return LibraryService.createPlaylist(d, name, tracks);
  }),
);
router.patch(
  "/playlists/:id",
  route((d, req) => LibraryService.renamePlaylist(d, playlistId(req), nameSchema.parse(req.body).name)),
);
router.delete("/playlists/:id", route((d, req) => LibraryService.deletePlaylist(d, playlistId(req))));
router.post(
  "/playlists/:id/songs",
  route((d, req) => LibraryService.addSong(d, playlistId(req), songSchema.parse(req.body))),
);
router.delete(
  "/playlists/:id/songs/:videoId",
  route((d, req) => LibraryService.removeSong(d, playlistId(req), videoId(req))),
);

export default router;
