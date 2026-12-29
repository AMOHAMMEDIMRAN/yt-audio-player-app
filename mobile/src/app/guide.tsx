import { router } from 'expo-router';
import { Guide } from '../ui/guide';

export default function GuideScreen() {
  return <Guide onDone={() => router.back()} />;
}
