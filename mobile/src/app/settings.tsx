import { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { clearTaste, library, updateProfile } from '../lib/library';
import { Pill, styles } from '../ui/components';
import { ACCENTS, colors, onAccent, setTheme, useTheme } from '../ui/theme';

function Appearance() {
  const { accent, black } = useTheme();
  const [code, setCode] = useState('');

  const type = (value: string) => {
    const clean = value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
    setCode(clean);
    if (clean.length === 6) setTheme({ accent: `#${clean.toLowerCase()}` });
  };

  return (
    <View style={{ gap: 14 }}>
      <Text style={styles.section}>Theme</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {ACCENTS.map((a) => (
          <Pressable key={a.value} accessibilityLabel={a.name} onPress={() => setTheme({ accent: a.value })} style={{ alignItems: 'center', gap: 4, width: 64 }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: a.value, alignItems: 'center', justifyContent: 'center' }}>
              {accent === a.value && <Ionicons name="checkmark" size={28} color={onAccent(a.value)} />}
            </View>
            <Text style={styles.dim}>{a.name}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: accent }} />
        <Text style={styles.text}>Your own colour  #</Text>
        <TextInput style={[styles.input, { flex: 1 }]} value={code} onChangeText={type} placeholder={accent.slice(1)} placeholderTextColor={colors.dim} autoCapitalize="none" autoCorrect={false} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.text}>Pure black background</Text>
        <Switch value={black} onValueChange={(value) => setTheme({ black: value })} trackColor={{ true: accent }} />
      </View>
    </View>
  );
}

export default function Settings() {
  const { bg } = useTheme();
  const [name, setName] = useState(library.get().name);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function save() {
    try {
      await updateProfile({ name: name.trim() });
      setMessage('Saved.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }

  async function reset() {
    if (!confirming) return setConfirming(true);
    setConfirming(false);
    await clearTaste().then(
      () => setMessage('Listening history cleared.'),
      (e) => setMessage(e.message),
    );
  }

  return (
    <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Appearance />
      <Text style={styles.section}>Music</Text>
      <Pressable onPress={() => router.push('/languages')} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.text}>Languages</Text>
        <Text style={styles.dim}>{library.get().languages?.join(', ') || 'Choose'}</Text>
      </Pressable>
      <Text style={styles.text}>Name of this phone</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="My phone" placeholderTextColor={colors.dim} maxLength={100} />
      <Pill label="Save name" disabled={!name.trim()} onPress={() => void save()} />
      {message && <Text style={styles.dim}>{message}</Text>}
      <Text style={styles.dim}>Songs come from YouTube through the Immufy server, which keeps what you play to suggest music.</Text>
      <Pressable onPress={() => router.push('/guide')}>
        <Text style={styles.text}>How to use Immufy</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/terms')}>
        <Text style={styles.text}>Terms and Conditions</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/admin')} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.text}>Admin</Text>
        <Ionicons name="lock-closed-outline" size={20} color={colors.dim} />
      </Pressable>
      <Pressable onPress={() => void reset()}>
        <Text style={styles.error}>{confirming ? 'Tap again to clear listening history and taste' : 'Clear listening history and taste'}</Text>
      </Pressable>
    </ScrollView>
  );
}
