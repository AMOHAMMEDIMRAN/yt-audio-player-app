import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Track } from '../lib/api';
import { getArtistSongs, getTrending } from '../lib/catalog';
import { play, player } from '../lib/player';
import { ListHeader, MiniPlayer, TrackRow, styles } from '../ui/components';
import { useTheme } from '../ui/theme';

/** All songs of an artist, or everything trending in a language. */
export default function Browse() {
  const { accent, bg } = useTheme();
  const { artist, trending } = useLocalSearchParams<{ artist?: string; trending?: string }>();
  const { queue, index } = player.use();
  const [songs, setSongs] = useState<Track[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (artist ? getArtistSongs(artist) : getTrending(trending!))
      .then(setSongs)
      .catch((e) => setError(e.message));
  }, [artist, trending]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={['bottom']}>
      <Stack.Screen options={{ title: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
      <FlatList
        data={songs ?? []}
        keyExtractor={(t) => t.videoId}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <ListHeader
              title={artist ?? `Trending in ${trending}`}
              subtitle={artist ? 'Artist' : 'Most watched this month'}
              tracks={songs ?? []}
            />
            {error && <Text style={[styles.error, { padding: 16 }]}>{error}</Text>}
            {!songs && !error && <ActivityIndicator color={accent} />}
          </View>
        }
        renderItem={({ item, index: i }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <TrackRow number={i + 1} track={item} active={queue[index]?.videoId === item.videoId} onPress={() => void play(songs!, i)} />
          </View>
        )}
      />
      <MiniPlayer />
    </SafeAreaView>
  );
}
