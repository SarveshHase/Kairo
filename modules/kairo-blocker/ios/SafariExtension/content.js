(async function () {
  let rules = {
    shortForm: {
      youtubeShorts: true,
      instagramReels: true,
      tiktok: true,
      redditFeed: false,
      xFeed: false,
    },
    youtubeStudyMode: {
      enabled: false,
      blockHomeFeed: true,
      blockComments: true,
      blockRecommendations: true,
      whitelistedChannels: [],
    },
  };

  try {
    const res = await browser.runtime.sendMessage({ command: 'getRules' });
    if (res && res.rules) {
      rules = res.rules;
    }
  } catch {
    // Use defaults if background worker isn't reachable yet
  }

  const sf = rules.shortForm || {};
  const study = rules.youtubeStudyMode || {};
  const whitelist = (study.whitelistedChannels || [])
    .map((c) => String(c).trim().toLowerCase())
    .filter(Boolean);

  function buildCss() {
    const parts = [];
    if (sf.youtubeShorts || study.enabled) {
      parts.push(`
        ytm-reel-shelf-renderer,
        ytd-reel-shelf-renderer,
        ytm-shorts-lockup-view-model,
        ytm-rich-section-renderer:has(a[href^="/shorts"]),
        ytd-rich-section-renderer:has(a[href^="/shorts"]),
        ytm-pivot-bar-item-renderer:has(.pivot-shorts),
        ytm-pivot-bar-item-renderer[tab-identifier="FEshorts"],
        a[href^="/shorts"] { display: none !important; }
      `);
    }
    if (study.enabled && study.blockComments) {
      parts.push(`
        ytm-comment-section-renderer,
        ytm-comments-entry-point-header-renderer,
        ytd-comments, #comments { display: none !important; }
      `);
    }
    if (study.enabled && study.blockRecommendations) {
      parts.push(`
        ytm-item-section-renderer[section-identifier="related-items"],
        ytd-watch-next-secondary-results-renderer, #related,
        .ytp-endscreen-content, .ytp-ce-element { display: none !important; }
      `);
    }
    if (sf.instagramReels) {
      parts.push(`
        a[href="/reels/"], a[href^="/reels/"], a[href^="/reel/"],
        a[href="/explore/"], a[href^="/explore/"] { display: none !important; }
      `);
    }
    return parts.join('\n');
  }

  function applyStyle() {
    const css = buildCss();
    let style = document.getElementById('kairo-safari-style');
    if (!css) {
      if (style) style.remove();
      return;
    }
    if (!style) {
      style = document.createElement('style');
      style.id = 'kairo-safari-style';
      style.textContent = css;
      (document.head || document.documentElement).appendChild(style);
      return;
    }
    if (style.textContent !== css) {
      style.textContent = css;
    }
  }

  function removeOverlay() {
    const existing = document.getElementById('kairo-safari-overlay');
    if (existing) existing.remove();
  }

  function showOverlay(title, subtitle, buttonLabel, targetUrl) {
    document.querySelectorAll('video').forEach((v) => {
      try {
        v.pause();
      } catch {
        // ignore
      }
    });
    let el = document.getElementById('kairo-safari-overlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'kairo-safari-overlay';
      el.style.cssText =
        'position:fixed;inset:0;z-index:2147483647;background:#0B101A;color:#EEF2F7;display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;';
      document.documentElement.appendChild(el);
    }
    el.innerHTML =
      '<div style="width:100%;max-width:360px;background:#121926;border:1px solid #243046;border-radius:16px;padding:24px;text-align:center;">' +
      '<div style="display:inline-block;padding:6px 12px;border-radius:8px;background:#0D2523;border:1px solid #1D4F49;color:#18C4A8;font-size:13px;font-weight:700;margin-bottom:14px;">Kairo Shield</div>' +
      '<div style="font-size:21px;font-weight:700;margin-bottom:8px;">' +
      title +
      '</div>' +
      '<div style="font-size:14px;line-height:20px;color:#9BA7BC;margin-bottom:20px;">' +
      subtitle +
      '</div>' +
      '<button id="kairo-safari-btn" style="width:100%;min-height:46px;border:none;border-radius:12px;background:#18C4A8;color:#041A16;font-size:15px;font-weight:700;cursor:pointer;">' +
      buttonLabel +
      '</button></div>';

    const btn = document.getElementById('kairo-safari-btn');
    if (btn) {
      btn.onclick = () => {
        removeOverlay();
        window.location.href = targetUrl;
      };
    }
  }

  function extractYoutubeChannel() {
    const selectors = [
      'ytm-slim-owner-renderer .slim-owner-channel-name',
      'ytm-slim-owner-renderer a[href*="/@"]',
      'ytd-video-owner-renderer ytd-channel-name a',
      'link[itemprop="name"]',
    ];
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (!node) continue;
      const text = (node.getAttribute('content') || node.textContent || '').trim();
      if (text.length >= 2) return text;
    }
    return '';
  }

  function enforce() {
    applyStyle();
    const host = window.location.hostname.toLowerCase();
    const path = window.location.pathname.toLowerCase();

    if (host.includes('youtube.com')) {
      if ((sf.youtubeShorts || study.enabled) && path.startsWith('/shorts')) {
        window.location.replace('https://m.youtube.com/results?search_query=');
        return;
      }
      if (study.enabled && study.blockHomeFeed && (path === '/' || path === '')) {
        window.location.replace('https://m.youtube.com/results?search_query=');
        return;
      }
      if (study.enabled && path.startsWith('/watch')) {
        const ch = extractYoutubeChannel();
        if (ch) {
          const lower = ch.toLowerCase();
          const ok = whitelist.some((w) => lower.includes(w) || w.includes(lower));
          if (!ok) {
            showOverlay(
              'Channel paused',
              '"' + ch + '" is not in your YouTube Study Mode whitelist.',
              'Search study videos',
              'https://m.youtube.com/results?search_query='
            );
            return;
          }
        }
      }
      removeOverlay();
      return;
    }

    if (host.includes('instagram.com') && sf.instagramReels) {
      if (path.startsWith('/reels') || path.startsWith('/reel/') || path.startsWith('/explore')) {
        window.location.replace('https://www.instagram.com/');
        return;
      }
    }

    if (host.includes('reddit.com') && sf.redditFeed) {
      if (path === '/' || path === '' || path.startsWith('/r/popular') || path.startsWith('/r/all')) {
        window.location.replace('https://www.reddit.com/search/');
        return;
      }
    }

    if ((host.includes('x.com') || host.includes('twitter.com')) && sf.xFeed) {
      if (path === '/' || path === '' || path === '/home') {
        window.location.replace('https://x.com/explore');
        return;
      }
    }

    if (host.includes('tiktok.com') && sf.tiktok) {
      showOverlay(
        'TikTok is paused',
        'Short-form blocking is enabled in Kairo.',
        'Open YouTube Search',
        'https://m.youtube.com/results?search_query='
      );
      return;
    }

    removeOverlay();
  }

  enforce();
  setInterval(enforce, 700);
})();
