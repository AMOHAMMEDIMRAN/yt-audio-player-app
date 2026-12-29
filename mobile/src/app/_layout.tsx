import { useEffect, useState } from 'react';
import { Stack, router } from 'expo-router';
import { useIncomingShare } from 'expo-sharing';
import { StatusBar } from 'expo-status-bar';
import { access, checkAccess, loadAccess } from '../lib/access';
import { resolveLink } from '../lib/api';
import { loadDownloads } from '../lib/downloads';
import { loadCachedFeed } from '../lib/feed';
import { library, loadCachedLibrary, refreshLibrary, refreshRecommendations } from '../lib/library';
import { play, player, stop } from '../lib/player';
import { Dialogs, run } from '../ui/dialogs';
import { Gate } from '../ui/gate';
import { colors, loadTheme, useTheme } from '../ui/theme';

/** Plays a link shared from the YouTube app. */
function useSharedLinks(ready: boolean) {
  const { sharedPayloads, clearSharedPayloads } = useIncomingShare();

  useEffect(() => {
    const url = sharedPayloads[0]?.value.match(/https?:\/\/\S+/)?.[0];
    if (!ready || !url) return;
    clearSharedPayloads();
    run(async () => {
      player.set({ error: null });
      const found = await resolveLink(url);
      await play(found.tracks, found.startIndex);
      router.push('/player');
    });
  }, [ready, sharedPayloads, clearSharedPayloads]);
}

export default function Layout() {
  const { bg } = useTheme();
  const [ready, setReady] = useState(false);
  const { status } = access.use();
  const approved = ready && status === 'approved';
  useSharedLinks(approved);

  useEffect(() => {
    void (async () => {
      await Promise.all([loadAccess(), loadCachedLibrary(), loadDownloads(), loadTheme(), loadCachedFeed()]);
      await checkAccess();
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (ready && status !== 'approved') stop();
    if (!approved) return;
    // Without a connection the saved library and downloads still work.
    void (async () => {
      try {
        await refreshLibrary();
        if (!library.get().languages?.length) router.push('/languages');
        await refreshRecommendations();
      } catch {}
    })();
  }, [ready, approved, status]);

  if (!ready) return null;
  if (!approved) {
    return (
      <>
        <StatusBar style="light" />
        <Gate />
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerStyle: { backgroundColor: bg }, headerTintColor: colors.text, contentStyle: { backgroundColor: bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="player" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="list/[id]" options={{ title: '' }} />
        <Stack.Screen name="browse" options={{ title: '' }} />
        <Stack.Screen name="admin" options={{ title: 'Admin' }} />
        <Stack.Screen name="languages" options={{ title: 'Your languages' }} />
      </Stack>
      <Dialogs />
    </>
  );
}
