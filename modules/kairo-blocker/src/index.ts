import { Platform } from 'react-native';
import type { NativeBlockerPayload, NativePermissionsStatus } from '@/types/kairo';

export interface InstalledAppInfo {
  packageName: string;
  displayName: string;
  category: 'social' | 'video' | 'games' | 'messaging' | 'shopping' | 'other';
  isSystemApp?: boolean;
}

export interface NativeDailyUsage {
  totalScreenMinutes: number;
  pickups: number;
  shortsBlocked: number;
  perAppMinutes: Record<string, number>;
}

interface KairoNativeModuleSpec {
  getPermissionsStatus(): Promise<NativePermissionsStatus>;
  requestUsageStatsPermission(): Promise<boolean>;
  openAccessibilitySettings(): Promise<boolean>;
  requestOverlayPermission(): Promise<boolean>;
  requestDeviceAdminPermission(): Promise<boolean>;
  requestIOSFamilyControlsAuth(): Promise<boolean>;
  presentIOSAppPicker(): Promise<string[]>;
  getInstalledApps(): Promise<InstalledAppInfo[]>;
  getDailyUsageStats(dateIso: string): Promise<NativeDailyUsage>;
  syncBlockingRules(payloadJson: string): Promise<boolean>;
  startStrictSession(durationSeconds: number, preventUninstall: boolean): Promise<boolean>;
  stopStrictSession(): Promise<boolean>;
  isStrictSessionLocked(): Promise<boolean>;
  playSoundPreview?: (soundId: string, loop: boolean) => Promise<boolean>;
  playCustomSoundPreview?: (uri: string, loop: boolean) => Promise<boolean>;
  stopSoundPreview?: () => Promise<boolean>;
  openFocusBrowser?: (
    initialSite: string,
    injectedScript: string,
    youtubeUrl: string,
    instagramUrl: string,
    redditUrl: string,
    xUrl: string
  ) => Promise<boolean>;
  requestNotificationPermission?: () => Promise<boolean>;
  scheduleLocalNotification?: (
    id: string,
    title: string,
    body: string,
    triggerAtMs: number
  ) => Promise<boolean>;
  scheduleDailyNotification?: (
    id: string,
    title: string,
    body: string,
    hour: number,
    minute: number
  ) => Promise<boolean>;
  cancelLocalNotification?: (id: string) => Promise<boolean>;
}

function loadNativeModule(): KairoNativeModuleSpec | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require('expo-modules-core');
    return requireOptionalNativeModule('KairoBlocker') as KairoNativeModuleSpec | null;
  } catch {
    return null;
  }
}

const nativeMod = loadNativeModule();

export const isNativeBlockerLinked = nativeMod !== null;

