import { AppError } from "./appError";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const isVideoId = (value: string): boolean => VIDEO_ID.test(value);

export const toWatchUrl = (videoId: string): string =>
  `https://www.youtube.com/watch?v=${videoId}`;

export interface YoutubeLink {
  videoId?: string;
  listId?: string;
}

export const parseYoutubeUrl = (input: unknown): YoutubeLink => {
  if (typeof input === "string") {
    const text = input.trim();
    // Shared links often arrive without a scheme.
    const url = URL.parse(text.includes("://") ? text : `https://${text}`);
    const host = url?.hostname.replace(/^(www|m|music)\./, "");

    let id: string | null | undefined;
    if (host === "youtu.be") {
      id = url?.pathname.split("/")[1];
    } else if (host === "youtube.com") {
      id =
        url?.searchParams.get("v") ??
        url?.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
    }

    if (host === "youtu.be" || host === "youtube.com") {
      const list = url?.searchParams.get("list");
      const videoId = id && isVideoId(id) ? id : undefined;
      const listId = list && /^[A-Za-z0-9_-]+$/.test(list) ? list : undefined;
      if (videoId || listId) return { videoId, listId };
    }
  }

  throw new AppError("Invalid URL", 400);
};

export const extractVideo = (input: unknown): string => {
  const { videoId } = parseYoutubeUrl(input);
  if (!videoId) throw new AppError("Invalid URL", 400);
  return videoId;
};
