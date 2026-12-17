// Mode 2v2 : choix 1v1 / 2v2 au-dessus du bouton « Find match », panneau d'équipe
// en direct pendant le match, et classement 2v2. S'appuie sur /assets/rs-live.js.
(() => {
  if (window.__rsDuo) return;
  window.__rsDuo = true;

  try { window.rsTeamMode = localStorage.getItem('rs-team-mode') === '2v2' ? '2v2' : '1v1'; } catch { window.rsTeamMode = '1v1'; }

  const css = document.createElement('style');
  css.textContent = `
  #rs-duo-bar{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin:14px auto 10px;font:800 13px Nunito,Arial,sans-serif;color:#fff}
  #rs-duo-bar .seg{display:inline-flex;padding:3px;border-radius:999px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);gap:3px}
  #rs-duo-bar .seg button{border:0;border-radius:999px;padding:7px 18px;font:900 14px Nunito,Arial,sans-serif;cursor:pointer;background:transparent;color:#fff}
  #rs-duo-bar .seg button[aria-pressed=true]{background:#ffcf33;color:#3b2600;box-shadow:0 2px 8px rgba(255,170,0,.35)}
  #rs-duo-bar .seg button:disabled{opacity:.55;cursor:default}
  #rs-duo-bar .seg button[aria-pressed=true]:disabled{opacity:1}
  #rs-duo-bar .info{opacity:.9;text-shadow:0 1px 2px rgba(0,0,0,.4)}
  #rs-duo-bar .lb{border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.12);border-radius:999px;padding:6px 12px;font:800 12px Nunito,Arial,sans-serif;cursor:pointer;color:#fff}
  #rs-duo-team{position:fixed;z-index:2147483400;min-width:210px;max-width:260px;padding:10px 12px;border-radius:16px;
    background:rgba(13,29,44,.72);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;
    font:800 12px/1.35 Nunito,Arial,sans-serif;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.25)}
  #rs-duo-team h4{margin:2px 0 4px;font:900 11px Nunito,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.7}
  #rs-duo-team .row{display:flex;justify-content:space-between;gap:10px;padding:2px 0}
  #rs-duo-team .row.dead{opacity:.5;text-decoration:line-through}
  #rs-duo-team .row.best b{color:#ffcf33}
  #rs-duo-team .mine h4{color:#9be7ff}#rs-duo-team .opp{margin-top:6px}#rs-duo-team .opp h4{color:#ffb3b8}
  #rs-duo-team .foot{margin-top:6px;opacity:.75;font-size:11px}
  .gx-pair{display:flex;justify-content:center;gap:2px;min-width:0}
  .gx-pair .gx-player{flex:1 1 0;min-width:0}
  .gx-duel-2v2 .gx-stage{height:min(250px,28vh)}
  .gx-duel-2v2 .gx-name{font-size:17px}
  .gx-duel-2v2 .gx-ready{white-space:nowrap}
  @media (max-width:640px){.gx-duel-2v2 .gx-stage{height:min(130px,18vh)}.gx-duel-2v2 .gx-name{font-size:13px}.gx-duel-2v2 .gx-rank{font-size:10px}}
  .rs-lb-mode{display:inline-flex;padding:3px;border-radius:999px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);gap:3px;margin-right:10px;vertical-align:middle}
  .rs-lb-mode button{border:0;border-radius:999px;padding:7px 18px;font:900 14px Nunito,Arial,sans-serif;cursor:pointer;background:transparent;color:#f6e9ec}
  .rs-lb-mode button[aria-pressed=true]{background:#ffcf33;color:#3b2600;box-shadow:0 2px 8px rgba(255,170,0,.35)}
  .leaderboard-page.rs-lb-2v2 .standings-status{display:none}
  #rs-duo-lb{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:rgba(8,20,32,.55)}
  #rs-duo-lb section{width:min(420px,calc(100vw - 28px));max-height:80vh;overflow:auto;border-radius:20px;background:linear-gradient(180deg,#24090d,#12070a);border:2px solid #7a1420;box-shadow:0 24px 60px rgba(0,0,0,.5);color:#f6e9ec;padding:16px 18px;font:700 14px Nunito,Arial,sans-serif}
  
  #rs-duo-lb h2{margin:0 0 10px;font:900 18px Nunito,Arial,sans-serif}
  #rs-duo-lb ol{margin:0;padding:0;list-style:none}#rs-duo-lb li{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.08)}
  #rs-duo-lb li.me{font-weight:900;color:#ffcf33}
  #rs-duo-lb button{margin-top:12px;border:0;border-radius:999px;padding:8px 16px;font:900 13px Nunito,Arial,sans-serif;background:linear-gradient(180deg,#e3263a,#a3101f);color:#fff;cursor:pointer}`;
  document.head.appendChild(css);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = (n) => Math.floor(Math.max(0, Number(n) || 0)).toLocaleString();
  const live = () => window.rsLive || {};
  const active = (m) => m && ['ready', 'running'].includes(m.status);

  let me = null;
  const loadMe = () => fetch('/api/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((v) => { me = v; render(); }).catch(() => {});
  loadMe();

  /* ---------------------------------------------- choix 1v1 / 2v2 ---------- */
  function setMode(mode) {
    window.rsTeamMode = mode;
    try { localStorage.setItem('rs-team-mode', mode); } catch {}
    render();
  }

  function bar() {
    const actions = document.querySelector('.play-actions');
    if (!actions || !me) { document.getElementById('rs-duo-bar')?.remove(); return; }
    let el = document.getElementById('rs-duo-bar');
    if (!el || el.nextElementSibling !== actions) {
      el?.remove();
      el = document.createElement('div');
      el.id = 'rs-duo-bar';
      el.innerHTML = '<div class="seg" role="group" aria-label="Mode de jeu"><button type="button" data-m="1v1">1v1</button><button type="button" data-m="2v2">2v2</button></div><span class="info"></span><button type="button" class="lb">Classement 2v2</button>';
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.m) setMode(b.dataset.m);
        else if (b.classList.contains('lb')) openBoard();
      });
      actions.parentNode.insertBefore(el, actions);
    }
    const q = live().queue || {};
    const busy = !!q.queued || active(live().match);
    for (const b of el.querySelectorAll('[data-m]')) {
      b.setAttribute('aria-pressed', String(b.dataset.m === window.rsTeamMode));
      b.disabled = busy;
    }
    const info = el.querySelector('.info');
    let text = '';
    if (q.queued && q.mode === '2v2') text = `Recherche 2v2 · ${q.waiting || 1}/${q.needed || 4} joueurs`;
    else if (window.rsTeamMode === '2v2') {
      const d = me.duo || {};
      text = d.placements >= 5 ? `Elo 2v2 : ${fmt(d.rating)} · ${d.rank}` : `2v2 · ${Math.max(0, 5 - (d.placements || 0))} matchs de placement`;
    }
    if (info.textContent !== text) info.textContent = text;
  }

  /* ------------------------------------- scores en course (même style que le 1v1) --- */
  // ton équipe en haut à gauche, les adversaires en haut à droite, comme le compteur du 1v1
  const hudCss = document.createElement('style');
  hudCss.textContent = `
  body.rs-duo-live .run-hud:not(.rs-duo-hud){display:none!important}
  .rs-duo-hud{position:absolute;z-index:5;top:12px;width:min(210px,42%);pointer-events:none;color:#fff;font-weight:800;font-size:13px;text-shadow:0 1px 3px #14222b,1px 0 2px #14222b}
  .rs-duo-hud.left{left:12px;right:auto}.rs-duo-hud.right{right:12px;left:auto;text-align:right}
  .rs-duo-hud .run-hud-score{display:flex;align-items:center;gap:12px;height:25px}
  .rs-duo-hud.right .run-hud-score{flex-direction:row-reverse}
  .rs-duo-hud .run-hud-name{flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .rs-duo-hud strong{white-space:nowrap;font-variant-numeric:tabular-nums}
  .rs-duo-hud small{font-size:11px}
  .rs-duo-hud .me{color:#fff3b1;font-size:15px}
  .rs-duo-hud .out{opacity:.45}
  .rs-duo-hud .lead strong{color:#ffcf33}`;
  document.head.appendChild(hudCss);
  let ownTimer = 0;
  function nativeOwn() {
    const t = document.querySelector('.run-hud:not(.rs-duo-hud) .own-score strong span');
    return t ? Number(String(t.textContent).replace(/[^0-9]/g, '')) || 0 : 0;
  }
  function teamPanel() {
    document.getElementById('rs-duo-team')?.remove();
    const m = live().match;
    const now = Date.now() + (live().skew || 0);
    const on = !!m && m.kind === '2v2' && Array.isArray(m.duo) && m.status === 'running' && (!Number.isFinite(m.started) || now >= m.started)
      && !document.querySelector('.gx-overlay');
    document.body.classList.toggle('rs-duo-live', on);
    let L = document.getElementById('rs-duo-hud-l'), R = document.getElementById('rs-duo-hud-r');
    if (!on) { L?.remove(); R?.remove(); clearInterval(ownTimer); ownTimer = 0; return; }
    const host = document.querySelector('.run-hud:not(.rs-duo-hud)')?.parentElement
      || [...document.querySelectorAll('iframe')].find((x) => /arena/.test(x.src))?.parentElement;
    if (!host) return;
    if (!L || L.parentElement !== host) { L?.remove(); L = document.createElement('div'); L.id = 'rs-duo-hud-l'; L.className = 'run-hud rs-duo-hud left'; L.setAttribute('aria-label', 'Ton équipe'); host.appendChild(L); }
    if (!R || R.parentElement !== host) { R?.remove(); R = document.createElement('div'); R.id = 'rs-duo-hud-r'; R.className = 'run-hud rs-duo-hud right'; R.setAttribute('aria-label', 'Adversaires'); host.appendChild(R); }
    const own = nativeOwn();
    const meters = (p) => Math.max(p.meters || 0, p.me ? own : 0);
    const mine = m.duo.filter((p) => p.mine).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0));
    const opp = m.duo.filter((p) => !p.mine);
    const a = Math.max(0, ...mine.map(meters)), b = Math.max(0, ...opp.map(meters));
    const row = (p, lead) => `<div class="run-hud-score${p.me ? ' me' : ''}${p.finished ? ' out' : ''}${lead ? ' lead' : ''}"><span class="run-hud-name">${esc(p.name)}</span><strong>${fmt(meters(p))} <small>m</small></strong></div>`;
    const html = (list, best, leads) => list.map((p) => row(p, leads && meters(p) === best && best > 0)).join('');
    const lh = html(mine, a, a > b), rh = html(opp, b, b > a);
    if (L.innerHTML !== lh) L.innerHTML = lh;
    if (R.innerHTML !== rh) R.innerHTML = rh;
    if (!ownTimer) ownTimer = setInterval(teamPanel, 200); // ta distance bouge en direct
  }

  /* ---------------------------------------------- classement 2v2 ---------- */
  async function openBoard() {
    document.getElementById('rs-duo-lb')?.remove();
    const wrap = document.createElement('div');
    wrap.id = 'rs-duo-lb';
    wrap.innerHTML = '<section role="dialog" aria-modal="true" aria-label="Classement 2v2"><h2>Classement 2v2</h2><p>Chargement…</p></section>';
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) wrap.remove(); });
    document.body.appendChild(wrap);
    const sec = wrap.querySelector('section');
    try {
      const r = await fetch('/api/leaderboard/page', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: '2v2', offset: 0, limit: 50 }) });
      const data = await r.json();
      const list = (data.players || []).map((p) => `<li class="${p.me ? 'me' : ''}"><span>#${p.position} ${esc(p.name)}</span><span>${esc(p.rank)} · ${fmt(p.rating)}</span></li>`).join('');
      sec.innerHTML = `<h2>Classement 2v2</h2>${list ? `<ol>${list}</ol>` : '<p>Personne n’a encore fini ses 5 matchs de placement en 2v2.</p>'}<button type="button" data-close>Fermer</button>`;
    } catch {
      sec.innerHTML = '<h2>Classement 2v2</h2><p>Impossible de charger le classement.</p><button type="button" data-close>Fermer</button>';
    }
  }

  function render() {
    const m = live().match;
    if (m && m.kind === '2v2' && m.status === 'complete' && lastDoneId !== m.id) {
      lastDoneId = m.id;
      shownUntil = Date.now() + 15000;
      loadMe();
    }
    try { bar(); } catch {}
    try { teamPanel(); } catch {}
  }
  addEventListener('rs-live-update', render);
  new MutationObserver(() => { if (!document.getElementById('rs-duo-bar') && document.querySelector('.play-actions')) render(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  setInterval(render, 1000);
})();

// page défilée : l'en-tête collant cache son petit bandeau « Season ends… »
(() => { const f = () => document.documentElement.classList.toggle('rs-scrolled', scrollY > 30); addEventListener('scroll', f, { passive: true }); f(); })();

// Onglet Leaderboard : choix 1v1 / 2v2. Le classement du site est rechargé avec le mode choisi
// (la demande au serveur reçoit mode: '2v2').
(() => {
  window.rsLbMode = window.rsLbMode || '1v1';
  const orig = window.fetch;
  window.fetch = function (input, init) {
    try {
      const url = typeof input === 'string' ? input : input && input.url;
      if (window.rsLbMode === '2v2' && url && /\/api\/leaderboard\/(page|search)(\?|$)/.test(url) && init && typeof init.body === 'string') {
        const b = JSON.parse(init.body || '{}');
        init = { ...init, body: JSON.stringify({ ...b, mode: '2v2' }) };
      }
    } catch {}
    return orig.call(this, input, init);
  };
  const setup = () => {
    const page = document.querySelector('.leaderboard-page');
    if (!page) return;
    const head = page.querySelector('.surface-heading');
    if (!head) return;
    let seg = head.querySelector('.rs-lb-mode');
    if (!seg) {
      seg = document.createElement('div');
      seg.className = 'rs-lb-mode';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Classement');
      seg.innerHTML = '<button type="button" data-m="1v1">1v1</button><button type="button" data-m="2v2">2v2</button>';
      seg.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-m]');
        if (!b || b.dataset.m === window.rsLbMode) return;
        window.rsLbMode = b.dataset.m;
        setup();
        // vide une recherche en cours puis recharge le classement
        page.querySelector('.leaderboard-search .text-button')?.click();
        page.querySelector('button[aria-label="Refresh standings"]')?.click();
      });
      const refresh = head.querySelector('button[aria-label="Refresh standings"]');
      if (refresh) head.insertBefore(seg, refresh); else head.appendChild(seg);
    }
    for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.m === window.rsLbMode));
    page.classList.toggle('rs-lb-2v2', window.rsLbMode === '2v2');
    const sub = head.querySelector('p');
    if (sub) {
      const want = window.rsLbMode === '2v2' ? 'Global rankings · 2v2' : 'Global rankings · 1v1';
      if (sub.textContent !== want) sub.textContent = want;
    }
  };
  let wasOpen = false;
  new MutationObserver(() => {
    const open = !!document.querySelector('.leaderboard-page');
    // en quittant l'onglet on repasse en 1v1 : il se rouvrira en 1v1
    if (!open && wasOpen) window.rsLbMode = '1v1';
    wasOpen = open;
    if (open) setup();
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
