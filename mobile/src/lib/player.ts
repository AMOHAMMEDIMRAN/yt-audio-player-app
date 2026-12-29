import { fullUrl, songUrl } from './access';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createAudioPlaylist,
  setAudioModeAsync,
  type AudioPlaylist,
  type AudioPlaylistStatus,
} from 'expo-audio';
import { api, type Track } from './api';
import { isDownloaded, sourceFor } from './downloads';
import { reportListen } from './library';
import { createStore } from './store';

export type Repeat = 'none' | 'all' | 'single';

export const player = createStore({
  queue: [] as Track[],
  index: 0,
  playing: false,
  buffering: false,
  position: 0,
  duration: 0,
  shuffle: false,
  repeat: 'none' as Repeat,
  autoplay: true,
  rate: 1,
  sleepAt: null as number | null,
  error: null as string | null,
});

// Songs longer than this (podcasts, long mixes) continue where they stopped.
const LONG = 20 * 60;

let native: AudioPlaylist | null = null;
let original: Track[] = []; // order before shuffle
let current: Track | null = null;
let listened = 0;
let lastPosition = 0;
let resumeTo = 0;
let lastSaved = 0;
let fetchingMore = false;
let stalled = false; // the server was unreachable; press play to retry
let failures = 0; // songs that failed one after another

const source = (t: Track) => ({ uri: sourceFor(t), name: t.title });
/** destroy() alone leaves the native player and its media session alive. */
function discard(list: AudioPlaylist | null) {
  list?.destroy();
  list?.release();
}

const metadata = (t: Track) => ({ title: t.title, artworkUrl: t.thumbnail });

function report() {
  if (current && listened >= 1) reportListen(current, listened);
  listened = 0;
}

async function loadResume(track: Track) {
  if (track.duration < LONG) return;
  const saved = Number(await AsyncStorage.getItem(`resume:${track.videoId}`));
  if (current?.videoId === track.videoId && saved > 30 && saved < track.duration - 30) {
    resumeTo = saved;
  }
}

/** Asks the server to look up the next song before it is needed. */
function prepare(track?: Track) {
  if (track && !isDownloaded(track.videoId)) {
    fetch(songUrl(track.streamUrl), { method: 'HEAD' }).catch(() => {});
  }
}

function onTrack(index: number) {
  const { queue } = player.get();
  const track = queue[index];
  if (!track) return;
  player.set({ index });

  if (track.videoId !== current?.videoId) {
    report();
    current = track;
    lastPosition = 0;
    resumeTo = 0;
    player.set({ position: 0, duration: track.duration });
    native?.updateLockScreenMetadata(metadata(track));
    void loadResume(track);
  }
  prepare(queue[index + 1]);
  void extend();
}

/** Keeps the music going with YouTube's mix when the queue is about to end. */
async function extend() {
  const { queue, index, autoplay, repeat } = player.get();
  if (!autoplay || repeat !== 'none' || fetchingMore || index < queue.length - 2) return;

  const list = native;
  const seed = queue[queue.length - 1];
  if (!seed || !list) return;
  fetchingMore = true;
  try {
    const mix = await api<Track[]>(`/me/autoplay/${seed.videoId}`);
    if (native !== list) return;
    const have = new Set(player.get().queue.map((t) => t.videoId));
    const more = mix.filter((t) => !have.has(t.videoId)).slice(0, 10);
    if (!more.length) return;

    const ended = !list.playing && list.duration > 0 && list.currentTime >= list.duration - 1;
    more.forEach((t) => list.add(source(t)));
    original.push(...more);
    player.set({ queue: [...player.get().queue, ...more] });
    if (ended) {
      list.next();
      list.play();
    }
  } catch {
    // No connection: the queue simply ends.
  } finally {
    fetchingMore = false;
  }
}

function onStatus(status: AudioPlaylistStatus & { error?: unknown }) {
  if (stalled) return;
  if (status.error) return void onFailure();
  if (status.playing) failures = 0;
  const track = current;
  const duration = status.duration > 0 ? status.duration : (track?.duration ?? 0);

  const step = status.currentTime - lastPosition;
  if (status.playing && step > 0 && step < 3) listened += step;
  lastPosition = status.currentTime;

  if (resumeTo && status.isLoaded) {
    void native?.seekTo(resumeTo);
    resumeTo = 0;
  } else if (track && track.duration >= LONG && status.playing && Math.abs(status.currentTime - lastSaved) > 10) {
    lastSaved = status.currentTime;
    void AsyncStorage.setItem(`resume:${track.videoId}`, String(Math.floor(status.currentTime)));
  }

  // The sleep timer is checked here because JS timers pause in the background.
  const { sleepAt, index, queue } = player.get();
  if (sleepAt && Date.now() >= sleepAt) {
    native?.pause();
    player.set({ sleepAt: null });
  }

  // The last song finished.
  if (!status.playing && !status.isBuffering && index === queue.length - 1 && duration > 0 && status.currentTime >= duration - 1) {
    report();
  }

  player.set({
    playing: status.playing,
    buffering: status.isBuffering,
    position: status.currentTime,
    duration,
  });
}

