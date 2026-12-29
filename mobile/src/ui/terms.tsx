import { Text, View } from 'react-native';
import { styles } from './components';

const SECTIONS: [string, string][] = [
  ['Private app', 'Immufy is for the owner and people the owner invites, for personal use only. Do not pass the app on, sell it, or use it for business.'],
  ['Where the music comes from', 'Songs come from YouTube. Immufy is not made or approved by YouTube or Google. Songs, pictures and names belong to their owners. Listening or downloading this way may be against YouTube\'s Terms of Service and copyright law where you live. You are responsible for how you use it.'],
  ['Downloads', 'Downloaded songs are only for your own offline listening on this phone. Do not copy or share them.'],
  ['What is stored', 'Your name, phone model, device ID, languages, favourites, playlists, play and download history, and when you last used the app. The owner runs the server and can see this data.'],
  ['Your access', 'The owner can approve, block or remove any phone at any time. Removing a phone deletes its data from the server. Ask the owner if you want yours deleted.'],
  ['No guarantee', 'Immufy is a hobby project. It may stop working or lose data at any time.'],
];

export function Terms() {
  return (
    <View style={{ gap: 16 }}>
      {SECTIONS.map(([title, text]) => (
        <View key={title} style={{ gap: 6 }}>
          <Text style={[styles.text, { fontWeight: '800' }]}>{title}</Text>
          <Text style={[styles.dim, { lineHeight: 20 }]}>{text}</Text>
        </View>
      ))}
    </View>
  );
}
