import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, Share, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { download, downloads } from '../lib/downloads';
import { library, toggleFavorite } from '../lib/library';
import {
  cycleRate, cycleRepeat, cycleSleep, next, playAt, player, previous, seekBy, seekTo,
  toggle, toggleAutoplay, toggleShuffle,
} from '../lib/player';
import { Chip, IconButton, TrackRow, styles } from '../ui/components';
import { openSong, run } from '../ui/dialogs';
import { clock, colors, largeArt, shade, thumb, useTheme } from '../ui/theme';

/** Tap or drag to move through the song. */
function SeekBar({ position, duration }: { position: number; duration: number }) {
  const [dragging, setDragging] = useState<number | null>(null);
  const width = useRef(1);
  const at = (e: GestureResponderEvent) => Math.max(0, Math.min(1, e.nativeEvent.locationX / width.current));
  const share = dragging ?? (duration ? Math.min(1, position / duration) : 0);

  return (
    <View>
      <View
        style={{ paddingVertical: 14 }}
        onLayout={(e) => (width.current = e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => setDragging(at(e))}
        onResponderMove={(e) => setDragging(at(e))}
        onResponderRelease={(e) => {
          void seekTo(at(e) * duration);
          setDragging(null);
        }}
        onResponderTerminate={() => setDragging(null)}>
        <View style={local.bar} pointerEvents="none">
          <View style={[local.fill, { width: `${share * 100}%` }]} />
          <View style={[local.knob, { left: `${share * 100}%` }]} />
        </View>
      </View>
      <View style={local.between}>
        <Text style={styles.dim}>{clock(share * duration)}</Text>
        <Text style={styles.dim}>{clock(duration)}</Text>
      </View>
    </View>
  );
}

/** The wide thumbnail, falling back to the small one when there is no large one. */
function Art({ videoId }: { videoId: string }) {
  const [small, setSmall] = useState(false);
  return <Image source={{ uri: small ? thumb(videoId) : largeArt(videoId) }} onError={() => setSmall(true)} style={local.art} />;
}

export default function Player() {
  const { accent, bg } = useTheme();
  const s = player.use();
  const { favorites } = library.use();
  const saved = downloads.use();
  const [showQueue, setShowQueue] = useState(false);
  const track = s.queue[s.index];

  if (!track) {
    return (
      <SafeAreaView style={[styles.screen, { backgroundColor: bg, padding: 20, gap: 12 }]}>
        <IconButton icon="chevron-down" label="Close" onPress={() => router.back()} />
        <Text style={styles.dim}>{s.error ?? 'Nothing is playing.'}</Text>
      </SafeAreaView>
    );
  }

  const liked = favorites.some((t) => t.videoId === track.videoId);
  const sleepMinutes = s.sleepAt ? Math.max(1, Math.ceil((s.sleepAt - Date.now()) / 60_000)) : 0;

  return (
    <LinearGradient colors={[shade(accent, 0.6), shade(accent, 0.22), bg]} style={{ flex: 1 }}>
      <SafeAreaView style={[styles.screen, { paddingHorizontal: 24 }]}>
        <View style={[local.between, { paddingVertical: 8 }]}>
          <IconButton icon="chevron-down" size={28} label="Close" onPress={() => router.back()} />
          <Text style={[styles.text, { fontWeight: '700', fontSize: 13 }]}>{showQueue ? 'Queue' : 'Now playing'}</Text>
          <IconButton icon="ellipsis-vertical" label="Song options" onPress={() => openSong(track)} />
        </View>

        {showQueue ? (
          <FlatList
            data={s.queue}
            keyExtractor={(t, i) => `${t.videoId}-${i}`}
            renderItem={({ item, index }) => <TrackRow track={item} active={index === s.index} onPress={() => playAt(index)} />}
          />
        ) : (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Art key={track.videoId} videoId={track.videoId} />
          </View>
        )}

        <View style={[local.between, { gap: 16 }]}>
          <Text style={[styles.section, { flex: 1 }]} numberOfLines={2}>{track.title}</Text>
          <IconButton icon={liked ? 'heart' : 'heart-outline'} color={liked ? accent : colors.text} size={30} label="Favourite" onPress={() => run(() => toggleFavorite(track))} />
        </View>
        {(s.error ?? saved.error) && <Text style={styles.error}>{s.error ?? saved.error}</Text>}

        <SeekBar position={s.position} duration={s.duration} />

        <View style={[local.between, { marginVertical: 12 }]}>
          <IconButton icon="shuffle" size={28} color={s.shuffle ? accent : colors.text} label="Shuffle" onPress={toggleShuffle} />
          <IconButton icon="play-skip-back" size={34} label="Previous" onPress={() => void previous()} />
          <Pressable style={local.playButton} onPress={() => void toggle()} accessibilityLabel="Play or pause">
            {s.buffering ? <ActivityIndicator color="#000" /> : <Ionicons name={s.playing ? 'pause' : 'play'} size={34} color="#000" />}
          </Pressable>
          <IconButton icon="play-skip-forward" size={34} label="Next" onPress={() => next()} />
          <View>
            <IconButton icon="repeat" size={28} color={s.repeat === 'none' ? colors.text : accent} label="Repeat" onPress={cycleRepeat} />
            {s.repeat === 'single' && <Text style={[local.one, { color: accent }]}>1</Text>}
          </View>
        </View>

        <View style={[local.between, { marginBottom: 12 }]}>
          <IconButton icon="share-social-outline" label="Share" onPress={() => void Share.share({ message: `https://youtu.be/${track.videoId}` })} />
          {saved.busy.includes(track.videoId) ? (
            <ActivityIndicator color={accent} />
          ) : saved.tracks.some((t) => t.videoId === track.videoId) ? (
            <Ionicons name="arrow-down-circle" size={28} color={accent} accessibilityLabel="Downloaded" />
          ) : (
            <IconButton icon="arrow-down-circle-outline" size={28} label="Download" onPress={() => void download(track)} />
          )}
          <IconButton icon="list" size={28} color={showQueue ? accent : colors.text} label="Queue" onPress={() => setShowQueue(!showQueue)} />
        </View>
        <View style={local.chips}>
          <Chip label="-15s" onPress={() => void seekBy(-15)} />
          <Chip label="+15s" onPress={() => void seekBy(15)} />
          <Chip label={`${s.rate}x`} on={s.rate !== 1} onPress={cycleRate} />
          <Chip label={sleepMinutes ? `Sleep ${sleepMinutes}m` : 'Sleep'} on={!!s.sleepAt} onPress={cycleSleep} />
          <Chip label="Autoplay" on={s.autoplay} onPress={toggleAutoplay} />
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const local = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  art: { width: '100%', aspectRatio: 1, borderRadius: 8, backgroundColor: colors.card },
  bar: { height: 4, borderRadius: 2, backgroundColor: '#ffffff40', justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: colors.text },
  knob: { position: 'absolute', width: 12, height: 12, borderRadius: 6, marginLeft: -6, backgroundColor: colors.text },
  playButton: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  one: { position: 'absolute', right: -5, top: -4, fontSize: 11, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 12 },
});
