/* Compteur de pièces de la barre du haut (design obsidienne) */
(() => {
  let coins = null;

  async function load() {
    try {
      const r = await fetch('/api/shop/inventory', { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) return;
      const j = await r.json();
      coins = Number(j.coins) || 0;
      paint();
    } catch (e) {
      /* hors ligne : on garde la dernière valeur */
    }
  }

  function paint() {
    const header = document.querySelector('header.topbar');
    if (!header || coins === null) return;
    let pill = header.querySelector('.rs-coins');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'rs-coins';
      pill.setAttribute('aria-label', 'Coins');
      pill.innerHTML = '<i></i><b>0</b>';
      const before = [...header.querySelectorAll(':scope > button')].find((b) => b.getAttribute('aria-label'));
      if (before) header.insertBefore(pill, before);
      else header.appendChild(pill);
    }
    const value = pill.querySelector('b');
    const text = coins.toLocaleString('en-US');
    if (value && value.textContent !== text) value.textContent = text;
  }

  function run() {
    paint();
  }

  new MutationObserver(run).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  load();
  setInterval(load, 30000);
})();
