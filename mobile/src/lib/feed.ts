import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Track } from './api';
import { getArtists, getTrending } from './catalog';
import { createStore } from './store';

/** Trending songs and artists, saved so Home is filled as soon as the app opens. */
export const feed = createStore({
  trending: {} as Record<string, Track[]>,
  artists: [] as string[],
  error: null as string | null,
});

export async function loadCachedFeed() {
  const saved = await AsyncStorage.getItem('feed');
  if (saved) feed.set(JSON.parse(saved));
}

const save = () => {
  const { trending, artists } = feed.get();
  return AsyncStorage.setItem('feed', JSON.stringify({ trending, artists }));
};

export async function refreshFeed(languages: string[]) {
  if (!languages.length) return;
  feed.set({ error: null });
  try {
    feed.set({ artists: await getArtists(languages) });
    // One language at a time, so the server is not asked for everything at once.
    for (const language of languages) {
      const songs = await getTrending(language);
      feed.set({ trending: { ...feed.get().trending, [language]: songs } });
    }
    await save();
  } catch (e) {
    feed.set({ error: e instanceof Error ? e.message : String(e) });
  }
}
