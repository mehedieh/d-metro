import { Tabs } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '@/state/app';
import { Icon, type IconName } from '@/ui/primitives';

const TABS: { name: string; key: 'home' | 'map' | 'journey' | 'cards' | 'explore'; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', key: 'home', icon: 'home-outline', iconActive: 'home' },
  { name: 'map', key: 'map', icon: 'map-outline', iconActive: 'map' },
  { name: 'journey', key: 'journey', icon: 'navigate-outline', iconActive: 'navigate' },
  { name: 'cards', key: 'cards', icon: 'card-outline', iconActive: 'card' },
  { name: 'explore', key: 'explore', icon: 'compass-outline', iconActive: 'compass' },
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
