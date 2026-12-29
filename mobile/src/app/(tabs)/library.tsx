import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Track } from '../../lib/api';
import { downloads } from '../../lib/downloads';
import { createPlaylist, library } from '../../lib/library';
import { Chip, Cover, IconButton, styles, type IconName } from '../../ui/components';
import { ask, dialogs } from '../../ui/dialogs';
import { useTheme } from '../../ui/theme';

interface Item {
  id: string;
  name: string;
  kind: 'Playlists' | 'Downloads';
  tracks: Track[];
  icon?: IconName;
}

export default function Library() {
  const { bg } = useTheme();
  const { favorites, history, playlists } = library.use();
  const saved = downloads.use().tracks;
  const { notice } = dialogs.use();
  const [filter, setFilter] = useState<Item['kind'] | null>(null);

  const items: Item[] = [
    { id: 'favorites', name: 'Favourites', kind: 'Playlists', tracks: [], icon: 'heart' },
    { id: 'downloads', name: 'Downloads', kind: 'Downloads', tracks: [], icon: 'arrow-down-circle' },
    { id: 'history', name: 'Recently played', kind: 'Playlists', tracks: [], icon: 'time' },
    ...playlists.map((p): Item => ({ id: p.id, name: p.name, kind: 'Playlists', tracks: p.tracks })),
  ];
  const count = (item: Item) =>
    ({ favorites, downloads: saved, history })[item.id as 'history']?.length ?? item.tracks.length;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={['top']}>
      <View style={{ padding: 16, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.heading}>Your Library</Text>
          <IconButton icon="add" size={30} label="New playlist" onPress={() => ask({ title: 'New playlist', onSave: (name) => createPlaylist(name) })} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['Playlists', 'Downloads'] as const).map((kind) => (
            <Chip key={kind} label={kind} on={filter === kind} onPress={() => setFilter(filter === kind ? null : kind)} />
          ))}
        </View>
        {notice && <Text style={styles.error}>{notice}</Text>}
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        {items
          .filter((item) => !filter || item.kind === filter)
          .map((item) => (
            <Pressable key={item.id} style={[styles.row, { gap: 14 }]} onPress={() => router.push({ pathname: '/list/[id]', params: { id: item.id } })}>
              <Cover tracks={item.tracks} size={64} icon={item.icon} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.text, { fontWeight: '600' }]} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.dim}>{item.kind === 'Downloads' ? 'On this phone' : 'Playlist'} · {count(item)} songs</Text>
              </View>
            </Pressable>
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}