export const KairoBlocker = {
  isNativeLinked(): boolean {
    return nativeMod !== null;
  },

  async getPermissionsStatus(): Promise<NativePermissionsStatus> {
    if (nativeMod) {
      return nativeMod.getPermissionsStatus();
    }
    return {
      platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
      accessibilityService: false,
      usageStats: false,
      overlayPermission: false,
      deviceAdmin: false,
      iosFamilyControls: false,
    };
  },

  async requestUsageStatsPermission(): Promise<boolean> {
    if (nativeMod) return nativeMod.requestUsageStatsPermission();
    return false;
  },

  async openAccessibilitySettings(): Promise<boolean> {
    if (nativeMod) return nativeMod.openAccessibilitySettings();
    return false;
  },

  async requestOverlayPermission(): Promise<boolean> {
    if (nativeMod) return nativeMod.requestOverlayPermission();
    return false;
  },

  async requestDeviceAdminPermission(): Promise<boolean> {
    if (nativeMod) return nativeMod.requestDeviceAdminPermission();
    return false;
  },

  async requestIOSFamilyControlsAuth(): Promise<boolean> {
    if (nativeMod) return nativeMod.requestIOSFamilyControlsAuth();
    return false;
  },

  async presentIOSAppPicker(): Promise<string[]> {
    if (nativeMod) return nativeMod.presentIOSAppPicker();
    return [];
  },

  async getInstalledApps(): Promise<InstalledAppInfo[]> {
    if (nativeMod) return nativeMod.getInstalledApps();
    return [];
  },

  async getDailyUsageStats(dateIso: string): Promise<NativeDailyUsage | null> {
    if (nativeMod) return nativeMod.getDailyUsageStats(dateIso);
    return null;
  },

  async syncBlockingRules(payload: NativeBlockerPayload): Promise<boolean> {
    if (nativeMod) {
      return nativeMod.syncBlockingRules(JSON.stringify(payload));
    }
    return false;
  },

  async startStrictSession(durationSeconds: number, preventUninstall: boolean): Promise<boolean> {
    if (nativeMod) {
      return nativeMod.startStrictSession(durationSeconds, preventUninstall);
    }
    return false;
  },

  async stopStrictSession(): Promise<boolean> {
    if (nativeMod) return nativeMod.stopStrictSession();
    return false;
  },

  async isStrictSessionLocked(): Promise<boolean> {
    if (nativeMod) return nativeMod.isStrictSessionLocked();
    return false;
  },

  async playSoundPreview(soundId: string, loop: boolean = true): Promise<boolean> {
    if (nativeMod && typeof nativeMod.playSoundPreview === 'function') {
      try {
        return await nativeMod.playSoundPreview(soundId, loop);
      } catch {
        return false;
      }
    }
    return false;
  },

  async playCustomSoundPreview(uri: string, loop: boolean = true): Promise<boolean> {
    if (nativeMod && typeof nativeMod.playCustomSoundPreview === 'function') {
      try {
        return await nativeMod.playCustomSoundPreview(uri, loop);
      } catch {
        return false;
      }
    }
    return false;
  },

  async stopSoundPreview(): Promise<boolean> {
    if (nativeMod && typeof nativeMod.stopSoundPreview === 'function') {
      try {
        return await nativeMod.stopSoundPreview();
      } catch {
        return false;
      }
    }
    return false;
  },

  async openFocusBrowser(params: {
    initialSite?: string;
    injectedScript: string;
    youtubeUrl: string;
    instagramUrl: string;
    redditUrl: string;
    xUrl: string;
  }): Promise<boolean> {
    if (nativeMod && typeof nativeMod.openFocusBrowser === 'function') {
      try {
        return await nativeMod.openFocusBrowser(
          params.initialSite ?? 'youtube',
          params.injectedScript,
          params.youtubeUrl,
          params.instagramUrl,
          params.redditUrl,
          params.xUrl
        );
      } catch {
        return false;
      }
    }
    return false;
  },

  async requestNotificationPermission(): Promise<boolean> {
    if (nativeMod && typeof nativeMod.requestNotificationPermission === 'function') {
      try {
        return await nativeMod.requestNotificationPermission();
      } catch {
        return false;
      }
    }
    return false;
  },

  async scheduleLocalNotification(
    id: string,
    title: string,
    body: string,
    triggerAtMs: number
  ): Promise<boolean> {
    if (nativeMod && typeof nativeMod.scheduleLocalNotification === 'function') {
      try {
        return await nativeMod.scheduleLocalNotification(id, title, body, triggerAtMs);
      } catch {
        return false;
      }
    }
    return false;
  },

  async scheduleDailyNotification(
    id: string,
    title: string,
    body: string,
    hour: number,
    minute: number
  ): Promise<boolean> {
    if (nativeMod && typeof nativeMod.scheduleDailyNotification === 'function') {
      try {
        return await nativeMod.scheduleDailyNotification(id, title, body, hour, minute);
      } catch {
        return false;
      }
    }
    return false;
  },

  async cancelLocalNotification(id: string): Promise<boolean> {
    if (nativeMod && typeof nativeMod.cancelLocalNotification === 'function') {
      try {
        return await nativeMod.cancelLocalNotification(id);
      } catch {
        return false;
      }
    }
    return false;
  },
};
