// Carte du joueur dans le menu + statut façon Discord (en ligne, absent, ne pas déranger, invisible),
// et pastilles de présence dans le classement.
(() => {
  if (window.__rsShell) return;
  window.__rsShell = true;
  const STATUS = [
    ['online', 'En ligne', ''],
    ['idle', 'Absent', ''],
    ['dnd', 'Ne pas déranger', 'Tu restes en ligne, mais on voit que tu es occupé'],
    ['invisible', 'Invisible', 'Tu apparais hors ligne pour les autres'],
  ];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let me = null;

  async function loadMe() {
    try {
      const r = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' });
      me = r.ok ? await r.json() : null;
    } catch { me = null; }
    render();
  }
  function closeMenu() { document.getElementById('rs-status-menu')?.remove(); }
  function openMenu(card) {
    if (document.getElementById('rs-status-menu')) { closeMenu(); return; }
    const m = document.createElement('div');
    m.id = 'rs-status-menu';
    m.setAttribute('role', 'menu');
    m.setAttribute('aria-label', 'Statut');
    m.innerHTML = STATUS.map(([k, label, sub]) =>
      `<button type="button" role="menuitemradio" aria-checked="${(me?.status || 'online') === k}" data-s="${k}"><i class="rs-dot ${k}" aria-hidden="true"></i><span>${label}${sub ? `<small>${sub}</small>` : ''}</span></button>`).join('');
    m.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-s]');
      if (!b) return;
      const s = b.dataset.s;
      if (me) me.status = s;
      closeMenu();
      render();
      try { await fetch('/api/me/status', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: s }) }); } catch {}
    });
    card.appendChild(m);
    m.querySelector('[aria-checked="true"]')?.focus();
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('#rs-me-card')) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

  function render() {
    const header = document.querySelector('header.topbar');
    let card = document.getElementById('rs-me-card');
    if (!header || !me || !me.id) { card?.remove(); return; }
    if (!card) {
      card = document.createElement('div');
      card.id = 'rs-me-card';
      card.innerHTML = '<button type="button" class="rs-av" aria-haspopup="menu"></button><button type="button" class="rs-who"><b></b><span></span></button>';
      card.querySelector('.rs-av').addEventListener('click', (e) => { e.stopPropagation(); openMenu(card); });
      card.querySelector('.rs-who').addEventListener('click', () => header.querySelector('.profile-link')?.click());
      const actions = header.querySelector('.account-actions');
      header.insertBefore(card, actions || null);
    }
    if (card.parentElement !== header) header.appendChild(card);
    const st = me.status || 'online';
    const label = STATUS.find((x) => x[0] === st)?.[1] || 'En ligne';
    const av = card.querySelector('.rs-av');
    const html = `${esc((me.name || '?').slice(0, 1).toUpperCase())}<i class="rs-dot ${st}" aria-hidden="true"></i>`;
    if (av.innerHTML !== html) av.innerHTML = html;
    av.setAttribute('aria-label', `Statut : ${label}. Changer de statut`);
    av.title = label;
    card.querySelector('.rs-who b').textContent = me.name || '';
    card.querySelector('.rs-who span').textContent = label;
  }

  // classement : on garde la présence de chaque joueur reçue du serveur
  const presence = new Map();
  const orig = window.fetch;
  window.fetch = async function (input, init) {
    const res = await orig.call(this, input, init);
    try {
      const url = typeof input === 'string' ? input : input && input.url;
      if (url && /\/api\/leaderboard\/page/.test(url)) {
        res.clone().json().then((d) => { for (const p of d.players || []) presence.set(p.name, p.presence || 'offline'); dots(); }).catch(() => {});
      }
    } catch {}
    return res;
  };
  function dots() {
    for (const b of document.querySelectorAll('.leaderboard-page tbody .player-profile-button')) {
      const name = b.textContent.trim();
      const p = presence.get(name);
      let d = b.querySelector('.rs-dot');
      if (!p) { d?.remove(); continue; }
      if (!d) { d = document.createElement('i'); d.setAttribute('aria-hidden', 'true'); b.prepend(d); }
      const cls = 'rs-dot ' + p;
      if (d.className !== cls) { d.className = cls; b.title = { online: 'En ligne', idle: 'Absent', dnd: 'Ne pas déranger', offline: 'Hors ligne' }[p] || ''; }
    }
  }

  let t = 0;
  new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; render(); dots(); }, 120); })
    .observe(document.documentElement, { childList: true, subtree: true });
  loadMe();
  setInterval(loadMe, 60000);
  window.addEventListener('rs-auth-changed', loadMe);
})();
