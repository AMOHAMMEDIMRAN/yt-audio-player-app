import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStore } from '../lib/store';

export const colors = {
  bg: '#121212',
  card: '#1c1c1c',
  raised: '#2a2a2a',
  text: '#ffffff',
  dim: '#a7a7a7',
  danger: '#ff8a80',
};

export const ACCENTS = [
  { name: 'Purple', value: '#a855f7' },
  { name: 'Green', value: '#1ed760' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Teal', value: '#14b8a6' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Pink', value: '#ec4899' },
  { name: 'Yellow', value: '#eab308' },
];

const theme = createStore({ accent: ACCENTS[0]!.value, black: false });

export const useTheme = () => {
  const { accent, black } = theme.use();
  return { accent, bg: black ? '#000000' : colors.bg, black };
};

export async function loadTheme() {
  const saved = await AsyncStorage.getItem('theme');
  if (saved) theme.set(JSON.parse(saved));
}

export function setTheme(patch: { accent?: string; black?: boolean }) {
  theme.set(patch);
  void AsyncStorage.setItem('theme', JSON.stringify(theme.get()));
}

/** Mixes a #rrggbb colour with black, for gradients behind white text. */
export const shade = (hex: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * amount).toString(16).padStart(2, '0'))
    .join('');

/** Text on top of the accent colour: black on light colours, white on dark ones. */
export const onAccent = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r! * 0.299 + g! * 0.587 + b! * 0.114 > 140 ? '#000000' : '#ffffff';
};

// Without the black bars that YouTube's default thumbnails have.
export const thumb = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
export const largeArt = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hq720.jpg`;

export const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
