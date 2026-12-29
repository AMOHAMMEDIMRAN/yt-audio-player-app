import { ScrollView } from 'react-native';
import { styles } from '../ui/components';
import { Terms } from '../ui/terms';
import { useTheme } from '../ui/theme';

export default function TermsScreen() {
  const { bg } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={styles.page}>
      <Terms />
    </ScrollView>
  );
}
