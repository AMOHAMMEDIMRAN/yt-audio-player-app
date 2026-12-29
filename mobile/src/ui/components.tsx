import type { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Track } from '../lib/api';
import { artistImage } from '../lib/catalog';
import { downloads } from '../lib/downloads';
import { library, toggleFavorite } from '../lib/library';
import { play, playShuffled, player, toggle } from '../lib/player';
import { openSong, run } from './dialogs';
import { clock, colors, onAccent, shade, thumb, useTheme } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;

export function IconButton({ icon, onPress, size = 24, color = colors.text, label }: { icon: IconName; onPress: () => void; size?: number; color?: string; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label} style={({ pressed }) => pressed && { opacity: 0.5 }}>
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const { accent } = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && { backgroundColor: accent }]}>
      <Text style={{ color: on ? onAccent(accent) : colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { accent } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[styles.pill, { backgroundColor: accent }, disabled && { opacity: 0.4 }]}>
      <Text style={{ color: onAccent(accent), fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}

export function TrackRow({ track, onPress, playlistId, active, number }: { track: Track; onPress: () => void; playlistId?: string; active?: boolean; number?: number }) {
  const { accent } = useTheme();
  const { tracks, busy } = downloads.use();
  const saved = tracks.some((t) => t.videoId === track.videoId);
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]} onPress={onPress} onLongPress={() => openSong(track, playlistId)}>
      {number !== undefined && <Text style={[styles.dim, { width: 20 }]}>{number}</Text>}
      <Image source={{ uri: thumb(track.videoId) }} style={styles.thumb} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.text, active && { color: accent }]} numberOfLines={1}>{track.title}</Text>
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          {saved && <Ionicons name="arrow-down-circle" size={13} color={accent} />}
          {busy.includes(track.videoId) && <ActivityIndicator size={12} color={accent} />}
          <Text style={styles.dim}>{track.duration ? clock(track.duration) : 'Song'}</Text>
        </View>
      </View>
      <IconButton icon="ellipsis-vertical" size={18} color={colors.dim} label="Song options" onPress={() => openSong(track, playlistId)} />
    </Pressable>
  );
}

/** A titled sideways row, with an optional "Show all". */
export function Row({ title, onMore, children }: { title: string; onMore?: () => void; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 }}>
        <Text style={styles.section}>{title}</Text>
        {onMore && (
          <Pressable onPress={onMore} hitSlop={10}>
            <Text style={[styles.dim, { fontWeight: '700' }]}>Show all</Text>
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 16 }}>
        {children}
      </ScrollView>
    </View>
  );
}

/** Large cover cards. Tapping one plays it, followed by its mix. */
export function Shelf({ title, tracks, onMore, loading }: { title: string; tracks: Track[]; onMore?: () => void; loading?: boolean }) {
  if (!tracks.length && !loading) return null;
  return (
    <Row title={title} onMore={onMore}>
      {tracks.length === 0
        ? [0, 1, 2].map((i) => <View key={i} style={styles.cover} />)
        : tracks.slice(0, 15).map((t) => (
            <Pressable key={t.videoId} style={{ width: 144 }} onPress={() => void play([t])} onLongPress={() => openSong(t)}>
              <Image source={{ uri: thumb(t.videoId) }} style={styles.cover} />
              <Text style={[styles.dim, { marginTop: 8 }]} numberOfLines={2}>{t.title}</Text>
            </Pressable>
          ))}
    </Row>
  );
}

/** A round artist photo, with the initial shown while it loads. */
export function Artist({ name, size = 120 }: { name: string; size?: number }) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Pressable style={{ width: size, alignItems: 'center', gap: 8 }} onPress={() => router.push({ pathname: '/browse', params: { artist: name } })}>
      <View style={[round, { backgroundColor: colors.raised, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }]}>
        <Text style={styles.heading}>{name[0]}</Text>
        <Image source={artistImage(name)} style={[round, { position: 'absolute' }]} />
      </View>
      <Text style={[styles.text, { textAlign: 'center', fontSize: 13 }]} numberOfLines={1}>{name}</Text>
    </Pressable>
  );
}

