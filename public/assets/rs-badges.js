// Badges dessinés par le site à côté des pseudos : Boost, Bug Hunter, Vérifié, Couronne, Développeur, Pride.
// Le serveur donne la liste publique des joueurs qui les ont (/api/badges/holders).
(() => {
  if (window.__rsBadges) return;
  window.__rsBadges = true;
  const SVG = {
    booster: '<svg viewBox="0 0 20 20" aria-hidden="true"><defs><linearGradient id="rsbB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b1ff"/><stop offset="1" stop-color="#6a45ee"/></linearGradient></defs><path d="M10 1.2 17.6 5.6v8.8L10 18.8 2.4 14.4V5.6Z" fill="url(#rsbB)"/><path d="M6.2 11.6 10 7.4l3.8 4.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.6 14.2 10 11.6l2.4 2.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/></svg>',
    artist: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.6 3.6c2.9-1.6 6.4-.6 7.6 2.3.9 2.2.5 5.4-.6 8.2-.5 1.3-1.8 1.7-2.6.9-.6-.6-.5-1.5-1-2.3-.6-1-1.9-1.3-3-2" fill="#7fe0a8"/><path d="M11.4 4.3c-1.6.1-2.9 1.3-3.2 2.9" fill="none" stroke="#5fc98d" stroke-width=".9" stroke-linecap="round" opacity=".7"/><ellipse cx="10.4" cy="6.6" rx="3.9" ry="3.4" transform="rotate(-35 10.4 6.6)" fill="#3f9e63"/><path d="M7.7 9.4 2.6 15.6" stroke="#3f9e63" stroke-width="2.1" stroke-linecap="round"/></svg>',
    verified: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.2 1.6 2.7-.2.9 2.5 2.3 1.4-.6 2.7 1 2.5-2 1.8-.3 2.7-2.7.6-1.5 2.3-2.5-1-2.5 1-1.5-2.3-2.7-.6-.3-2.7-2-1.8 1-2.5L1.9 6.3l2.3-1.4.9-2.5 2.7.2Z" fill="#3b8cf5"/><path d="m6.3 10.2 2.5 2.4 5-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    crown: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.5 6.5 10 10 3.5 13.5 10l4-3.5-1.6 9H4.1Z" fill="#f6b73c" stroke="#d98d10" stroke-width="1" stroke-linejoin="round"/><path d="M4.4 14h11.2" stroke="#ffe29a" stroke-width="1.2"/><circle cx="10" cy="3.4" r="1.2" fill="#ffe29a"/></svg>',
    developer: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.2 17.6 5.6v8.8L10 18.8 2.4 14.4V5.6Z" fill="#2f6fde"/><path d="M7.6 7.3 5 10l2.6 2.7M12.4 7.3 15 10l-2.6 2.7M10.9 6.6 9.1 13.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pride: '<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="2" fill="#e40303"/><rect y="2" width="18" height="2" fill="#ff8c00"/><rect y="4" width="18" height="2" fill="#ffed00"/><rect y="6" width="18" height="2" fill="#008026"/><rect y="8" width="18" height="2" fill="#24408e"/><rect y="10" width="18" height="2" fill="#732982"/></svg>',
  };
  const LABEL = { booster: 'Boost', artist: 'Bug Hunter', verified: 'Vérifié', crown: 'Couronne', developer: 'Développeur', pride: 'Pride' };
  // pas de « vérifié » : le jeu a déjà ses coches bleues (modérateur, créateur) → doublon
  const ORDER = ['crown', 'developer', 'booster', 'artist', 'pride'];
  const css = document.createElement('style');
  css.textContent = `.rs-xb{display:inline-flex;gap:3px;align-items:center;vertical-align:middle;margin-left:5px;flex:none}
  .rs-xb span{display:inline-flex;width:16px;height:16px}.rs-xb span.pride{width:18px;height:12px;border-radius:2px;overflow:hidden}
  .rs-xb svg{width:100%;height:100%;display:block}.gx-name .rs-xb span{width:20px;height:20px}`;
  document.head.appendChild(css);
  let holders = {};
  let retry = 0;
  async function load() {
    let ok = false;
    try { const r = await fetch('/api/badges/holders', { cache: 'no-store' }); if (r.ok) { holders = (await r.json()).holders || {}; ok = true; } } catch {}
    paint();
    // serveur pas prêt : on réessaie vite au lieu d'attendre une minute
    if (!ok && retry < 6) { retry++; setTimeout(load, 4000); } else if (ok) retry = 0;
  }
  function nameOf(el) {
    if (el.classList.contains('player-name')) return (el.querySelector(':scope > span')?.textContent || '').trim();
    return [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  }
  function paint() {
    for (const el of document.querySelectorAll('.player-name, .gx-name, #rs-me-card .rs-who b')) {
      const name = el.id === 'rs-me-name' ? el.textContent : nameOf(el);
      const b = holders[name];
      const keys = b ? ORDER.filter((k) => b[k] && !(k === 'pride' && el.querySelector(':scope > .rs-pride-badge'))) : [];
      let box = el.querySelector(':scope > .rs-xb');
      const sig = keys.join(',');
      if (!keys.length) { box?.remove(); continue; }
      if (box && box.dataset.k === sig) continue;
      if (!box) { box = document.createElement('span'); box.className = 'rs-xb'; el.appendChild(box); }
      box.dataset.k = sig;
      box.innerHTML = keys.map((k) => `<span class="${k}" role="img" aria-label="${LABEL[k]}" title="${LABEL[k]}">${SVG[k]}</span>`).join('');
    }
  }
  // au plus une fois toutes les 150 ms (certains textes du site changent en continu)
  let t = 0;
  new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; paint(); }, 150); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  window.rsBadges = { holders: () => holders, paint, load };
  load();
  setInterval(load, 60000);
})();
