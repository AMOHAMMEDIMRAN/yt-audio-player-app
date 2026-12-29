import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as Application from 'expo-application';
import { checkAccess, fullUrl } from '../lib/access';
import { Pill, styles } from './components';
import { colors, useTheme } from './theme';

interface Phone {
  id: string;
  name: string;
  model: string;
  code: string;
  status: 'pending' | 'approved' | 'blocked';
  lastSeenAt: string | null;
}

const GROUPS = [
  ['pending', 'Waiting for approval'],
  ['approved', 'Approved'],
  ['blocked', 'Blocked'],
] as const;

/** The server checks the password on every request; it is never saved on the phone. */
async function admin<T>(password: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(fullUrl(`/api/v1/admin${path}`), {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${password}` },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error('Cannot reach the server. Check your connection.');
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.message ?? `Server error (${res.status})`);
  return json.data as T;
}

function Action({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.chip}>
      <Text style={[styles.text, { fontSize: 13, fontWeight: '600' }, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function AdminPanel() {
  const { accent } = useTheme();
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState<string | null>(null);
  const [phones, setPhones] = useState<Phone[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const load = useCallback(async (secret: string) => {
    try {
      setPhones(await admin<Phone[]>(secret, '/devices'));
      setPassword(secret);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // New requests appear without pulling to refresh.
  useEffect(() => {
    if (!password) return;
    const timer = setInterval(() => void load(password), 5000);
    return () => clearInterval(timer);
  }, [password, load]);

  async function change(phone: Phone, method: 'PATCH' | 'DELETE', status?: Phone['status']) {
    try {
      await admin(password!, `/devices/${phone.id}`, method, status && { status });
      await load(password!);
      await checkAccess(); // in case it was this phone
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (!password) {
    return (
      <View style={{ gap: 14, padding: 16 }}>
        <Text style={styles.section}>Owner sign in</Text>
        <TextInput
          style={styles.input}
          value={typed}
          onChangeText={setTyped}
          onSubmitEditing={() => void load(typed)}
          placeholder="Admin password"
          placeholderTextColor={colors.dim}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pill label="Open" disabled={!typed} onPress={() => void load(typed)} />
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {error && <Text style={styles.error}>{error}</Text>}
      {GROUPS.map(([status, title]) => {
        const group = phones.filter((p) => p.status === status);
        return (
          <View key={status} style={{ gap: 10 }}>
            <Text style={styles.section}>{title} ({group.length})</Text>
            {group.map((phone) => {
              const mine = phone.id === Application.getAndroidId();
              return (
                <View key={phone.id} style={{ backgroundColor: colors.card, borderRadius: 10, padding: 14, gap: 8 }}>
                  <Text style={[styles.text, { fontWeight: '700' }]}>
                    {phone.name}
                    {mine && <Text style={{ color: accent }}>  This phone</Text>}
                  </Text>
                  <Text style={styles.dim}>
                    {phone.model || 'Unknown phone'} · Code {phone.code}
                    {phone.lastSeenAt ? ` · Used ${new Date(phone.lastSeenAt).toLocaleDateString()}` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {status !== 'approved' && <Action label={status === 'blocked' ? 'Unblock' : 'Approve'} onPress={() => void change(phone, 'PATCH', 'approved')} />}
                    {status !== 'blocked' && !mine && <Action label={status === 'pending' ? 'Reject' : 'Block'} danger onPress={() => void change(phone, 'PATCH', 'blocked')} />}
                    {!mine && (
                      <Action
                        label={removing === phone.id ? 'Tap again to remove' : 'Remove'}
                        danger
                        onPress={() => {
                          if (removing !== phone.id) return setRemoving(phone.id);
                          setRemoving(null);
                          void change(phone, 'DELETE');
                        }}
                      />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </ScrollView>
  );
}
