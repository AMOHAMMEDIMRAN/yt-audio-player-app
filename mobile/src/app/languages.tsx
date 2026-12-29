import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { getLanguages } from '../lib/catalog';
import { library, updateProfile } from '../lib/library';
import { Pill, styles } from '../ui/components';
import { colors, onAccent, useTheme } from '../ui/theme';

export default function Languages() {
  const { accent, bg } = useTheme();
  const [all, setAll] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>(library.get().languages ?? []);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getLanguages().then(setAll).catch((e) => setError(e.message));
  }, []);

  const toggle = (language: string) =>
    setPicked(picked.includes(language) ? picked.filter((l) => l !== language) : [...picked, language]);

  async function save() {
    try {
      await updateProfile({ languages: picked });
      if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={styles.page}>
      <Text style={styles.heading}>Which languages do you listen to?</Text>
      <Text style={styles.dim}>Pick one or more. You can change this in Settings.</Text>
      {!all.length && !error && <ActivityIndicator color={accent} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {all.map((l) => (
          <Pressable
            key={l}
            onPress={() => toggle(l)}
            style={{ backgroundColor: picked.includes(l) ? accent : colors.raised, borderRadius: 10, paddingVertical: 22, width: '47%', alignItems: 'center' }}>
            <Text style={[styles.section, picked.includes(l) && { color: onAccent(accent) }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {error && <Text style={styles.error}>{error}</Text>}
      <Pill label="Done" disabled={!picked.length} onPress={() => void save()} />
    </ScrollView>
  );
}
