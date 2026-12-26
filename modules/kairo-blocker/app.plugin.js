const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withEntitlementsPlist,
  withGradleProperties,
} = require('expo/config-plugins');

const APP_GROUP_ID = 'group.app.kairo.focus';

const ACCESSIBILITY_XML = `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged|typeViewSelected|typeViewScrolled"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds"
    android:packageNames="com.google.android.youtube,com.instagram.android,com.reddit.frontpage,com.twitter.android,com.x.android,com.snapchat.android,com.zhiliaoapp.musically,com.ss.android.ugc.trill,com.zhiliaoapp.musically.go"
    android:canRetrieveWindowContent="true"
    android:notificationTimeout="120"
    android:description="@string/kairo_accessibility_description" />
`;

const DEVICE_ADMIN_XML = `<?xml version="1.0" encoding="utf-8"?>
<device-admin xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-policies>
        <force-lock />
    </uses-policies>
</device-admin>
`;

function withKairoAndroidXml(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const resDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res'
      );
      const xmlDir = path.join(resDir, 'xml');
      const valuesDir = path.join(resDir, 'values');
      const rawDir = path.join(resDir, 'raw');
      const drawableDir = path.join(resDir, 'drawable');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.mkdirSync(valuesDir, { recursive: true });
      fs.mkdirSync(rawDir, { recursive: true });
      fs.mkdirSync(drawableDir, { recursive: true });

      // Bundle Kairo's real K-hourglass logo for the native Android block overlay
      const iconSrcPath = path.join(modConfig.modRequest.projectRoot, 'assets', 'images', 'icon.png');
      if (fs.existsSync(iconSrcPath)) {
        fs.copyFileSync(iconSrcPath, path.join(drawableDir, 'kairo_overlay_logo.png'));
      }

      // Bundle ONLY the 6 Blocked App Alert files into Android res/raw/ for KairoOverlayService
      // (Focus Soundscapes are loaded by expo-audio and should not be duplicated in res/raw/)
      const nativeAlertFiles = new Set([
        'meme_stop_help.mp3',
        'meme_caught_4k.mp3',
        'meme_emotional_damage.mp3',
        'meme_bonk_jail.mp3',
        'meme_mission_failed.mp3',
        'roast.mp3',
      ]);
      const soundsSrcDir = path.join(modConfig.modRequest.projectRoot, 'assets', 'sounds');
      if (fs.existsSync(soundsSrcDir)) {
        for (const filename of fs.readdirSync(soundsSrcDir)) {
          if (!nativeAlertFiles.has(filename)) continue;
          const safeRawName = `kairo_sound_${filename.toLowerCase().replace(/[^a-z0-9_.]/g, '_')}`;
          fs.copyFileSync(path.join(soundsSrcDir, filename), path.join(rawDir, safeRawName));
        }
      }

      // Preserve dynamically-looked-up raw audio & overlay logo when R8 resource shrinking runs
      fs.writeFileSync(
        path.join(rawDir, 'keep.xml'),
        `<?xml version="1.0" encoding="utf-8"?>\n<resources xmlns:tools="http://schemas.android.com/tools"\n    tools:keep="@raw/kairo_sound_*,@drawable/kairo_overlay_logo" />\n`
      );

      fs.writeFileSync(
        path.join(xmlDir, 'kairo_accessibility_service_config.xml'),
        ACCESSIBILITY_XML
      );
      fs.writeFileSync(
        path.join(xmlDir, 'kairo_device_admin_policies.xml'),
        DEVICE_ADMIN_XML
      );

      const stringsPath = path.join(valuesDir, 'kairo_strings.xml');
      fs.writeFileSync(
        stringsPath,
        `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="kairo_accessibility_description">Kairo shields you from blocked apps, YouTube Shorts, Instagram Reels, and strict-mode tampering. All detection stays 100% on-device.</string>\n</resources>\n`
      );
      return modConfig;
    },
  ]);
}

