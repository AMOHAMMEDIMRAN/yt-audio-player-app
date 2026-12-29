import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, songOf, type Track } from './api';
import { createStore } from './store';

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
}

interface Library {
  name: string;
  languages?: string[];
  favorites: Track[];
  history: Track[];
  playlists: Playlist[];
}

export const library = createStore<Library & { madeForYou: Track[] }>({
  name: '',
  languages: [],
  favorites: [],
  history: [],
  playlists: [],
  madeForYou: [],
});

/** Shows the saved copy first, so the library is visible without a connection. */
export async function loadCachedLibrary() {
  const saved = await AsyncStorage.getItem('library');
  if (saved) library.set(JSON.parse(saved));
}

export async function refreshLibrary() {
  const data = await api<Library>('/me/library');
  library.set(data);
  await AsyncStorage.setItem('library', JSON.stringify(data));
}

export async function refreshRecommendations() {
  library.set({ madeForYou: await api<Track[]>('/me/recommendations') });
}

async function change(path: string, method: string, body?: unknown) {
  await api(path, method, body);
  await refreshLibrary();
}

export const isFavorite = (videoId: string) =>
  library.get().favorites.some((t) => t.videoId === videoId);

export const toggleFavorite = (track: Track) =>
  isFavorite(track.videoId)
    ? change(`/me/favorites/${track.videoId}`, 'DELETE')
    : change('/me/favorites', 'PUT', songOf(track));

export const createPlaylist = (name: string, tracks: Track[] = []) =>
  change('/me/playlists', 'POST', { name, tracks: tracks.slice(0, 200).map(songOf) });
export const renamePlaylist = (id: string, name: string) =>
  change(`/me/playlists/${id}`, 'PATCH', { name });
export const deletePlaylist = (id: string) => change(`/me/playlists/${id}`, 'DELETE');
export const addToPlaylist = (id: string, track: Track) =>
  change(`/me/playlists/${id}/songs`, 'POST', songOf(track));
export const removeFromPlaylist = (id: string, videoId: string) =>
  change(`/me/playlists/${id}/songs/${videoId}`, 'DELETE');

export const updateProfile = (profile: { name?: string; languages?: string[] }) =>
  change('/me', 'PUT', profile);
export const clearTaste = async () => {
  await change('/me/events', 'DELETE');
  library.set({ madeForYou: [] });
};

export function reportListen(track: Track, listened: number, kind: 'play' | 'download' = 'play') {
  api('/me/events', 'POST', { ...songOf(track), listened: Math.round(listened), kind })
    .then(refreshLibrary)
    .catch(() => {});
}
