import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createStore } from './store';

// The server is built into the app (EXPO_PUBLIC_SERVER_URL).
export const SERVER = process.env.EXPO_PUBLIC_SERVER_URL ?? 'https://music.mohammedimran.xyz';
export const fullUrl = (path: string) => SERVER + path;

export type Status = 'unknown' | 'none' | 'pending' | 'approved' | 'blocked';
interface Access {
  status: Status;
  code?: string;
  stream?: string; // signature for song links
}

export const access = createStore<Access & { error: string | null }>({ status: 'unknown', error: null });

// The device ID says which phone this is; the secret key proves it.
let id = '';
export const deviceId = () => id;
let key = '';

export const authHeaders = () => ({ 'X-Device-Id': deviceId(), 'X-Device-Key': key });

export const songUrl = (path: string) =>
  `${fullUrl(path)}?d=${deviceId()}&s=${access.get().stream ?? ''}`;

export async function loadAccess() {
  id = Platform.OS === 'ios' ? ((await Application.getIosIdForVendorAsync()) ?? '') : Application.getAndroidId();
  key = (await SecureStore.getItemAsync('key')) ?? '';
  if (!key) {
    key = `${Crypto.randomUUID()}${Crypto.randomUUID()}`.replace(/-/g, '');
    await SecureStore.setItemAsync('key', key);
  }
  // An approved phone can open its downloads without a connection.
  const saved = await AsyncStorage.getItem('access');
  if (saved) access.set(JSON.parse(saved));
}

async function call(path: string, body?: unknown) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 10_000);
  try {
    const res = await fetch(fullUrl(`/api/v1/access${path}`), {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: body ? JSON.stringify(body) : undefined,
      signal: abort.signal,
    }).catch(() => {
      throw new Error('Cannot reach the server. Check your connection.');
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.message ?? `Server error (${res.status})`);
    const { status, code, stream } = json.data as Access;
    access.set({ status, code, stream, error: null });
    await AsyncStorage.setItem('access', JSON.stringify({ status, code, stream }));
  } finally {
    clearTimeout(timer);
  }
}

const failed = (e: unknown) => access.set({ error: e instanceof Error ? e.message : String(e) });

export const checkAccess = () => call('/status').catch(failed);

export const requestAccess = (name: string) => {
  const { Brand = '', Model = '' } = Platform.constants as { Brand?: string; Model?: string };
  return call('/request', { name, model: `${Brand} ${Model}`.trim() }).catch(failed);
};
