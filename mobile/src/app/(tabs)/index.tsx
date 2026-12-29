import { useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Track } from '../../lib/api';
import { feed, refreshFeed } from '../../lib/feed';
import { library, refreshLibrary, refreshRecommendations, type Playlist } from '../../lib/library';
import { play, player } from '../../lib/player';
import { Artist, Chip, Cover, IconButton, Pill, Row, Shelf, styles } from '../../ui/components';
import { dialogs, openSong, run } from '../../ui/dialogs';
import { colors, shade, useTheme } from '../../ui/theme';

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

const openList = (id: string) => router.push({ pathname: '/list/[id]', params: { id } });

function Tile({ title, tracks, icon, onPress, onLongPress }: { title: string; tracks: Track[]; icon?: 'heart' | 'time'; onPress: () => void; onLongPress?: () => void }) {
  return (
    <Pressable style={({ pressed }) => [local.tile, pressed && { opacity: 0.6 }]} onPress={onPress} onLongPress={onLongPress}>
      <Cover tracks={tracks} size={56} icon={icon} />
      <Text style={local.tileText} numberOfLines={2}>{title}</Text>
    </Pressable>
  );
}

/** The shortcuts at the top: favourites, your playlists, then the latest songs. */
function QuickPicks({ favorites, history, playlists }: { favorites: Track[]; history: Track[]; playlists: Playlist[] }) {
  const lists = [
    ...(favorites.length ? [<Tile key="fav" title="Favourites" tracks={[]} icon="heart" onPress={() => openList('favorites')} />] : []),
    ...playlists.slice(0, 3).map((p) => <Tile key={p.id} title={p.name} tracks={p.tracks} onPress={() => openList(p.id)} />),
  ];
  const songs = history.slice(0, 8 - lists.length).map((t) => (
    <Tile key={t.videoId} title={t.title} tracks={[t]} onPress={() => void play([t])} onLongPress={() => openSong(t)} />
  ));
  const tiles = [...lists, ...songs];
  return tiles.length ? <View style={local.grid}>{tiles}</View> : null;
}

export default function Home() {
  const { accent, bg } = useTheme();
  const { history, favorites, madeForYou, playlists, languages = [] } = library.use();
  const { trending, artists, error: feedError } = feed.use();
  const { error } = player.use();
  const { notice } = dialogs.use();
  const [filter, setFilter] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const all = languages.join(',');
  useEffect(() => {
    if (all) void refreshFeed(all.split(','));
  }, [all]);

  const refresh = () => {
    setRefreshing(true);
    run(async () => {
      try {
        dialogs.set({ notice: null });
        await refreshLibrary();
        await Promise.all([refreshFeed(library.get().languages ?? []), refreshRecommendations()]);
      } finally {
        setRefreshing(false);
      }
    });
  };

  const shown = filter && languages.includes(filter) ? [filter] : languages;
  const message = notice ?? error ?? feedError;

  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <LinearGradient colors={[shade(accent, 0.45), bg]} style={local.glow} />
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView
          contentContainerStyle={{ gap: 26, paddingVertical: 12, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
          <View style={local.header}>
            <Text style={styles.heading}>{greeting()}</Text>
            <View style={{ flexDirection: 'row', gap: 20 }}>
              <IconButton icon="time-outline" size={26} label="Recently played" onPress={() => openList('history')} />
              <IconButton icon="settings-outline" size={26} label="Settings" onPress={() => router.push('/settings')} />
            </View>
          </View>

          {languages.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              <Chip label="All" on={!filter} onPress={() => setFilter(null)} />
              {languages.map((l) => (
                <Chip key={l} label={l} on={filter === l} onPress={() => setFilter(l)} />
              ))}
            </ScrollView>
          )}

          {message && <Text style={[styles.error, { paddingHorizontal: 16 }]}>{message}</Text>}

          <QuickPicks favorites={favorites} history={history} playlists={playlists} />

          {!languages.length && (
            <View style={{ padding: 16, gap: 14 }}>
              <Text style={styles.section}>Start with your languages</Text>
              <Text style={styles.dim}>Trending songs and artists appear here once you choose them.</Text>
              <Pill label="Choose languages" onPress={() => router.push('/languages')} />
            </View>
          )}

          <Shelf title="Recently played" tracks={history} onMore={() => openList('history')} />
          {shown.map((l) => (
            <Shelf
              key={l}
              title={`Trending in ${l}`}
              tracks={trending[l] ?? []}
              loading={!trending[l] && !feedError}
              onMore={() => router.push({ pathname: '/browse', params: { trending: l } })}
            />
          ))}
          <Shelf title="Made for you" tracks={madeForYou} />
          {artists.length > 0 && (
            <Row title="Popular artists">
              {artists.map((name) => (
                <Artist key={name} name={name} />
              ))}
            </Row>
          )}
          <Shelf title="Your favourites" tracks={favorites} onMore={() => openList('favorites')} />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const local = StyleSheet.create({
  glow: { position: 'absolute', left: 0, right: 0, top: 0, height: 260 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  tile: { width: '48.8%', height: 56, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#ffffff17', borderRadius: 5, overflow: 'hidden' },
  tileText: { color: colors.text, fontSize: 12, fontWeight: '700', flex: 1, paddingRight: 6 },
});
