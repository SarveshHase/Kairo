import { describe, expect, test } from 'bun:test';
import {
  buildWebShieldCss,
  buildWebShieldInjectedScript,
  evaluateWebShieldUrl,
} from '../src/services/webShieldEngine';
import type { ShortFormRules, YoutubeStudyMode } from '../src/types/kairo';

const baseShortForm: ShortFormRules = {
  youtubeShorts: true,
  instagramReels: true,
  tiktok: true,
  snapchatSpotlight: false,
  redditFeed: true,
  xFeed: true,
};

const baseStudyMode: YoutubeStudyMode = {
  enabled: true,
  blockHomeFeed: true,
  blockComments: true,
  blockRecommendations: true,
  blockShorts: true,
  whitelistedChannels: ['3Blue1Brown', 'Veritasium'],
};

describe('Kairo Web Shield Engine (iOS & In-App Study Browser)', () => {
  test('blocks and redirects YouTube Shorts to a non-empty search query without looping on Home', () => {
    const shortsRes = evaluateWebShieldUrl(
      'https://m.youtube.com/shorts/abc123',
      baseShortForm,
      baseStudyMode
    );
    expect(shortsRes.blocked).toBe(true);
    expect(shortsRes.redirectUrl).toBe('https://m.youtube.com/results?search_query=3Blue1Brown');

    // Home `/` is shielded in-page (never hard-redirected) to prevent 302 redirect loops
    const homeRes = evaluateWebShieldUrl('https://m.youtube.com/', baseShortForm, baseStudyMode);
    expect(homeRes.blocked).toBe(false);

    const watchRes = evaluateWebShieldUrl(
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      baseShortForm,
      baseStudyMode
    );
    expect(watchRes.blocked).toBe(false);
  });

  test('blocks Instagram Reels & Explore while keeping Home and DMs allowed', () => {
    const reelsRes = evaluateWebShieldUrl(
      'https://www.instagram.com/reels/Cx1234/',
      baseShortForm,
      baseStudyMode
    );
    expect(reelsRes.blocked).toBe(true);
    expect(reelsRes.redirectUrl).toBe('https://www.instagram.com/');

    const dmRes = evaluateWebShieldUrl(
      'https://www.instagram.com/direct/inbox/',
      baseShortForm,
      baseStudyMode
    );
    expect(dmRes.blocked).toBe(false);
  });

  test('blocks Reddit Popular/All while allowing Search and X Messages without root redirect loops', () => {
    expect(
      evaluateWebShieldUrl('https://www.reddit.com/r/popular', baseShortForm, baseStudyMode)
        .blocked
    ).toBe(true);
    expect(
      evaluateWebShieldUrl('https://www.reddit.com/search/?q=expo', baseShortForm, baseStudyMode)
        .blocked
    ).toBe(false);

    expect(
      evaluateWebShieldUrl('https://x.com/messages', baseShortForm, baseStudyMode).blocked
    ).toBe(false);
  });

  test('generates CSS and injected JS reflecting active toggles', () => {
    const css = buildWebShieldCss(baseShortForm, baseStudyMode);
    expect(css).toContain('ytm-reel-shelf-renderer');
    expect(css).toContain('a[href="/reels/"]');
    expect(css).toContain('ytm-comment-section-renderer');

    const js = buildWebShieldInjectedScript(baseShortForm, baseStudyMode);
    expect(js).toContain('3blue1brown');
    expect(js).toContain('kairo-study-overlay');
    // Must never attach a MutationObserver that mutates style.textContent (causes infinite microtask freeze)
    expect(js).not.toContain('MutationObserver');
    expect(js).toContain('existing.textContent !== desiredCss');
    expect(typeof new Function(js)).toBe('function');
  });
});
