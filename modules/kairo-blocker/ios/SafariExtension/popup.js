(async function () {
  const container = document.getElementById('status');
  if (!container) return;

  let rules = null;
  try {
    const res = await browser.runtime.sendMessage({ command: 'getRules' });
    rules = res && res.rules;
  } catch {
    rules = null;
  }

  const sf = (rules && rules.shortForm) || {};
  const study = (rules && rules.youtubeStudyMode) || {};

  const items = [
    ['YouTube Shorts', Boolean(sf.youtubeShorts || study.enabled)],
    ['YouTube Study Mode', Boolean(study.enabled)],
    ['Instagram Reels', Boolean(sf.instagramReels)],
    ['Reddit Feed', Boolean(sf.redditFeed)],
    ['X Home Feed', Boolean(sf.xFeed)],
  ];

  container.innerHTML = items
    .map(
      ([label, active]) =>
        `<div class="row"><span>${label}</span><span class="${active ? 'on' : 'off'}">${
          active ? 'Active' : 'Off'
        }</span></div>`
    )
    .join('');
})();
