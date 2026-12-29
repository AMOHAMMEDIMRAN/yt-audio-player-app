import { useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { downloadAll, downloads } from '../../lib/downloads';
import { deletePlaylist, library, renamePlaylist } from '../../lib/library';
import { play, player } from '../../lib/player';
import { IconButton, ListHeader, MiniPlayer, TrackRow, styles } from '../../ui/components';
import { ask, run } from '../../ui/dialogs';
import { colors, useTheme } from '../../ui/theme';

export default function List() {
  const { bg } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { favorites, history, playlists } = library.use();
  const saved = downloads.use();
  const { queue, index } = player.use();
  const [filter, setFilter] = useState('');
  const [confirming, setConfirming] = useState(false);

  const playlist = playlists.find((p) => p.id === id);
  const fixed = {
    favorites: { name: 'Favourites', tracks: favorites, icon: 'heart' as const },
    downloads: { name: 'Downloads', tracks: saved.tracks, icon: 'arrow-down-circle' as const },
    history: { name: 'Recently played', tracks: history, icon: 'time' as const },
  }[id as 'favorites'];
  const list = playlist ?? fixed;
  if (!list) return <Text style={[styles.dim, { padding: 16 }]}>This playlist no longer exists.</Text>;

  const shown = list.tracks.filter((t) => t.title.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={['bottom']}>
      <Stack.Screen options={{ title: '', headerTransparent: true, headerStyle: { backgroundColor: 'transparent' } }} />
      <FlatList
        data={shown}
        keyExtractor={(t, i) => `${t.videoId}-${i}`}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <ListHeader
              title={list.name}
              subtitle={`${list.tracks.length} songs`}
              tracks={list.tracks}
              icon={fixed?.icon}
              actions={
                <>
                  {id !== 'downloads' && <IconButton icon="arrow-down-circle-outline" size={28} label="Download all" onPress={() => void downloadAll(list.tracks)} />}
                  {playlist && <IconButton icon="create-outline" label="Rename" onPress={() => ask({ title: 'Rename playlist', value: playlist.name, onSave: (name) => renamePlaylist(playlist.id, name) })} />}
                  {playlist && (
                    <IconButton
                      icon={confirming ? 'trash' : 'trash-outline'}
                      color={confirming ? colors.danger : colors.text}
                      label="Delete playlist"
                      onPress={() => {
                        if (!confirming) return setConfirming(true);
                        router.back();
                        run(() => deletePlaylist(playlist.id));
                      }}
                    />
                  )}
                </>
              }
            />
            <View style={{ paddingHorizontal: 16, gap: 8 }}>
              {confirming && <Text style={styles.error}>Tap the bin again to delete this playlist.</Text>}
              {saved.error && <Text style={styles.error}>{saved.error}</Text>}
              <TextInput style={styles.input} value={filter} onChangeText={setFilter} placeholder="Find in this playlist" placeholderTextColor={colors.dim} />
            </View>
          </View>
        }
        ListEmptyComponent={
          id === 'downloads' && !list.tracks.length ? (
            <Text style={[styles.dim, { padding: 16, lineHeight: 20 }]}>
              No downloads yet. Tap ⋮ on any song, then Download, to play it without internet.
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <TrackRow
              track={item}
              playlistId={playlist?.id}
              active={queue[index]?.videoId === item.videoId}
              onPress={() => void play(list.tracks, list.tracks.indexOf(item))}
            />
          </View>
        )}
      />
      <MiniPlayer />
    </SafeAreaView>
  );
}
