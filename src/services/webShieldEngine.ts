import type { ShortFormRules, YoutubeStudyMode } from '@/types/kairo';

export type FocusBrowserSiteId = 'youtube' | 'instagram' | 'reddit' | 'x';

export interface FocusBrowserSite {
  id: FocusBrowserSiteId;
  label: string;
  hostHint: string;
  getStartUrl: (shortForm: ShortFormRules, studyMode: YoutubeStudyMode) => string;
}

export const FOCUS_BROWSER_SITES: FocusBrowserSite[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    hostHint: 'm.youtube.com',
    getStartUrl: (_shortForm, studyMode) =>
      studyMode.enabled && studyMode.blockHomeFeed
        ? 'https://m.youtube.com/results?search_query='
        : 'https://m.youtube.com',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    hostHint: 'instagram.com',
    // Always open Instagram home/login cleanly so logged-out & logged-in sessions both work reliably;
    // Reels & Explore links/routes are hidden and redirected back here.
    getStartUrl: () => 'https://www.instagram.com/',
  },
  {
    id: 'reddit',
    label: 'Reddit',
    hostHint: 'reddit.com',
    getStartUrl: (shortForm) =>
      shortForm.redditFeed ? 'https://www.reddit.com/search/' : 'https://www.reddit.com/',
  },
  {
    id: 'x',
    label: 'X',
    hostHint: 'x.com',
    getStartUrl: (shortForm) =>
      shortForm.xFeed ? 'https://x.com/explore' : 'https://x.com/home',
  },
];

export interface UrlCheckResult {
  blocked: boolean;
  reason?: string;
  redirectUrl?: string;
}

/**
 * Pure URL-level guard used by both WebView navigation checks and unit tests.
 */
export function evaluateWebShieldUrl(
  rawUrl: string,
  shortForm: ShortFormRules,
  studyMode: YoutubeStudyMode
): UrlCheckResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { blocked: false };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host.includes('youtube.com') || host === 'youtu.be') {
    if ((shortForm.youtubeShorts || studyMode.enabled) && path.startsWith('/shorts')) {
      return {
        blocked: true,
        reason: 'YouTube Shorts',
        redirectUrl: 'https://m.youtube.com/results?search_query=',
      };
    }
    if (studyMode.enabled && studyMode.blockHomeFeed && (path === '/' || path === '')) {
      return {
        blocked: true,
        reason: 'YouTube Home Feed (Study Mode)',
        redirectUrl: 'https://m.youtube.com/results?search_query=',
      };
    }
  }

  if (host.includes('instagram.com')) {
    if (
      shortForm.instagramReels &&
      (path.startsWith('/reels') || path.startsWith('/reel/') || path.startsWith('/explore'))
    ) {
      return {
        blocked: true,
        reason: 'Instagram Reels',
        redirectUrl: 'https://www.instagram.com/',
      };
    }
  }

  if (host.includes('tiktok.com') && shortForm.tiktok) {
    return {
      blocked: true,
      reason: 'TikTok',
    };
  }

  if (host.includes('reddit.com') && shortForm.redditFeed) {
    if (path === '/' || path === '' || path.startsWith('/r/popular') || path.startsWith('/r/all')) {
      return {
        blocked: true,
        reason: 'Reddit Feed',
        redirectUrl: 'https://www.reddit.com/search/',
      };
    }
  }

  if ((host.includes('x.com') || host.includes('twitter.com')) && shortForm.xFeed) {
    if (path === '/' || path === '' || path === '/home') {
      return {
        blocked: true,
        reason: 'X Home Feed',
        redirectUrl: 'https://x.com/explore',
      };
    }
  }

  return { blocked: false };
}

/**
 * Generates targeted CSS rules hiding short-form shelves, Reels/Shorts tabs,
 * miniplayer (when Study Mode blocks a channel), comments, recommendations,
 * and distraction feeds across mobile & desktop web.
 */
