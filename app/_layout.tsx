import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import {
  NotoSansBengali_400Regular,
  NotoSansBengali_500Medium,
  NotoSansBengali_600SemiBold,
  NotoSansBengali_700Bold,
} from '@expo-google-fonts/noto-sans-bengali';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { AppProvider, useApp } from '@/state/app';
import { DatasetProvider } from '@/state/dataset';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5 * 60 * 1000, gcTime: 24 * 3600 * 1000, refetchOnWindowFocus: false },
  },
});

function ThemedStack() {
  const { colors, isDark } = useApp();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => undefined);
  }, [colors.bg]);
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="station/[id]" />
        <Stack.Screen name="fare" />
        <Stack.Screen name="live" />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="recharge" />
        <Stack.Screen name="info" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="about" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="sources" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="route" />
        <Stack.Screen name="trip" options={{ gestureEnabled: false }} />
        <Stack.Screen name="trip-done" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="passport" />
        <Stack.Screen name="safety" />
        <Stack.Screen name="support" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    NotoSansBengali_400Regular,
    NotoSansBengali_500Medium,
    NotoSansBengali_600SemiBold,
    NotoSansBengali_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, error]);

  // If fonts fail to load we still render with system fonts rather than block the app.
  if (!loaded && !error) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <DatasetProvider>
          <ThemedStack />
        </DatasetProvider>
      </AppProvider>
    </QueryClientProvider>
  );
}
