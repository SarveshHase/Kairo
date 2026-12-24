const DEFAULT_RULES = {
  shortForm: {
    youtubeShorts: true,
    instagramReels: true,
    tiktok: true,
    snapchatSpotlight: false,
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

async function fetchNativeRules() {
  try {
    const response = await browser.runtime.sendNativeMessage('app.kairo.focus', {
      command: 'getRules',
    });
    if (response && response.rules) {
      await browser.storage.local.set({ kairoRules: response.rules });
      return response.rules;
    }
  } catch {
    // Fall back to cached or default rules
  }
  const cached = await browser.storage.local.get('kairoRules');
  return cached.kairoRules || DEFAULT_RULES;
}

browser.runtime.onMessage.addListener((message) => {
  if (message && message.command === 'getRules') {
    return fetchNativeRules().then((rules) => ({ rules }));
  }
  return undefined;
});