function build(queue: Track[], index: number) {
  discard(native);
  stalled = false;
  const list = createAudioPlaylist({ sources: queue.map(source), updateInterval: 500 });
  native = list;
  const { repeat, rate } = player.get();
  list.loop = repeat;
  list.playbackRate = rate;
  player.set({ queue, index, buffering: true, position: 0, duration: queue[index]!.duration });

  list.addListener('trackChanged', ({ currentIndex }) => {
    if (native === list) onTrack(currentIndex);
  });
  list.addListener('playlistStatusUpdate', (status: AudioPlaylistStatus) => {
    if (native === list) onStatus(status);
  });

  if (index > 0) list.skipTo(index);
  list.setActiveForLockScreen(true, metadata(queue[index]!), {
    showSeekBackward: true,
    showSeekForward: true,
    showNextTrack: true,
    showPreviousTrack: true,
  });
  list.play();
  onTrack(index);
}

export function stop() {
  report();
  current = null;
  discard(native);
  native = null;
  player.set({ queue: [], index: 0, playing: false, buffering: false, position: 0, duration: 0 });
}

async function serverReachable() {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    // Any answer will do, also a refusal.
    return (await fetch(fullUrl('/api/v1/access/status'), { signal: abort.signal })).status < 500;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A failed song stops the native player. Without a connection the queue is kept;
 * otherwise the song is broken, so the queue is rebuilt without it.
 */
async function onFailure() {
  const list = native;
  const { queue, index, position } = player.get();
  const broken = queue[index];
  if (!broken) return;
  stalled = true;
  player.set({ playing: false, buffering: false });

  const reachable = isDownloaded(broken.videoId) || (await serverReachable());
  if (native !== list) return; // something else was started meanwhile

  if (!reachable) {
    resumeTo = position;
    player.set({ error: 'Cannot reach the server. Press play to try again.' });
    return;
  }

  failures += 1;
  current = null;
  listened = 0;
  const rest = queue.filter((_, i) => i !== index);
  if (failures < 3 && index < rest.length) build(rest, index);
  else stop();
  player.set({ error: `Could not play "${broken.title}"` });
}

function retry() {
  const { queue, index, position } = player.get();
  player.set({ error: null });
  build(queue, index);
  resumeTo = position;
}

export async function play(tracks: Track[], index = 0) {
  if (!tracks[index]) return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
  report();
  current = null;
  failures = 0;
  original = [...tracks];
  player.set({ shuffle: false, error: null });
  build([...tracks], index);
}

export async function playShuffled(tracks: Track[]) {
  if (!tracks.length) return;
  await play(tracks, Math.floor(Math.random() * tracks.length));
  toggleShuffle();
}

/** Replaces everything after the current song. */
function setUpcoming(upcoming: Track[]) {
  const { queue, index } = player.get();
  if (!native) return;
  for (let i = queue.length - 1; i > index; i--) native.remove(i);
  upcoming.forEach((t) => native!.add(source(t)));
  player.set({ queue: [...queue.slice(0, index + 1), ...upcoming] });
  prepare(upcoming[0]);
}

export function toggleShuffle() {
  const { queue, index, shuffle } = player.get();
  let upcoming = queue.slice(index + 1);

  if (shuffle) {
    const order = new Map(original.map((t, i) => [t.videoId, i]));
    upcoming.sort((a, b) => (order.get(a.videoId) ?? 0) - (order.get(b.videoId) ?? 0));
  } else {
    // Songs before the current one are mixed back in.
    for (let i = upcoming.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [upcoming[i], upcoming[j]] = [upcoming[j]!, upcoming[i]!];
    }
  }
  player.set({ shuffle: !shuffle });
  setUpcoming(upcoming);
}

export function addToQueue(track: Track, next = false) {
  const { queue, index } = player.get();
  if (!native) return void play([track]);
  const at = next ? index + 1 : queue.length;
  native.insert(source(track), at);
  original.push(track);
  player.set({ queue: [...queue.slice(0, at), track, ...queue.slice(at)] });
}

export function cycleRepeat() {
  const order: Repeat[] = ['none', 'all', 'single'];
  const repeat = order[(order.indexOf(player.get().repeat) + 1) % order.length]!;
  if (native) native.loop = repeat;
  player.set({ repeat });
}

export function toggleAutoplay() {
  player.set({ autoplay: !player.get().autoplay });
  void extend();
}

export function cycleRate() {
  const rates = [1, 1.25, 1.5, 2, 0.75];
  const rate = rates[(rates.indexOf(player.get().rate) + 1) % rates.length]!;
  if (native) native.playbackRate = rate;
  player.set({ rate });
}

export function cycleSleep() {
  const { sleepAt } = player.get();
  const left = sleepAt ? Math.ceil((sleepAt - Date.now()) / 60_000) : 0;
  const minutes = [15, 30, 60].find((m) => m > left) ?? 0;
  player.set({ sleepAt: minutes ? Date.now() + minutes * 60_000 : null });
}

export const toggle = () => {
  if (stalled) return retry();
  return player.get().playing ? native?.pause() : native?.play();
};
export const next = () => native?.next();
export const previous = () => (player.get().position > 5 ? native?.seekTo(0) : native?.previous());
export const seekTo = (seconds: number) =>
  native?.seekTo(Math.max(0, Math.min(seconds, player.get().duration)));
export const seekBy = (seconds: number) => seekTo(player.get().position + seconds);
export function playAt(index: number) {
  native?.skipTo(index);
  native?.play();
}
