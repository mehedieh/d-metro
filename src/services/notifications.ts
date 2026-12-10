import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Local notifications only. Remote push for service alerts requires a Firebase project
// (google-services.json); see docs/NOTIFICATIONS.md. Nothing here fabricates alerts —
// we only notify about the user's own journey/card or alerts fetched from the backend.

let configured = false;

export async function ensureNotifications(): Promise<boolean> {
  if (!configured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('journey', {
        name: 'Journey & arrival',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
      });
      await Notifications.setNotificationChannelAsync('card', { name: 'Card balance', importance: Notifications.AndroidImportance.DEFAULT });
      await Notifications.setNotificationChannelAsync('alerts', { name: 'Service updates', importance: Notifications.AndroidImportance.HIGH });
    }
    configured = true;
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

export async function notifyNow(channel: 'journey' | 'card' | 'alerts', title: string, body: string) {
  if (!(await ensureNotifications())) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body },
    trigger: Platform.OS === 'android' ? { channelId: channel, seconds: 1, type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL } : null,
  });
}
