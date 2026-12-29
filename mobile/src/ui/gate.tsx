import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { access, checkAccess, requestAccess } from '../lib/access';
import { AdminPanel } from './admin';
import { Pill, styles } from './components';
import { colors, useTheme } from './theme';

/** Shown until the owner approves this phone. */
export function Gate() {
  const { accent, bg } = useTheme();
  const { status, code, error } = access.use();
  const [name, setName] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [owner, setOwner] = useState(false);

  // Look again every few seconds, so the app opens as soon as it is approved.
  useEffect(() => {
    const timer = setInterval(() => void checkAccess(), 4000);
    return () => clearInterval(timer);
  }, []);

  async function ask() {
    setSending(true);
    await requestAccess(name.trim());
    setSending(false);
    if (access.get().status === 'pending') setSent(true);
  }

  // The owner approves their own phone here the first time.
  if (owner) {
    return (
      <View style={{ flex: 1, backgroundColor: bg, paddingTop: 56 }}>
        <Pressable onPress={() => setOwner(false)} style={{ padding: 16 }}>
          <Text style={styles.text}>‹ Back</Text>
        </Pressable>
        <AdminPanel />
      </View>
    );
  }

  const title = { pending: 'Waiting for approval', blocked: 'Access blocked' }[status as 'pending'] ?? 'Approval needed';

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: bg, justifyContent: 'center', padding: 32, gap: 16 }}>
      <Image source={require('../../assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24, alignSelf: 'center' }} />
      <Text style={[styles.heading, { textAlign: 'center' }]}>{title}</Text>
      {status === 'blocked' ? (
        <Text style={[styles.dim, { textAlign: 'center' }]}>This phone cannot use Immufy.</Text>
      ) : status === 'pending' ? (
        <>
          <Text style={[styles.dim, { textAlign: 'center' }]}>The app opens by itself once you are approved. Your code is</Text>
          <Text style={{ color: accent, fontSize: 32, fontWeight: '800', letterSpacing: 4, textAlign: 'center' }}>{code}</Text>
        </>
      ) : (
        <>
          <Text style={[styles.dim, { textAlign: 'center' }]}>Immufy is private. Ask the owner to let this phone in.</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={colors.dim} maxLength={100} />
          <Pill label={sending ? 'Sending…' : 'Request approval'} disabled={!name.trim() || sending} onPress={() => void ask()} />
        </>
      )}
      {error && <Text style={[styles.error, { textAlign: 'center' }]}>{error}</Text>}
      <Pressable onPress={() => setOwner(true)} style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={styles.dim}>Owner sign in</Text>
      </Pressable>

      <Modal visible={sent && status === 'pending'} transparent animationType="fade" onRequestClose={() => setSent(false)}>
        <View style={{ flex: 1, backgroundColor: '#000a', justifyContent: 'center', padding: 32 }}>
          <View style={{ backgroundColor: colors.raised, borderRadius: 12, padding: 24, gap: 16 }}>
            <Text style={styles.section}>Request sent</Text>
            <Text style={styles.text}>Tell the owner your code: {code}</Text>
            <Pill label="OK" onPress={() => setSent(false)} />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
