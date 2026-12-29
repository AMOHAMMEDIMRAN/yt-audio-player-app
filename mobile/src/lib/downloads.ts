import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { songUrl } from './access';
import type { Track } from './api';
import { reportListen } from './library';
import { createStore } from './store';

export const downloads = createStore<{ tracks: Track[]; busy: string[]; error: string | null }>({
  tracks: [],
  busy: [],
  error: null,
});

const folder = () => new Directory(Paths.document, 'downloads');
const fileFor = (videoId: string) => new File(folder(), `${videoId}.m4a`);

const save = (tracks: Track[]) => {
  downloads.set({ tracks });
  return AsyncStorage.setItem('downloads', JSON.stringify(tracks));
};

export async function loadDownloads() {
  const saved = await AsyncStorage.getItem('downloads');
  const tracks: Track[] = saved ? JSON.parse(saved) : [];
  downloads.set({ tracks: tracks.filter((t) => fileFor(t.videoId).exists) });
}

export const isDownloaded = (videoId: string) =>
  downloads.get().tracks.some((t) => t.videoId === videoId);

/** Plays from the phone when saved, otherwise from the server. */
export const sourceFor = (track: Track) =>
  isDownloaded(track.videoId) ? fileFor(track.videoId).uri : songUrl(track.streamUrl);

export async function download(track: Track) {
  const { videoId } = track;
  if (isDownloaded(videoId) || downloads.get().busy.includes(videoId)) return;
  downloads.set({ busy: [...downloads.get().busy, videoId], error: null });

  // Download under another name, so a broken download is never played.
  const part = new File(folder(), `${videoId}.part`);
  try {
    folder().create({ intermediates: true, idempotent: true });
    if (part.exists) part.delete();
    await File.downloadFileAsync(songUrl(track.streamUrl), part);
    await part.move(fileFor(videoId));
    await save([track, ...downloads.get().tracks]);
    reportListen(track, 0, 'download');
  } catch {
    downloads.set({ error: `Could not download "${track.title}"` });
    const left = new File(folder(), `${videoId}.part`);
    if (left.exists) left.delete();
  } finally {
    downloads.set({ busy: downloads.get().busy.filter((id) => id !== videoId) });
  }
}

export async function downloadAll(tracks: Track[]) {
  for (const track of tracks) await download(track);
}

export async function removeDownload(videoId: string) {
  const file = fileFor(videoId);
  if (file.exists) file.delete();
  await save(downloads.get().tracks.filter((t) => t.videoId !== videoId));
}