export function buildWebShieldCss(
  shortForm: ShortFormRules,
  studyMode: YoutubeStudyMode
): string {
  const rules: string[] = [];

  if (shortForm.youtubeShorts || studyMode.enabled) {
    rules.push(`
      ytm-reel-shelf-renderer,
      ytd-reel-shelf-renderer,
      ytm-shorts-lockup-view-model,
      ytm-rich-section-renderer:has(a[href^="/shorts"]),
      ytd-rich-section-renderer:has(a[href^="/shorts"]),
      ytm-pivot-bar-item-renderer:has(.pivot-shorts),
      ytm-pivot-bar-item-renderer[tab-identifier="FEshorts"],
      ytd-guide-entry-renderer:has(a[title="Shorts"]),
      ytd-mini-guide-entry-renderer:has(a[title="Shorts"]),
      a[href^="/shorts"] {
        display: none !important;
      }
    `);
  }

  if (studyMode.enabled) {
    rules.push(`
      ytm-miniplayer,
      ytd-miniplayer,
      .miniplayer,
      .watch-while-miniplayer {
        display: none !important;
      }
    `);
  }

  if (studyMode.enabled && studyMode.blockComments) {
    rules.push(`
      ytm-comment-section-renderer,
      ytm-comments-entry-point-header-renderer,
      ytd-comments,
      #comments {
        display: none !important;
      }
    `);
  }

  if (studyMode.enabled && studyMode.blockRecommendations) {
    rules.push(`
      ytm-item-section-renderer[section-identifier="related-items"],
      ytd-watch-next-secondary-results-renderer,
      #related,
      .ytp-endscreen-content,
      .ytp-ce-element {
        display: none !important;
      }
    `);
  }

  if (shortForm.instagramReels) {
    rules.push(`
      a[href="/reels/"],
      a[href^="/reels/"],
      a[href^="/reel/"],
      a[href="/explore/"],
      a[href^="/explore/"] {
        display: none !important;
      }
    `);
  }

  return rules.join('\n').trim();
}

/**
 * Generates an injected JavaScript payload for React Native WebView that continuously
 * enforces Kairo's short-form shields and YouTube Study Mode channel whitelist on SPA sites.
 */
