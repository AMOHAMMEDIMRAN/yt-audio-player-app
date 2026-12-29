import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Track } from '../lib/api';
import { download, downloads, removeDownload } from '../lib/downloads';
import { addToPlaylist, createPlaylist, library, removeFromPlaylist, toggleFavorite } from '../lib/library';
import { addToQueue, play, player } from '../lib/player';
import { createStore } from '../lib/store';
import { colors, onAccent, useTheme } from './theme';

interface Prompt {
  title: string;
  value?: string;
  onSave: (name: string) => Promise<unknown>;
}

export const dialogs = createStore<{
  song: Track | null;
  playlistId: string | null; // set when the song was opened inside a playlist
  picking: boolean;
  prompt: Prompt | null;
  notice: string | null;
}>({ song: null, playlistId: null, picking: false, prompt: null, notice: null });

export const openSong = (song: Track, playlistId: string | null = null) =>
  dialogs.set({ song, playlistId, picking: false, notice: null });
export const ask = (prompt: Prompt) => dialogs.set({ prompt, song: null });
const close = () => dialogs.set({ song: null, prompt: null });

/** Runs an action and shows why it failed, if it did. */
export function run(action: () => Promise<unknown>) {
  action().catch((e) => dialogs.set({ notice: e instanceof Error ? e.message : String(e) }));
}

function Option({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.option} onPress={onPress}>
      <Ionicons name={icon} size={22} color={colors.dim} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

function SongSheet({ song }: { song: Track }) {
  const { playlistId, picking } = dialogs.use();
  const { favorites, playlists } = library.use();
  const saved = downloads.use().tracks.some((t) => t.videoId === song.videoId);
  const liked = favorites.some((t) => t.videoId === song.videoId);

  const act = (action: () => unknown) => {
    close();
    run(async () => action());
  };

  if (picking) {
    return (
      <ScrollView style={{ maxHeight: 360 }}>
        <Option
          icon="add"
          label="New playlist"
          onPress={() => ask({ title: 'New playlist', onSave: (name) => createPlaylist(name, [song]) })}
        />
        {playlists.map((p) => (
          <Option key={p.id} icon="musical-notes" label={p.name} onPress={() => act(() => addToPlaylist(p.id, song))} />
        ))}
      </ScrollView>
    );
  }

  return (
    <View>
      <Option icon={liked ? 'heart' : 'heart-outline'} label={liked ? 'Remove from favourites' : 'Add to favourites'} onPress={() => act(() => toggleFavorite(song))} />
      <Option icon="add-circle-outline" label="Add to playlist" onPress={() => dialogs.set({ picking: true })} />
      {playlistId && <Option icon="remove-circle-outline" label="Remove from this playlist" onPress={() => act(() => removeFromPlaylist(playlistId, song.videoId))} />}
      <Option icon="play-skip-forward-outline" label="Play next" onPress={() => act(() => addToQueue(song, true))} />
      <Option icon="list" label="Add to queue" onPress={() => act(() => addToQueue(song))} />
      <Option
        icon="radio-outline"
        label="Start mix from this song"
        onPress={() => act(async () => {
          if (!player.get().autoplay) player.set({ autoplay: true });
          await play([song]);
        })}
      />
      <Option icon={saved ? 'trash-outline' : 'download-outline'} label={saved ? 'Remove download' : 'Download'} onPress={() => act(() => (saved ? removeDownload(song.videoId) : download(song)))} />
      <Option icon="share-social-outline" label="Share link" onPress={() => act(() => Share.share({ message: `https://youtu.be/${song.videoId}` }))} />
    </View>
  );
}

function NameForm({ prompt }: { prompt: Prompt }) {
  const { accent } = useTheme();
  const [name, setName] = useState(prompt.value ?? '');
  const save = () => {
    if (!name.trim()) return;
    close();
    run(() => prompt.onSave(name.trim()));
  };
  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.heading}>{prompt.title}</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} autoFocus maxLength={100} onSubmitEditing={save} />
      <Pressable style={[styles.save, { backgroundColor: accent }]} onPress={save}>
        <Text style={[styles.heading, { color: onAccent(accent) }]}>Save</Text>
      </Pressable>
    </View>
  );
}

export function Dialogs() {
  const { song, prompt } = dialogs.use();
  return (
    <Modal visible={!!(song || prompt)} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.backdrop} behavior="padding">
        <Pressable style={{ flex: 1 }} onPress={close} />
        <View style={styles.sheet}>
          {song && <Text style={styles.heading} numberOfLines={2}>{song.title}</Text>}
          {song && <SongSheet song={song} />}
          {prompt && <NameForm key={prompt.title} prompt={prompt} />}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#0009' },
  sheet: { backgroundColor: colors.card, padding: 20, paddingBottom: 36, borderTopLeftRadius: 18, borderTopRightRadius: 18, gap: 8 },
  option: { flexDirection: 'row', gap: 16, alignItems: 'center', paddingVertical: 12 },
  label: { color: colors.text, fontSize: 16, flex: 1 },
  heading: { color: colors.text, fontSize: 17, fontWeight: '700' },
  input: { backgroundColor: colors.raised, color: colors.text, borderRadius: 8, padding: 12 },
  save: { borderRadius: 24, padding: 12, alignItems: 'center' },
});
