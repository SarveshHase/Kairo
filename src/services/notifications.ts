import { Platform } from 'react-native';

let handlerConfigured = false;
let activeNotificationId: string | null = null;

function getNotificationsModule() {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  if (!handlerConfigured) {
    handlerConfigured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function scheduleFocusCompleteNotification(params: {
  endTimestampMs: number;
  tag: string;
  isBreak: boolean;
}): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  await cancelFocusNotification();
  const granted = await ensureNotificationPermission();
  if (!granted) return;

  const delayMs = params.endTimestampMs - Date.now();
  if (delayMs < 1500) return;

  try {
    activeNotificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: params.isBreak ? '⚡ Break Over — Back to Focus! 🚀' : `🎉 ${params.tag} Complete! 🏆`,
        body: params.isBreak
          ? '⏳ Ready for your next Kairos deep-work sprint? Let’s lock in 🔥'
          : '💪 Legendary discipline! Your focus streak is growing & apps are unlocked ✨',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(params.endTimestampMs),
      },
    });
  } catch {
    activeNotificationId = null;
  }
}

export async function cancelFocusNotification(): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications || !activeNotificationId) return;
  const id = activeNotificationId;
  activeNotificationId = null;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Already fired or cleared
  }
}