export function buildWebShieldInjectedScript(
  shortForm: ShortFormRules,
  studyMode: YoutubeStudyMode
): string {
  const css = buildWebShieldCss(shortForm, studyMode);
  const configJson = JSON.stringify({
    shortForm,
    studyMode: {
      ...studyMode,
      whitelistedChannels: studyMode.whitelistedChannels.map((c) => c.trim().toLowerCase()).filter(Boolean),
    },
    css,
  });

  return `(function() {
  if (window.__kairoWebShieldCleanup) {
    try { window.__kairoWebShieldCleanup(); } catch (e) {}
  }

  var CFG = ${configJson};
  var lastNotifyMs = 0;
  var watchStartedMs = 0;
  var lastWatchUrl = '';
  var lastYoutubeAllowed = false;

  function notifyBlocked(reason) {
    var now = Date.now();
    if (now - lastNotifyMs < 4000) return;
    lastNotifyMs = now;
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'kairo_blocked', reason: reason }));
      }
    } catch (e) {}
  }

  function killAllMediaPlayback() {
    var media = document.querySelectorAll('video, audio');
    for (var i = 0; i < media.length; i++) {
      try {
        media[i].muted = true;
        media[i].pause();
      } catch (e) {}
    }
  }

  function applyStyle() {
    var existing = document.getElementById('kairo-web-shield-style');
    if (!existing) {
      existing = document.createElement('style');
      existing.id = 'kairo-web-shield-style';
      (document.head || document.documentElement).appendChild(existing);
    }
    existing.textContent = CFG.css || '';
  }

  function removeStudyOverlay() {
    var el = document.getElementById('kairo-study-overlay');
    if (el) el.remove();
  }

  function showStudyOverlay(title, subtitle, actionLabel, actionUrl) {
    killAllMediaPlayback();

    var el = document.getElementById('kairo-study-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'kairo-study-overlay';
      el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0B101A;color:#EEF2F7;display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;';
      document.documentElement.appendChild(el);
    }

    el.innerHTML =
      '<div style="width:100%;max-width:360px;background:#121926;border:1px solid #243046;border-radius:16px;padding:24px;text-align:center;">' +
        '<div style="display:inline-block;padding:6px 12px;border-radius:8px;background:#0D2523;border:1px solid #1D4F49;color:#18C4A8;font-size:13px;font-weight:700;margin-bottom:14px;">Kairo Study Mode</div>' +
        '<div style="font-size:21px;font-weight:700;margin-bottom:8px;color:#EEF2F7;">' + title + '</div>' +
        '<div style="font-size:14px;line-height:20px;color:#9BA7BC;margin-bottom:20px;">' + subtitle + '</div>' +
        '<button id="kairo-study-action" style="width:100%;min-height:46px;border:none;border-radius:12px;background:#18C4A8;color:#041A16;font-size:15px;font-weight:700;cursor:pointer;">' + actionLabel + '</button>' +
      '</div>';

    var btn = document.getElementById('kairo-study-action');
    if (btn) {
      btn.onclick = function() {
        killAllMediaPlayback();
        removeStudyOverlay();
        window.location.replace(actionUrl);
      };
    }
  }

  function extractYoutubeChannel() {
    var selectors = [
      'ytm-slim-owner-renderer .slim-owner-channel-name',
      'ytm-slim-owner-renderer a[href*="/@"]',
      'ytm-slim-owner-renderer a[href*="/channel/"]',
      '.slim-owner-icon-and-title .yt-core-attributed-string',
      'ytd-video-owner-renderer ytd-channel-name a',
      'ytd-channel-name yt-formatted-string a',
      'link[itemprop="name"]'
    ];
    for (var i = 0; i < selectors.length; i++) {
      var node = document.querySelector(selectors[i]);
      if (!node) continue;
      var txt = (node.getAttribute('content') || node.textContent || '').trim();
      if (txt && txt.length >= 2) return txt;
    }
    return '';
  }

  function enforceRules() {
    applyStyle();
    var host = (window.location.hostname || '').toLowerCase();
    var path = (window.location.pathname || '').toLowerCase();
    var fullUrl = window.location.href || '';

    if (host.indexOf('youtube.com') !== -1) {
      if ((CFG.shortForm.youtubeShorts || CFG.studyMode.enabled) && path.indexOf('/shorts') === 0) {
        killAllMediaPlayback();
        notifyBlocked('YouTube Shorts');
        window.location.replace('https://m.youtube.com/results?search_query=');
        return;
      }

      if (CFG.studyMode.enabled && CFG.studyMode.blockHomeFeed && (path === '/' || path === '')) {
        killAllMediaPlayback();
        window.location.replace('https://m.youtube.com/results?search_query=');
        return;
      }

      if (CFG.studyMode.enabled && path.indexOf('/watch') === 0) {
        if (lastWatchUrl !== fullUrl) {
          lastWatchUrl = fullUrl;
          watchStartedMs = Date.now();
          lastYoutubeAllowed = false;
        }

        var channel = extractYoutubeChannel();
        var wl = CFG.studyMode.whitelistedChannels || [];
        var allowed = false;
        if (channel) {
          var lowerCh = channel.toLowerCase();
          for (var j = 0; j < wl.length; j++) {
            if (lowerCh.indexOf(wl[j]) !== -1 || wl[j].indexOf(lowerCh) !== -1) {
              allowed = true;
              break;
            }
          }
        }

        if (allowed) {
          lastYoutubeAllowed = true;
          removeStudyOverlay();
          return;
        }

        // Fail closed: block immediately once a non-whitelisted channel is identified,
        // or after 1600ms if no whitelisted channel matched.
        if (channel || (Date.now() - watchStartedMs >= 1600)) {
          lastYoutubeAllowed = false;
          notifyBlocked(channel ? 'YouTube Study Mode (' + channel + ')' : 'YouTube Study Mode');
          showStudyOverlay(
            'Channel paused',
            channel
              ? '"' + channel + '" is not in your YouTube Study Mode whitelist.'
              : 'Only whitelisted educational channels are allowed in Study Mode.',
            'Search study videos',
            'https://m.youtube.com/results?search_query='
          );
          return;
        }
        // Keep video paused while verifying channel
        killAllMediaPlayback();
        return;
      }

      // Not on /watch: ensure no lingering non-whitelisted miniplayer keeps playing audio
      if (CFG.studyMode.enabled && !lastYoutubeAllowed) {
        killAllMediaPlayback();
      }
      lastWatchUrl = '';
      watchStartedMs = 0;
      removeStudyOverlay();
      return;
    }

    if (host.indexOf('instagram.com') !== -1 && CFG.shortForm.instagramReels) {
      if (path.indexOf('/reels') === 0 || path.indexOf('/reel/') === 0 || path.indexOf('/explore') === 0) {
        killAllMediaPlayback();
        notifyBlocked('Instagram Reels');
        window.location.replace('https://www.instagram.com/');
        return;
      }
    }

    if (host.indexOf('reddit.com') !== -1 && CFG.shortForm.redditFeed) {
      if (path === '/' || path === '' || path.indexOf('/r/popular') === 0 || path.indexOf('/r/all') === 0) {
        notifyBlocked('Reddit Feed');
        window.location.replace('https://www.reddit.com/search/');
        return;
      }
    }

    if ((host.indexOf('x.com') !== -1 || host.indexOf('twitter.com') !== -1) && CFG.shortForm.xFeed) {
      if (path === '/' || path === '' || path === '/home') {
        notifyBlocked('X Home Feed');
        window.location.replace('https://x.com/explore');
        return;
      }
    }

    if (host.indexOf('tiktok.com') !== -1 && CFG.shortForm.tiktok) {
      notifyBlocked('TikTok');
      showStudyOverlay(
        'TikTok is paused',
        'Short-form blocking is enabled in Kairo.',
        'Open YouTube Search',
        'https://m.youtube.com/results?search_query='
      );
      return;
    }

    removeStudyOverlay();
  }

  enforceRules();
  var interval = setInterval(enforceRules, 550);
  var observer = new MutationObserver(function() {
    applyStyle();
  });
  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  window.__kairoWebShieldCleanup = function() {
    clearInterval(interval);
    observer.disconnect();
    removeStudyOverlay();
  };
})();
true;`;
}
