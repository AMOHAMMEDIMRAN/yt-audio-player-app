import { View } from 'react-native';
import { AdminPanel } from '../ui/admin';
import { useTheme } from '../ui/theme';

export default function Admin() {
  const { bg } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      <AdminPanel />
    </View>
  );
}
