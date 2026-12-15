import { Platform } from 'react-native';
import { ensureNotificationPermission } from '@/services/notifications';
import type { NudgeTone, WittyNudgesConfig } from '@/types/kairo';

interface WittyMessage {
  title: string;
  body: string;
}

const NUDGE_BANK: Record<NudgeTone, WittyMessage[]> = {
  gentle: [
    {
      title: 'A calm morning check-in ☀️',
      body: 'Start with one 25-minute focus block before checking social feeds.',
    },
    {
      title: 'Protect your afternoon energy 🌿',
      body: 'Feeling pulled toward scrolling? Take a 10-second breath and lock in.',
    },
    {
      title: 'Keep your focus streak alive ✨',
      body: 'Just 15 quiet minutes today keeps your Kairos momentum going.',
    },
    {
      title: 'Wind-down reminder 🌙',
      body: 'Put the phone down early tonight — tomorrow you will thank you.',
    },
  ],
  playful: [
    {
      title: 'Even Zomato cannot deliver lost time 🛵',
      body: 'Skip the 45-minute Reels order. Cook up a 25-minute Focus Session instead.',
    },
    {
      title: 'Kai is watching your streak 👀',
      body: 'Your focus streak is doing cardio waiting for you. 15 mins to keep it safe!',
    },
    {
      title: 'Breaking news: Reels will still exist later 📰',
      body: 'Your goals will not wait forever though. Tap to start a quick Pomodoro!',
    },
    {
      title: '2 AM scroll alert incoming 🚨',
      body: 'Turn on Sleep Mode before "just one more video" becomes sunrise.',
    },
    {
      title: 'Plot twist: You actually finished your work 🎬',
      body: 'Open Kairo, hit Begin Session, and become the main character today.',
    },
  ],
  roast: [
    {
      title: 'Duolingo owl called. He is worried about you 🦉',
      body: 'Zero focus minutes today? Open Kairo before your streak packs its bags.',
    },
    {
      title: 'Put the Reels down, chief 💀',
      body: 'You watched 47 strangers dance instead of studying. Time for a Strict Lock.',
    },
    {
      title: 'Your dream future is on hold 📞',
      body: 'Instagram does not pay your bills. Start a 25m Strict Mode session right now.',
    },
    {
      title: 'Still awake scrolling? Bold strategy 🤡',
      body: 'Your brain begged us to lock your apps. Tap Kairo and go to sleep.',
    },
    {
      title: 'Caught in 4K avoiding deep work 📸',
      body: 'No excuses. One focused Pomodoro — Kai dares you.',
    },
  ],
};

function getNotificationsModule() {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

export function pickRandomNudge(tone: NudgeTone): WittyMessage {
  const list = NUDGE_BANK[tone] ?? NUDGE_BANK.playful;
  return list[Math.floor(Math.random() * list.length)];
}

export async function syncWittyNudgeSchedules(config: WittyNudgesConfig): Promise<boolean> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return false;

  // Cancel previously scheduled Kairo witty nudges (leaving Focus Timer notifications untouched)
  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of existing) {
      if (req.content.data && (req.content.data as Record<string, unknown>).kairoKind === 'witty_nudge') {
        await Notifications.cancelScheduledNotificationAsync(req.identifier);
      }
    }
  } catch {
    // Continue
  }

  if (!config.enabled) return true;

  const granted = await ensureNotificationPermission();
  if (!granted) return false;

  const slots = [
    { hour: 9, minute: 30, idx: 0 },
    { hour: 15, minute: 0, idx: 1 },
    { hour: 20, minute: 30, idx: 2 },
    { hour: 23, minute: 15, idx: 3 },
  ];

  const messages = NUDGE_BANK[config.tone] ?? NUDGE_BANK.playful;

  for (const slot of slots) {
    const msg = messages[slot.idx % messages.length];
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: msg.title,
          body: msg.body,
          sound: true,
          data: { kairoKind: 'witty_nudge', tone: config.tone },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: slot.hour,
          minute: slot.minute,
        },
      });
    } catch {
      // Ignore individual schedule failures
    }
  }

  return true;
}

export async function sendTestWittyNudge(tone: NudgeTone): Promise<WittyMessage> {
  const msg = pickRandomNudge(tone);
  const Notifications = getNotificationsModule();
  if (!Notifications) return msg;

  const granted = await ensureNotificationPermission();
  if (!granted) return msg;

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: msg.title,
        body: msg.body,
        sound: true,
        data: { kairoKind: 'witty_test', tone },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
      },
    });
  } catch {
    // Return preview message cleanly
  }
  return msg;
}
