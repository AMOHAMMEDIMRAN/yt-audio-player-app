import { useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Pill, styles, type IconName } from './components';
import { Terms } from './terms';
import { colors, useTheme } from './theme';

interface Page {
  icon?: IconName; // the first page shows the app icon instead
  title: string;
  points: [IconName, string][];
}

const PAGES: Page[] = [
  {
    title: 'Welcome to Immufy',
    points: [
      ['lock-closed-outline', 'Immufy is private. Type your name and tap Request approval.'],
      ['chatbubble-outline', 'Tell the owner the code you see.'],
      ['checkmark-circle-outline', 'The app opens by itself once you are approved. Then choose your languages.'],
    ],
  },
  {
    icon: 'search',
    title: 'Find your music',
    points: [
      ['search-outline', 'Search for any song, artist or podcast.'],
      ['clipboard-outline', 'Paste a YouTube video or playlist link in Search.'],
      ['share-social-outline', 'Or tap Share in the YouTube app and pick Immufy.'],
      ['home-outline', 'Home shows trending songs and artists.'],
    ],
  },
  {
    icon: 'play-circle',
    title: 'Listen your way',
    points: [
      ['lock-closed-outline', 'Music keeps playing with the screen locked.'],
      ['radio-outline', 'With Autoplay on, similar songs follow.'],
      ['shuffle', 'Open the player for shuffle, repeat, speed and the sleep timer.'],
    ],
  },
  {
    icon: 'download',
    title: 'Download for offline',
    points: [
      ['ellipsis-vertical', 'Tap ⋮ on any song, then Download. The player has a download button too.'],
      ['arrow-down-circle-outline', 'For a whole list, open it and tap the arrow at the top.'],
      ['wifi', 'Downloading needs internet. Wi-Fi saves mobile data.'],
      ['airplane-outline', 'Downloads play without internet. Find them in Your Library → Downloads.'],
    ],
  },
  {
    icon: 'heart',
    title: 'Keep your favourites',
    points: [
      ['heart-outline', 'Tap the heart to add a song to Favourites.'],
      ['ellipsis-vertical', 'Tap ⋮ on a song to add it to a playlist.'],
      ['color-palette-outline', 'Change colours and languages in Settings.'],
    ],
  },
];

/** With `consent`, it ends with the terms, which have to be accepted. */
export function Guide({ onDone, consent }: { onDone: () => void; consent?: boolean }) {
  const { accent, bg } = useTheme();
  const [step, setStep] = useState(0);
  const terms = step === PAGES.length;
  const page = PAGES[step];
  const last = step === PAGES.length - (consent ? 0 : 1);
  // Skipping goes to the terms when they still have to be accepted.
  const skip = () => (consent ? setStep(PAGES.length) : onDone());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg, padding: 24, gap: 20 }}>
      <Pressable onPress={skip} disabled={terms} hitSlop={12} style={{ alignSelf: 'flex-end', opacity: terms ? 0 : 1 }}>
        <Text style={[styles.dim, { fontWeight: '700' }]}>Skip</Text>
      </Pressable>

      <ScrollView key={step} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 24 }}>
        {!page ? (
          <>
            <Text style={[styles.heading, { textAlign: 'center' }]}>Terms and Conditions</Text>
            <Terms />
          </>
        ) : (
          <>
            {page.icon ? (
              <Ionicons name={page.icon} size={88} color={accent} style={{ alignSelf: 'center' }} />
            ) : (
              <Image source={require('../../assets/icon.png')} style={{ width: 96, height: 96, borderRadius: 24, alignSelf: 'center' }} />
            )}
            <Text style={[styles.heading, { textAlign: 'center' }]}>{page.title}</Text>
            {page.points.map(([icon, text]) => (
              <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Ionicons name={icon} size={24} color={accent} />
                <Text style={[styles.text, { flex: 1, lineHeight: 22 }]}>{text}</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {Array.from({ length: PAGES.length + (consent ? 1 : 0) }, (_, i) => (
          <View key={i} style={{ width: i === step ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === step ? accent : colors.raised }} />
        ))}
      </View>
      <Pill label={terms ? 'I agree' : last ? 'Done' : 'Next'} onPress={() => (last ? onDone() : setStep(step + 1))} />
      <Pressable onPress={() => setStep(step - 1)} disabled={step === 0} style={{ alignSelf: 'center', opacity: step === 0 ? 0 : 1 }}>
        <Text style={styles.dim}>Back</Text>
      </Pressable>
    </SafeAreaView>
  );
}
