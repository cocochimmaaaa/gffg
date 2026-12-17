/* Pastilles de rareté + libellé « Inventory » (Ranked Surfers local) */
(() => {
  const LABEL = {
    uncommon: 'Uncommon',
    rare: 'Rare',
    epic: 'Epic',
    legendary: 'Legendary',
    exclusive: 'Exclusive',
    dc: 'DC',
    marvel: 'Marvel',
  };
  const BY_NAME = {
    'superman cape': 'dc',
    'dr strange cape': 'marvel',
    'portal cape': 'rare',
    'rzn cape': 'legendary',
    'exclusive ryzencape': 'exclusive',
    'batman cape': 'dc',
    "piroxx's cape (white)": 'uncommon',
    "tinso's cape": 'epic',
    "tinso's cape (black & gold)": 'epic',
    'neon tokyo cape': 'epic',
    'tournament cape (gold)': 'epic',
    'tournament cape (silver)': 'epic',
    'sakura aura': 'epic',
    'toxic aura': 'legendary',
    'bat aura': 'epic',
    'black bat aura': 'epic',
    'pumpkin badge': 'legendary',
    'cape aby': 'exclusive',
    'cape chima': 'exclusive',
    'cape ryd': 'exclusive',
    'cape hix': 'exclusive',
  };

  const KNOWN = Object.keys(BY_NAME).sort((a, b) => b.length - a.length);
  const clean = (text) =>
    String(text || '')
      .toLowerCase()
      .replace(/\b(wearing|equipped|owned|new|selected)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const rarityOf = (name) => {
    const key = clean(name);
    if (!key) return null;
    if (BY_NAME[key]) return BY_NAME[key];
    for (const known of KNOWN) {
      if (key === known || key.startsWith(known)) return BY_NAME[known];
    }
    if (key.includes('bundle')) return 'epic';
    return null;
  };

  function decorateTiles(root) {
    const scope = root && root.querySelectorAll ? root : document;
    for (const tile of scope.querySelectorAll('.rs-tile')) {
      if (tile.querySelector('.rs-rarity')) continue;
      const nameEl = tile.querySelector('.rs-tile-name') || tile.querySelector('h3');
      const rarity = rarityOf(nameEl && nameEl.textContent);
      if (!rarity) continue;
      const badge = document.createElement('span');
      badge.className = 'rs-rarity ' + rarity;
      badge.textContent = LABEL[rarity] || rarity;
      tile.appendChild(badge);
    }
  }

  function decorateLookGrid() {
    const grids = document.querySelectorAll('.rs-look-grid');
    if (!grids.length) return;
    for (const item of document.querySelectorAll('.rs-look-grid > button')) {
      if (item.querySelector('.rs-rarity')) continue;
      const raw = (item.textContent || '').split('\n')[0].trim();
      const rarity = rarityOf(raw);
      if (!rarity) continue;
      const badge = document.createElement('span');
      badge.className = 'rs-rarity rs-rarity-look ' + rarity;
      badge.textContent = LABEL[rarity] || rarity;
      item.appendChild(badge);
    }
  }

  function relabelButtons() {
    for (const b of document.querySelectorAll('button')) {
      if (b.childElementCount > 2) continue;
      const text = (b.textContent || '').trim();
      if (text === 'Look') {
        const node = [...b.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim() === 'Look');
        if (node) node.textContent = node.textContent.replace('Look', 'Inventory');
        else b.textContent = 'Inventory';
      }
    }
  }

  function restyleChrome() {
    const nav = document.querySelector('header.topbar nav');
    if (nav) {
      nav.style.setProperty('background-image', 'none', 'important');
      nav.style.setProperty('background-color', 'rgba(255, 59, 78, 0.10)', 'important');
      nav.style.setProperty('border', '1px solid rgba(255, 59, 78, 0.28)', 'important');
      nav.style.setProperty('border-radius', '999px', 'important');
    }
    const bar = document.querySelector('header.topbar');
    if (bar) {
      bar.style.setProperty('border-radius', '0 0 18px 18px', 'important');
      bar.style.setProperty('background-image', 'linear-gradient(180deg, rgba(30,7,12,.97), rgba(12,4,7,.96))', 'important');
    }
  }

  function run() {
    try {
      decorateTiles(document);
      decorateLookGrid();
      relabelButtons();
    } catch (e) {
      /* la page peut être en cours de re-render */
    }
  }

  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  setInterval(run, 1200);
})();
