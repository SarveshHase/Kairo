/**
 * Kairo iOS Safari Web Extension — blocks YouTube Shorts & Instagram Reels on mobile web.
 * Complements iOS FamilyControls native app shielding.
 */
(function kairoSafariShield() {
  const host = window.location.hostname;

  function blockShortFormRoutes() {
    const path = window.location.pathname;
    if (host.includes('youtube.com') && path.startsWith('/shorts')) {
      window.location.replace('https://m.youtube.com/');
      return;
    }
    if (host.includes('instagram.com') && path.startsWith('/reels')) {
      window.location.replace('https://www.instagram.com/direct/inbox/');
      return;
    }
  }

  function injectHideStyles() {
    const style = document.createElement('style');
    style.textContent = `
      ytm-reel-shelf-renderer,
      ytd-reel-shelf-renderer,
      a[href^="/shorts"],
      a[href^="/reels"] {
        display: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  blockShortFormRoutes();
  injectHideStyles();

  const observer = new MutationObserver(() => {
    blockShortFormRoutes();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