function withKairoAndroidManifest(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    app.service = app.service ?? [];
    app.receiver = app.receiver ?? [];
    app.activity = app.activity ?? [];

    const hasFocusBrowser = app.activity.some(
      (a) => a.$?.['android:name'] === 'app.kairo.blocker.KairoFocusBrowserActivity'
    );
    if (!hasFocusBrowser) {
      app.activity.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoFocusBrowserActivity',
          'android:exported': 'false',
          'android:hardwareAccelerated': 'true',
          'android:configChanges': 'orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout',
          'android:theme': '@android:style/Theme.DeviceDefault.NoActionBar',
        },
      });
    }

    const hasAccessibility = app.service.some(
      (s) => s.$?.['android:name'] === 'app.kairo.blocker.KairoAccessibilityService'
    );
    if (!hasAccessibility) {
      app.service.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoAccessibilityService',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE',
          'android:exported': 'false',
          'android:label': 'Kairo Focus Shield',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.accessibilityservice.AccessibilityService',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.accessibilityservice',
              'android:resource': '@xml/kairo_accessibility_service_config',
            },
          },
        ],
      });
    }

    const hasOverlay = app.service.some(
      (s) => s.$?.['android:name'] === 'app.kairo.blocker.KairoOverlayService'
    );
    if (!hasOverlay) {
      app.service.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoOverlayService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'specialUse',
        },
        property: [
          {
            $: {
              'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
              'android:value': 'Displays user-configured focus shield overlay and alert audio',
            },
          },
        ],
      });
    }

    const hasMonitor = app.service.some(
      (s) => s.$?.['android:name'] === 'app.kairo.blocker.KairoMonitorService'
    );
    if (!hasMonitor) {
      app.service.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoMonitorService',
          'android:exported': 'false',
          'android:foregroundServiceType': 'specialUse',
        },
        property: [
          {
            $: {
              'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
              'android:value': 'Monitors foreground app usage for focus schedules and app limits without Accessibility',
            },
          },
        ],
      });
    }

    const hasAdmin = app.receiver.some(
      (r) => r.$?.['android:name'] === 'app.kairo.blocker.KairoDeviceAdminReceiver'
    );
    if (!hasAdmin) {
      app.receiver.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoDeviceAdminReceiver',
          'android:permission': 'android.permission.BIND_DEVICE_ADMIN',
          'android:exported': 'true',
          'android:label': 'Kairo Strict Mode Guard',
        },
        'meta-data': [
          {
            $: {
              'android:name': 'android.app.device_admin',
              'android:resource': '@xml/kairo_device_admin_policies',
            },
          },
        ],
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.app.action.DEVICE_ADMIN_ENABLED',
                },
              },
            ],
          },
        ],
      });
    }

    const hasBoot = app.receiver.some(
      (r) => r.$?.['android:name'] === 'app.kairo.blocker.KairoBootReceiver'
    );
    if (!hasBoot) {
      app.receiver.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoBootReceiver',
          'android:exported': 'true',
          'android:directBootAware': 'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.LOCKED_BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
            ],
          },
        ],
      });
    }

    const hasNotifReceiver = app.receiver.some(
      (r) => r.$?.['android:name'] === 'app.kairo.blocker.KairoNotificationReceiver'
    );
    if (!hasNotifReceiver) {
      app.receiver.push({
        $: {
          'android:name': 'app.kairo.blocker.KairoNotificationReceiver',
          'android:exported': 'false',
        },
      });
    }

    return modConfig;
  });
}

function withKairoIosEntitlements(config) {
  return withEntitlementsPlist(config, (modConfig) => {
    const groups = modConfig.modResults['com.apple.security.application-groups'] ?? [];
    if (!groups.includes(APP_GROUP_ID)) {
      groups.push(APP_GROUP_ID);
    }
    modConfig.modResults['com.apple.security.application-groups'] = groups;

    if (process.env.KAIRO_ENABLE_FAMILY_CONTROLS === '1') {
      modConfig.modResults['com.apple.developer.family-controls'] = true;
    }
    return modConfig;
  });
}

function withKairoAndroidSizeOptimizations(config) {
  return withGradleProperties(config, (modConfig) => {
    const props = [
      { key: 'android.enableMinifyInReleaseBuilds', value: 'true' },
      { key: 'android.enableShrinkResourcesInReleaseBuilds', value: 'true' },
      { key: 'expo.useLegacyPackaging', value: 'true' },
    ];
    for (const { key, value } of props) {
      const existing = modConfig.modResults.find((p) => p.type === 'property' && p.key === key);
      if (existing) {
        existing.value = value;
      } else {
        modConfig.modResults.push({ type: 'property', key, value });
      }
    }
    return modConfig;
  });
}

module.exports = function withKairoBlocker(config) {
  config = withKairoAndroidXml(config);
  config = withKairoAndroidManifest(config);
  config = withKairoAndroidSizeOptimizations(config);
  config = withKairoIosEntitlements(config);
  return config;
};
