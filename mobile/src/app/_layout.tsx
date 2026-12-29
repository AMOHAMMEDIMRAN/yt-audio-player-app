import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { Guide } from '../ui/guide';
import { colors, loadTheme, useTheme } from '../ui/theme';

/** Plays a link shared from the YouTube app. */
function useAndroidSharedLinks(ready: boolean) {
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

// Sharing into the app is only set up for Android.
const useSharedLinks = Platform.OS === 'android' ? useAndroidSharedLinks : () => {};

export default function Layout() {
  const { bg } = useTheme();
  const [ready, setReady] = useState(false);
  const [guide, setGuide] = useState(false); // guide and terms, until accepted
  const { status } = access.use();
  const approved = ready && status === 'approved';
  useSharedLinks(approved);

  useEffect(() => {
    void (async () => {
      await Promise.all([loadAccess(), loadCachedLibrary(), loadDownloads(), loadTheme(), loadCachedFeed()]);
      setGuide(!(await AsyncStorage.getItem('termsAccepted')));
      await checkAccess();
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (ready && status !== 'approved') stop();
    if (!approved || guide) return;
    // Without a connection the saved library and downloads still work.
    void (async () => {
      try {
        await refreshLibrary();
        if (!library.get().languages?.length) router.push('/languages');
        await refreshRecommendations();
      } catch {}
    })();
  }, [ready, approved, status, guide]);

  if (!ready) return null;
  if (guide) {
    return (
      <>
        <StatusBar style="light" />
        <Guide
          consent
          onDone={() => {
            setGuide(false);
            void AsyncStorage.setItem('termsAccepted', '1');
          }}
        />
      </>
    );
  }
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
        <Stack.Screen name="guide" options={{ headerShown: false }} />
        <Stack.Screen name="terms" options={{ title: 'Terms and Conditions' }} />
        <Stack.Screen name="languages" options={{ title: 'Your languages' }} />
      </Stack>
      <Dialogs />
    </>
  );
}
