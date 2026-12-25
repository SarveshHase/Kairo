import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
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
  Search,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { Chip, PrimaryButton } from '@/components/ui';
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

export default function FocusBrowserScreen() {
  const theme = useKairoTheme();
  const shortForm = useKairoStore((s) => s.shortForm);
  const youtubeStudyMode = useKairoStore((s) => s.youtubeStudyMode);
  const incrementShortsBlocked = useKairoStore((s) => s.incrementShortsBlocked);

  const webViewRef = useRef<WebView<object> | null>(null);
  const [activeSite, setActiveSite] = useState<FocusBrowserSiteId>('youtube');
  const [loading, setLoading] = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sessionId, setSessionId] = useState(0);

  const activeSiteObj =
    FOCUS_BROWSER_SITES.find((s) => s.id === activeSite) ?? FOCUS_BROWSER_SITES[0];

  const [currentUri, setCurrentUri] = useState(() =>
    activeSiteObj.getStartUrl(shortForm, youtubeStudyMode)
  );

  const injectedScript = useMemo(
    () => buildWebShieldInjectedScript(shortForm, youtubeStudyMode),
    [shortForm, youtubeStudyMode]
  );

  useEffect(() => {
    webViewRef.current?.injectJavaScript(injectedScript);
  }, [injectedScript]);

  useEffect(() => {
    if (!blockedNotice) return;
    const t = setTimeout(() => setBlockedNotice(null), 3200);
    return () => clearTimeout(t);
  }, [blockedNotice]);

  // Safety timeout so SPA pages never leave the spinner stuck indefinitely
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), 6000);
    return () => clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isFullscreen) {
        setIsFullscreen(false);
        return true;
      }
      if (canGoBack) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [isFullscreen, canGoBack]);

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
    setSearchQuery('');
    setSessionId((n) => n + 1);
    setLoading(true);
    setLoadError(null);
    setBlockedNotice(null);
  };

  const handleSearchSubmit = () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    hapticSelection();
    const targetUrl = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : activeSiteObj.buildSearchUrl(trimmed);
    setLoadError(null);
    setLoading(true);
    setCurrentUri(targetUrl);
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
      <StatusBar hidden={isFullscreen} />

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
                setLoadError(null);
                setLoading(true);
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
                setIsFullscreen(true);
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
              onPress={() => {
                hapticSelection();
                router.back();
              }}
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

          {/* Built-in Search / URL bar */}
          <View style={[styles.searchRow, { borderBottomColor: theme.colors.border }]}>
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}>
              <Search size={15} color={theme.colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={activeSiteObj.searchPlaceholder}
                placeholderTextColor={theme.colors.textMuted}
                returnKeyType="search"
                onSubmitEditing={handleSearchSubmit}
                autoCapitalize="none"
                style={[styles.searchInput, { color: theme.colors.text }]}
              />
              {searchQuery.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Go"
                  onPress={handleSearchSubmit}
                  style={[styles.goBtn, { backgroundColor: theme.colors.accent }]}>
                  <Text style={[styles.goBtnText, { color: theme.colors.accentText }]}>Go</Text>
                </Pressable>
              ) : null}
            </View>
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
        {loadError ? (
          <View style={[styles.errorState, { backgroundColor: theme.colors.bg }]}>
            <Text style={[styles.errorTitle, { color: theme.colors.text }]}>
              Could not load page
            </Text>
            <Text style={[styles.errorSub, { color: theme.colors.textSecondary }]}>
              {loadError}
            </Text>
            <PrimaryButton
              label="Try again"
              onPress={() => {
                setLoadError(null);
                setLoading(true);
                setSessionId((n) => n + 1);
              }}
            />
          </View>
        ) : (
          <WebView<object>
            key={`${activeSite}-${sessionId}`}
            ref={webViewRef}
            source={{ uri: currentUri }}
            injectedJavaScriptBeforeContentLoaded={injectedScript}
            injectedJavaScript={injectedScript}
            onMessage={handleMessage}
            onLoadStart={() => setLoading(true)}
            onLoadProgress={(ev: { nativeEvent?: { progress?: number } }) => {
              if ((ev.nativeEvent?.progress ?? 0) >= 0.85) {
                setLoading(false);
              }
            }}
            onLoadEnd={() => {
              setLoading(false);
              webViewRef.current?.injectJavaScript(injectedScript);
            }}
            onError={(syntheticEvent: { nativeEvent?: { description?: string } }) => {
              setLoading(false);
              setLoadError(
                syntheticEvent.nativeEvent?.description || 'Check your internet connection.'
              );
            }}
            onNavigationStateChange={(navState: WebViewNavigation) => {
              setCanGoBack(navState.canGoBack);
              if (!navState.loading) {
                setLoading(false);
              }
              const check = evaluateWebShieldUrl(navState.url, shortForm, youtubeStudyMode);
              if (check.blocked && check.redirectUrl) {
                incrementShortsBlocked(1);
                setBlockedNotice(`Shielded: ${check.reason ?? 'Distraction'}`);
                navigateToSafeUrl(check.redirectUrl);
              }
            }}
            {...(Platform.OS === 'ios'
              ? {
                  onShouldStartLoadWithRequest: (req: { url: string; isTopFrame?: boolean }) => {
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
                  },
                }
              : {})}
            setSupportMultipleWindows={false}
            mixedContentMode="compatibility"
            allowsFullscreenVideo
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            style={styles.webView}
          />
        )}

        {loading && !loadError ? (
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
              setIsFullscreen(false);
            }}
            style={[
              styles.exitFsPill,
              {
                backgroundColor: 'rgba(18, 18, 15, 0.88)',
                borderColor: theme.colors.border,
              },
            ]}>
            <Minimize2 size={15} color="#F5F3EE" />
            <Text style={styles.exitFsText}>Exit</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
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
  searchRow: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderBottomWidth: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    paddingVertical: 8,
  },
  goBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  goBtnText: {
    fontSize: 13,
    fontWeight: '700',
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
  webView: {
    flex: 1,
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
    color: '#F5F3EE',
    fontSize: 13,
    fontWeight: '700',
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xl,
    gap: SPACE.md,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  errorSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
