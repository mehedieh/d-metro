import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/state/app';
import { Icon, type IconName } from '@/ui/primitives';

const TABS: { name: string; key: 'home' | 'map' | 'journey' | 'cards' | 'guide'; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', key: 'home', icon: 'home-outline', iconActive: 'home' },
  { name: 'journey', key: 'journey', icon: 'git-branch-outline', iconActive: 'git-branch' },
  { name: 'map', key: 'map', icon: 'map-outline', iconActive: 'map' },
  { name: 'cards', key: 'cards', icon: 'card-outline', iconActive: 'card' },
  { name: 'guide', key: 'guide', icon: 'book-outline', iconActive: 'book' },
];

export default function TabsLayout() {
  const { colors, t, font } = useApp();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, paddingTop: 4 },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
      screenListeners={{ tabPress: () => Haptics.selectionAsync().catch(() => undefined) }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(`tabs.${tab.key}`),
            tabBarAccessibilityLabel: t(`tabs.${tab.key}`),
            tabBarIcon: ({ focused, color }) => <Icon name={focused ? tab.iconActive : tab.icon} size={23} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
