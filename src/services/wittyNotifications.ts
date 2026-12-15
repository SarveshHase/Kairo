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
      title: '☀️ Fresh morning, fresh focus!',
      body: '⏳ Start with one calm 25-min Kairos block before opening social feeds ✨',
    },
    {
      title: '🌿 Protect your afternoon energy',
      body: '🧘 Feeling pulled toward scrolling? Take a 10s breath & lock in with Kai 💜',
    },
    {
      title: '🔥 Keep your focus streak glowing!',
      body: '🎯 Just 15 quiet minutes today keeps your winning streak alive ✨',
    },
    {
      title: '🌙 Gentle wind-down check-in',
      body: '😴 Put the phone down early tonight — tomorrow you will thank yourself 💫',
    },
  ],
  playful: [
    {
      title: '🛵 Even Zomato can’t deliver lost time! 😂',
      body: '📱❌ Skip the 45-min Reels order — cook up a hot 25-min Focus Session instead 🔥',
    },
    {
      title: '👀 Kai is staring at your streak right now…',
      body: '🏃‍♂️💨 Your focus streak is sweating! 15 mins of deep work to keep it safe 🛡️✨',
    },
    {
      title: '📰 Breaking: Reels will still exist later 😅',
      body: '🚀 Your dreams won’t wait forever though! Tap Kairo & start a Pomodoro ⏳🔥',
    },
    {
      title: '🚨 2 AM doomscroll alert incoming! 🦉',
      body: '🛌 Turn on Sleep Mode before "just one more video" turns into sunrise 🌅💀',
    },
    {
      title: '🎬 Plot twist: You actually locked in! 🤩',
      body: '⚡ Open Kairo, hit Begin Session, and be the main character today 🏆🔥',
    },
    {
      title: '🧠 Brain status: 12% battery, 88% memes 🔋',
      body: '✨ Recharge with a 25-minute distraction-free study sprint in Kairo! 🎯',
    },
  ],
  roast: [
    {
      title: '🦉 Duolingo owl called. He’s disappointed 😤',
      body: '📉 Zero focus minutes today?! Open Kairo before your streak packs its bags 🧳💀',
    },
    {
      title: '💀 Put the Reels down, chief! 🚫📱',
      body: '🤡 You watched 47 strangers dance instead of studying. Time for Strict Lock 🔒🔥',
    },
    {
      title: '📞 Your future self is calling… 🏃‍♂️',
      body: '💸 Instagram isn’t paying your bills! Start a 25m Strict Mode timer NOW ⚡🎯',
    },
    {
      title: '🤡 Still scrolling at this hour?! Bold move 💀',
      body: '🧠 Your brain begged Kairo to lock your apps. Go to sleep! 🌙🛌',
    },
    {
      title: '📸 Caught in 4K avoiding deep work! 😂',
      body: '😤 No excuses — one focused Pomodoro right now. Kai dares you 🔥⏳',
    },
    {
      title: '🚨 Attention thief detected on your phone! 🚔',
      body: '🛡️ Shorts & Reels are robbing your day. Tap Kairo and take your time back! 💪🔥',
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

  try {
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of existing) {
      if (
        req.content.data &&
        (req.content.data as Record<string, unknown>).kairoKind === 'witty_nudge'
      ) {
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
      // Ignore individual schedule errors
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
