import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { BottomTabBar } from 'expo-router/js-tabs';
import { MiniPlayer } from '../../ui/components';
import { colors, useTheme } from '../../ui/theme';

const icon = (name: keyof typeof Ionicons.glyphMap) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Ionicons name={name} size={24} color={color as string} />;
  };

export default function TabsLayout() {
  const { bg } = useTheme();
  return (
    <Tabs
      tabBar={(props) => (
        <View style={{ backgroundColor: bg }}>
          <MiniPlayer />
          <BottomTabBar {...props} />
        </View>
      )}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.dim,
        tabBarStyle: { backgroundColor: bg, borderTopWidth: 0 },
        sceneStyle: { backgroundColor: bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="library" options={{ title: 'Your Library', tabBarIcon: icon('library') }} />
    </Tabs>
  );
}
