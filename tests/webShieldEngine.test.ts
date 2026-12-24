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
  test('blocks and redirects YouTube Shorts and Study Mode home feed', () => {
    const shortsRes = evaluateWebShieldUrl(
      'https://m.youtube.com/shorts/abc123',
      baseShortForm,
      baseStudyMode
    );
    expect(shortsRes.blocked).toBe(true);
    expect(shortsRes.redirectUrl).toContain('results?search_query=');

    const homeRes = evaluateWebShieldUrl('https://m.youtube.com/', baseShortForm, baseStudyMode);
    expect(homeRes.blocked).toBe(true);

    const watchRes = evaluateWebShieldUrl(
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      baseShortForm,
      baseStudyMode
    );
    expect(watchRes.blocked).toBe(false);
  });

  test('blocks Instagram Reels & Explore while keeping DMs and Profiles allowed', () => {
    const reelsRes = evaluateWebShieldUrl(
      'https://www.instagram.com/reels/Cx1234/',
      baseShortForm,
      baseStudyMode
    );
    expect(reelsRes.blocked).toBe(true);
    expect(reelsRes.redirectUrl).toBe('https://www.instagram.com/direct/inbox/');

    const dmRes = evaluateWebShieldUrl(
      'https://www.instagram.com/direct/inbox/',
      baseShortForm,
      baseStudyMode
    );
    expect(dmRes.blocked).toBe(false);
  });

  test('blocks Reddit and X home feeds while allowing Search and Explore', () => {
    expect(
      evaluateWebShieldUrl('https://www.reddit.com/', baseShortForm, baseStudyMode).blocked
    ).toBe(true);
    expect(
      evaluateWebShieldUrl('https://www.reddit.com/search/?q=expo', baseShortForm, baseStudyMode)
        .blocked
    ).toBe(false);

    expect(evaluateWebShieldUrl('https://x.com/home', baseShortForm, baseStudyMode).blocked).toBe(
      true
    );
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
  });
});
