import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
} from 'react-native-webview';
import {
  ArrowLeft,
  Globe,
  Maximize2,
  Minimize2,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { Chip } from '@/components/ui';
import { hapticSelection } from '@/services/haptics';
import {
  FOCUS_BROWSER_SITES,
  buildWebShieldInjectedScript,
  evaluateWebShieldUrl,
  type FocusBrowserSiteId,
} from '@/services/webShieldEngine';
import { useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import { RADIUS, SPACE } from '@/theme/themes';

function FocusBrowserContent({
  initialSite,
  isFullscreen,
  onToggleFullscreen,
  onClose,
}: {
  initialSite: FocusBrowserSiteId;
  isFullscreen: boolean;
  onToggleFullscreen: (next: boolean) => void;
  onClose: () => void;
}) {
  const theme = useKairoTheme();
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);
  const incrementShortsBlocked = useKairoStore((s) => s.incrementShortsBlocked);

  const webViewRef = useRef<WebView<object> | null>(null);
  const [activeSite, setActiveSite] = useState<FocusBrowserSiteId>(initialSite);
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState(0);

  const currentSiteObj =
    FOCUS_BROWSER_SITES.find((s) => s.id === activeSite) ?? FOCUS_BROWSER_SITES[0];

  const [currentUri, setCurrentUri] = useState(() =>
    currentSiteObj.getStartUrl(shortForm, youtubeStudyMode)
  );

  const injectedScript = useMemo(
    () => buildWebShieldInjectedScript(shortForm, youtubeStudyMode),
    [shortForm, youtubeStudyMode]
  );

  // Live-update injected script if user toggles filters while mounted
  useEffect(() => {
    webViewRef.current?.injectJavaScript(injectedScript);
  }, [injectedScript]);

  useEffect(() => {
    if (!blockedNotice) return;
    const t = setTimeout(() => setBlockedNotice(null), 3200);
    return () => clearTimeout(t);
  }, [blockedNotice]);

  const navigateToSafeUrl = (targetUrl: string) => {
    if (targetUrl === currentUri) {
      webViewRef.current?.injectJavaScript(
        `window.location.replace(${JSON.stringify(targetUrl)}); true;`
      );
    } else {
      setCurrentUri(targetUrl);
    }
  };

  const handleSelectSite = (siteId: FocusBrowserSiteId) => {
    hapticSelection();
    setActiveSite(siteId);
    const site = FOCUS_BROWSER_SITES.find((s) => s.id === siteId) ?? FOCUS_BROWSER_SITES[0];
    setCurrentUri(site.getStartUrl(shortForm, youtubeStudyMode));
    setSessionId((n) => n + 1);
    setLoading(true);
    setBlockedNotice(null);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { type?: string; reason?: string };
      if (payload.type === 'kairo_blocked') {
        incrementShortsBlocked(1);
        setBlockedNotice(`Shielded: ${payload.reason ?? 'Distraction'}`);
      }
    } catch {
      // Ignore unrelated page messages
    }
  };

  const activeFiltersLabel = useMemo(() => {
    const parts: string[] = [];
    if (shortForm.youtubeShorts || youtubeStudyMode.enabled) parts.push('Shorts off');
    if (shortForm.instagramReels) parts.push('Reels off');
    if (youtubeStudyMode.enabled) parts.push('Study mode');
    return parts.length > 0 ? parts.join(' · ') : 'Shield ready';
  }, [shortForm, youtubeStudyMode]);

  return (
    <SafeAreaView
      edges={isFullscreen ? [] : ['top', 'bottom']}
      style={[styles.root, { backgroundColor: theme.colors.bg }]}>
      {!isFullscreen ? (
        <>
          <View style={[styles.topBar, { borderBottomColor: theme.colors.border }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              disabled={!canGoBack}
              onPress={() => webViewRef.current?.goBack()}
              style={[
                styles.iconBtn,
                {
                  opacity: canGoBack ? 1 : 0.35,
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <ArrowLeft size={18} color={theme.colors.text} />
            </Pressable>

            <View style={styles.titleWrap}>
              <View style={styles.titleRow}>
                <Globe size={15} color={theme.colors.accent} />
                <Text style={[styles.title, { color: theme.colors.text }]} numberOfLines={1}>
                  Focus browser
                </Text>
              </View>
              <Text style={[styles.subtitle, { color: theme.colors.accent }]} numberOfLines={1}>
                {activeFiltersLabel}
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reload page"
              onPress={() => {
                hapticSelection();
                webViewRef.current?.reload();
              }}
              style={[
                styles.iconBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}>
              <RotateCw size={17} color={theme.colors.text} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enter full screen"
              onPress={() => {
                hapticSelection();
                onToggleFullscreen(true);
              }}
              style={[
                styles.iconBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}>
              <Maximize2 size={17} color={theme.colors.text} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Focus browser"
              onPress={onClose}
              style={[
                styles.iconBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}>
              <X size={18} color={theme.colors.text} />
            </Pressable>
          </View>

          <View style={[styles.siteBar, { borderBottomColor: theme.colors.border }]}>
            {FOCUS_BROWSER_SITES.map((site) => (
              <Chip
                key={site.id}
                label={site.label}
                selected={activeSite === site.id}
                onPress={() => handleSelectSite(site.id)}
              />
            ))}
          </View>
        </>
      ) : null}

      {blockedNotice ? (
        <View
          style={[
            styles.noticeBar,
            { backgroundColor: theme.colors.accentSoft, borderBottomColor: theme.colors.accent },
          ]}>
          <ShieldCheck size={15} color={theme.colors.accent} />
          <Text style={[styles.noticeText, { color: theme.colors.accent }]}>{blockedNotice}</Text>
        </View>
      ) : null}

      <View style={styles.webWrap}>
        <WebView<object>
          key={`${activeSite}-${sessionId}`}
          ref={webViewRef}
          source={{ uri: currentUri }}
          injectedJavaScriptBeforeContentLoaded={injectedScript}
          injectedJavaScript={injectedScript}
          onMessage={handleMessage}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => {
            setLoading(false);
            webViewRef.current?.injectJavaScript(injectedScript);
          }}
          onNavigationStateChange={(navState: WebViewNavigation) => {
            setCanGoBack(navState.canGoBack);
            const check = evaluateWebShieldUrl(navState.url, shortForm, youtubeStudyMode);
            if (check.blocked && check.redirectUrl) {
              incrementShortsBlocked(1);
              setBlockedNotice(`Shielded: ${check.reason ?? 'Distraction'}`);
              navigateToSafeUrl(check.redirectUrl);
            }
          }}
          onShouldStartLoadWithRequest={(req: { url: string; isTopFrame?: boolean }) => {
            if (req.isTopFrame === false) return true;
            const check = evaluateWebShieldUrl(req.url, shortForm, youtubeStudyMode);
            if (check.blocked) {
              incrementShortsBlocked(1);
              setBlockedNotice(`Shielded: ${check.reason ?? 'Distraction'}`);
              if (check.redirectUrl) {
                navigateToSafeUrl(check.redirectUrl);
              }
              return false;
            }
            return true;
          }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          style={{ flex: 1, backgroundColor: theme.colors.bg }}
        />

        {loading ? (
          <View style={styles.loaderBadge}>
            <ActivityIndicator size="small" color={theme.colors.accent} />
          </View>
        ) : null}

        {isFullscreen ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit full screen"
            onPress={() => {
              hapticSelection();
              onToggleFullscreen(false);
            }}
            style={[
              styles.exitFsPill,
              {
                backgroundColor: 'rgba(11, 16, 26, 0.86)',
                borderColor: theme.colors.border,
              },
            ]}>
            <Minimize2 size={15} color="#EEF2F7" />
            <Text style={styles.exitFsText}>Exit</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export function FocusBrowserModal({
  visible,
  initialSite = 'youtube',
  onClose,
}: {
  visible: boolean;
  initialSite?: FocusBrowserSiteId;
  onClose: () => void;
}) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleClose = () => {
    setIsFullscreen(false);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent={isFullscreen}
      onRequestClose={() => {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          handleClose();
        }
      }}>
      <StatusBar hidden={visible && isFullscreen} />
      {visible ? (
        <FocusBrowserContent
          initialSite={initialSite}
          isFullscreen={isFullscreen}
          onToggleFullscreen={setIsFullscreen}
          onClose={handleClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: SPACE.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  siteBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
  },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
  },
  noticeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  webWrap: {
    flex: 1,
    position: 'relative',
  },
  loaderBadge: {
    position: 'absolute',
    top: SPACE.md,
    right: SPACE.md,
  },
  exitFsPill: {
    position: 'absolute',
    top: 14,
    right: 14,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  exitFsText: {
    color: '#EEF2F7',
    fontSize: 13,
    fontWeight: '700',
  },
});