/** Four covers in a square, like a playlist picture. */
export function Cover({ tracks, size, icon = 'musical-notes' }: { tracks: Track[]; size: number; icon?: IconName }) {
  const { accent } = useTheme();
  const box = { width: size, height: size, borderRadius: 4, overflow: 'hidden' as const };
  if (!tracks.length) {
    return (
      <LinearGradient colors={[accent, shade(accent, 0.35)]} style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
        <Ionicons name={icon} size={size * 0.42} color="#fff" />
      </LinearGradient>
    );
  }
  if (tracks.length < 4) return <Image source={{ uri: thumb(tracks[0]!.videoId) }} style={box} />;
  return (
    <View style={[box, { flexDirection: 'row', flexWrap: 'wrap' }]}>
      {tracks.slice(0, 4).map((t) => (
        <Image key={t.videoId} source={{ uri: thumb(t.videoId) }} style={{ width: size / 2, height: size / 2 }} />
      ))}
    </View>
  );
}

/** The top of a song list: cover, name and the big play button. */
export function ListHeader({ title, subtitle, tracks, icon, actions }: { title: string; subtitle: string; tracks: Track[]; icon?: IconName; actions?: ReactNode }) {
  const { accent, bg } = useTheme();
  return (
    <LinearGradient colors={[shade(accent, 0.55), bg]} style={{ padding: 16, paddingTop: 56, gap: 14 }}>
      <View style={{ alignItems: 'center', elevation: 12 }}>
        <Cover tracks={tracks} size={200} icon={icon} />
      </View>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.dim}>{subtitle}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 }}>
        {actions}
        <View style={{ flex: 1 }} />
        {tracks.length > 0 && (
          <>
            <IconButton icon="shuffle" size={28} label="Shuffle play" onPress={() => void playShuffled(tracks)} />
            <Pressable accessibilityLabel="Play" onPress={() => void play(tracks)} style={[styles.bigPlay, { backgroundColor: accent }]}>
              <Ionicons name="play" size={28} color={onAccent(accent)} />
            </Pressable>
          </>
        )}
      </View>
    </LinearGradient>
  );
}

export function MiniPlayer() {
  const { accent } = useTheme();
  const { queue, index, playing, buffering, position, duration } = player.use();
  const { favorites } = library.use();
  const track = queue[index];
  if (!track) return null;
  const liked = favorites.some((t) => t.videoId === track.videoId);

  return (
    <Pressable style={[styles.mini, { backgroundColor: shade(accent, 0.38) }]} onPress={() => router.push('/player')}>
      <View style={styles.miniRow}>
        <Image source={{ uri: thumb(track.videoId) }} style={styles.miniThumb} />
        <Text style={[styles.text, { flex: 1, fontSize: 13, fontWeight: '600' }]} numberOfLines={1}>{track.title}</Text>
        {buffering && <ActivityIndicator color={colors.text} />}
        <IconButton icon={liked ? 'heart' : 'heart-outline'} label="Favourite" onPress={() => run(() => toggleFavorite(track))} />
        <IconButton icon={playing ? 'pause' : 'play'} size={28} label="Play or pause" onPress={() => void toggle()} />
      </View>
      <View style={styles.miniTrack}>
        <View style={{ height: 2, backgroundColor: colors.text, width: `${duration ? Math.min(100, (position / duration) * 100) : 0}%` }} />
      </View>
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { padding: 16, gap: 20, paddingBottom: 32 },
  heading: { color: colors.text, fontSize: 24, fontWeight: '800' },
  section: { color: colors.text, fontSize: 21, fontWeight: '800' },
  text: { color: colors.text, fontSize: 15 },
  dim: { color: colors.dim, fontSize: 13 },
  error: { color: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7 },
  thumb: { width: 50, height: 50, borderRadius: 4, backgroundColor: colors.card },
  cover: { width: 144, height: 144, borderRadius: 6, backgroundColor: colors.card },
  input: { backgroundColor: colors.raised, color: colors.text, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10 },
  chip: { backgroundColor: colors.raised, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 },
  pill: { borderRadius: 26, paddingHorizontal: 24, paddingVertical: 12, alignItems: 'center' },
  bigPlay: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  mini: { marginHorizontal: 8, borderRadius: 8, overflow: 'hidden' },
  miniRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingRight: 14 },
  miniThumb: { width: 40, height: 40, borderRadius: 4 },
  miniTrack: { marginHorizontal: 8, backgroundColor: '#ffffff33', height: 2 },
});
