import { Platform } from 'react-native';
import { KairoBlocker } from '@kairo/blocker';

const FOCUS_COMPLETE_NOTIFICATION_ID = 'kairo_focus_complete';

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return KairoBlocker.requestNotificationPermission();
}

export async function scheduleFocusCompleteNotification(params: {
  endTimestampMs: number;
  tag: string;
  isBreak: boolean;
}): Promise<void> {
  if (Platform.OS === 'web') return;

  await cancelFocusNotification();
  await ensureNotificationPermission();

  const delayMs = params.endTimestampMs - Date.now();
  if (delayMs < 1500) return;

  const title = params.isBreak
    ? '⚡ Break Over — Back to Focus! 🚀'
    : `🎉 ${params.tag} Complete! 🏆`;
  const body = params.isBreak
    ? '⏳ Ready for your next Kairos deep-work sprint? Let’s lock in 🔥'
    : '💪 Legendary discipline! Your focus streak is growing & apps are unlocked ✨';

  await KairoBlocker.scheduleLocalNotification(
    FOCUS_COMPLETE_NOTIFICATION_ID,
    title,
    body,
    params.endTimestampMs
  );
}

export async function cancelFocusNotification(): Promise<void> {
  if (Platform.OS === 'web') return;
  await KairoBlocker.cancelLocalNotification(FOCUS_COMPLETE_NOTIFICATION_ID);
}
