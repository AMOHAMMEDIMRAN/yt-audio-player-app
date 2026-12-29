import { useState } from 'react';
import { ActivityIndicator, FlatList, Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, resolveLink, type Track } from '../../lib/api';
import { feed } from '../../lib/feed';
import { createPlaylist, library } from '../../lib/library';
import { play, player } from '../../lib/player';
import { Artist, IconButton, Pill, Row, TrackRow, styles } from '../../ui/components';
import { ask, dialogs } from '../../ui/dialogs';
import { colors, thumb, useTheme } from '../../ui/theme';

const isLink = (text: string) => /(youtube\.com|youtu\.be)\//.test(text);
const TILES = ['#e8115b', '#1e3264', '#148a08', '#8d67ab', '#e1118c', '#477d95', '#ba5d07', '#503750'];

export default function Search() {
  const { accent, bg } = useTheme();
  const { favorites, history, playlists, languages = [] } = library.use();
  const { trending, artists } = feed.use();
  const { queue, index } = player.use();
  const { notice } = dialogs.use();
  const [text, setText] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [linked, setLinked] = useState<{ title: string; tracks: Track[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(value = text) {
    const query = value.trim();
    if (!query || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    setLinked(null);
    try {
      if (isLink(query)) {
        const found = await resolveLink(query.match(/\S*(youtube\.com|youtu\.be)\/\S*/)![0]);
        setResults(found.tracks);
        if (found.tracks.length > 1) setLinked(found);
        await play(found.tracks, found.startIndex);
      } else {
        setResults(await api<Track[]>(`/yt/search?q=${encodeURIComponent(query)}`));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function paste() {
    const value = await Clipboard.getStringAsync();
    setText(value);
    void submit(value);
  }

  const clear = () => {
    setText('');
    setResults([]);
    setLinked(null);
    setError(null);
  };

  // Songs already in the library that match what is typed.
  const needle = text.trim().toLowerCase();
  const mine =
    needle.length > 1 && !isLink(needle)
      ? [...new Map([...favorites, ...playlists.flatMap((p) => p.tracks), ...history].map((t) => [t.videoId, t])).values()]
          .filter((t) => t.title.toLowerCase().includes(needle))
          .slice(0, 5)
      : [];
  const browsing = !results.length && !mine.length && !loading;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: bg }]} edges={['top']}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={styles.heading}>Search</Text>
        <View style={local.box}>
          <Ionicons name="search" size={22} color="#121212" />
          <TextInput
            style={local.input}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => void submit()}
            placeholder="What do you want to listen to?"
            placeholderTextColor="#555"
            returnKeyType="search"
          />
          {text ? (
            <IconButton icon="close" color="#121212" label="Clear" onPress={clear} />
          ) : (
            <IconButton icon="clipboard-outline" color="#121212" label="Paste link" onPress={() => void paste()} />
          )}
        </View>
        {(error ?? notice) && <Text style={styles.error}>{error ?? notice}</Text>}
        {loading && <ActivityIndicator color={accent} />}
        {linked && <Pill label="Save this playlist" onPress={() => ask({ title: 'Save playlist', value: linked.title.slice(0, 100), onSave: (name) => createPlaylist(name, linked.tracks) })} />}
      </View>

      {browsing ? (
        <ScrollView contentContainerStyle={{ gap: 24, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          {languages.length > 0 && (
            <View style={{ paddingHorizontal: 16, gap: 12 }}>
              <Text style={styles.section}>Browse all</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {languages.map((l, i) => (
                  <Pressable key={l} style={[local.tile, { backgroundColor: TILES[i % TILES.length] }]} onPress={() => router.push({ pathname: '/browse', params: { trending: l } })}>
                    <Text style={local.tileText}>{l}</Text>
                    {trending[l]?.[0] && <Image source={{ uri: thumb(trending[l][0].videoId) }} style={local.tileArt} />}
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {artists.length > 0 && (
            <Row title="Artists">
              {artists.map((name) => (
                <Artist key={name} name={name} size={100} />
              ))}
            </Row>
          )}
        </ScrollView>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(t, i) => `${t.videoId}-${i}`}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            mine.length ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.section}>In your library</Text>
                {mine.map((t) => (
                  <TrackRow key={t.videoId} track={t} onPress={() => void play([t])} />
                ))}
              </View>
            ) : undefined
          }
          renderItem={({ item, index: i }) => (
            <TrackRow
              track={item}
              active={queue[index]?.videoId === item.videoId}
              // A search result starts its own mix; a pasted playlist plays in order.
              onPress={() => void (linked ? play(results, i) : play([item]))}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const local = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.text, borderRadius: 6, paddingHorizontal: 12 },
  input: { flex: 1, color: '#121212', fontSize: 15, paddingVertical: 12, fontWeight: '600' },
  tile: { width: '48.5%', height: 100, borderRadius: 6, padding: 12, overflow: 'hidden' },
  tileText: { color: colors.text, fontSize: 17, fontWeight: '800' },
  tileArt: { position: 'absolute', width: 64, height: 64, right: -12, bottom: -6, borderRadius: 4, transform: [{ rotate: '25deg' }] },
});
