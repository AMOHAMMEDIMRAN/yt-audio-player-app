import { z } from "zod";

export const videoIdSchema = z.string().regex(/^[A-Za-z0-9_-]{11}$/, "Invalid video ID");

export const songSchema = z.object({
  videoId: videoIdSchema,
  title: z.string().min(1).max(500),
  duration: z.number().nonnegative().transform(Math.round).default(0),
});

export type SongInput = z.infer<typeof songSchema>;

export const toTrack = ({ videoId, title, duration }: SongInput) => ({
  videoId,
  title,
  duration,
  thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  streamUrl: `/api/v1/yt/stream/${videoId}`,
});
