// « Lier mon Discord » dans le menu du statut (clic sur ton avatar) + message au retour de Discord.
(() => {
  if (window.__rsDiscord) return;
  window.__rsDiscord = true;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M19.3 5.3A17 17 0 0 0 15 4l-.5 1.1a15.7 15.7 0 0 0-5 0L9 4a17 17 0 0 0-4.3 1.3C2 9.4 1.3 13.3 1.6 17.2a17.2 17.2 0 0 0 5.3 2.7l1.1-1.8a11 11 0 0 1-1.8-.9l.4-.3a12.2 12.2 0 0 0 10.6 0l.4.3c-.6.4-1.2.7-1.8.9l1.1 1.8a17 17 0 0 0 5.3-2.7c.4-4.6-.7-8.5-2.9-11.9ZM8.5 14.8c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Zm7 0c-1 0-1.9-1-1.9-2.1s.8-2.1 1.9-2.1 1.9 1 1.9 2.1-.8 2.1-1.9 2.1Z"/></svg>';
  const css = document.createElement('style');
  css.textContent = `
  .rs-dc-item{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-top:1px solid rgba(255,74,92,.18);margin-top:4px;background:none;color:#f6e9ec;font:700 14px Nunito,Arial,sans-serif;cursor:pointer;text-align:left}
  .rs-dc-item:hover{background:rgba(88,101,242,.16)}
  .rs-dc-item .ic{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;background:#5865f2;flex:none}
  .rs-dc-item .ic svg{width:15px;height:15px}
  .rs-dc-item small{display:block;font-weight:600;font-size:11.5px;color:#b9a7ad}
  .rs-dc-item img{width:22px;height:22px;border-radius:50%;flex:none}
  .rs-dc-pill{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:12px;padding:8px 12px;background:#5865f2;color:#fff;font:800 13px Nunito,Arial,sans-serif;cursor:pointer;white-space:nowrap}
  .rs-dc-pill:hover{background:#4752c4}
  .rs-dc-pill svg{width:16px;height:16px;flex:none}
  .rs-dc-pill.linked{background:rgba(88,101,242,.18);color:#dfe2ff;border:1px solid rgba(88,101,242,.5)}
  #rs-dc-pill-side{display:flex;width:100%;justify-content:center;margin-top:8px}
  #rs-dc-pill-top{padding:7px 10px;font-size:12px}
  #rs-dc-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483600;background:#1b0d11;color:#fff;border:1px solid rgba(255,74,92,.35);border-radius:12px;padding:12px 16px;font:700 14px Nunito,Arial,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.45);display:flex;gap:10px;align-items:center;max-width:min(92vw,460px)}
  #rs-dc-toast .ic{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:7px;background:#5865f2;flex:none}
  #rs-dc-toast .ic svg{width:16px;height:16px}`;
  document.head.appendChild(css);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let state = { configured: false, discord: null };

  async function load() {
    try {
      const r = await fetch('/api/discord/me', { credentials: 'same-origin', cache: 'no-store' });
      if (r.ok) state = await r.json();
    } catch {}
  }

  function toast(text) {
    document.getElementById('rs-dc-toast')?.remove();
    const t = document.createElement('div');
    t.id = 'rs-dc-toast'; t.setAttribute('role', 'status');
    t.innerHTML = `<span class="ic">${ICON}</span><span>${esc(text)}</span>`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 6000);
  }

  function inMenu() {
    const menu = document.getElementById('rs-status-menu');
    if (!menu || menu.querySelector('.rs-dc-item') || !state.configured) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rs-dc-item'; b.setAttribute('role', 'menuitem');
    const d = state.discord;
    b.innerHTML = d
      ? `${d.avatar ? `<img src="${esc(d.avatar)}" alt="">` : `<span class="ic">${ICON}</span>`}<span>Discord : ${esc(d.name)}<small>Lié · cliquer pour délier</small></span>`
      : `<span class="ic">${ICON}</span><span>Lier mon Discord<small>Pour recevoir badges et capes du serveur</small></span>`;
    b.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!state.discord) { location.href = '/api/discord/login'; return; }
      if (!confirm('Délier ton compte Discord ?')) return;
      try {
        const r = await fetch('/api/discord/unlink', { method: 'POST', credentials: 'same-origin' });
        if (r.ok) { state.discord = null; toast('Discord délié.'); menu.remove(); pill(); }
      } catch {}
    });
    const snow = menu.querySelector('.rs-snow-toggle');
    menu.insertBefore(b, snow || null);
  }

  // bouton bien visible : sous ta carte (ordinateur) ou dans la barre du haut (téléphone)
  function pill() {
    const signed = !!document.getElementById('rs-me-card');
    for (const id of ['rs-dc-pill-side', 'rs-dc-pill-top']) if (!state.configured || !signed) document.getElementById(id)?.remove();
    if (!state.configured || !signed) return;
    const d = state.discord;
    const label = d ? 'Discord lié' : 'Lier Discord';
    const make = (id) => {
      let b = document.getElementById(id);
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'rs-dc-pill';
        b.addEventListener('click', () => {
          if (!state.discord) location.href = '/api/discord/login';
          else { document.querySelector('#rs-me-card .rs-av')?.click(); }
        });
      }
      const html = `${ICON}<span>${label}</span>`;
      if (b.innerHTML !== html) b.innerHTML = html;
      b.classList.toggle('linked', !!d);
      b.title = d ? 'Lié à ' + d.name : 'Lier ton compte Discord';
      return b;
    };
    const card = document.getElementById('rs-me-card');
    const wide = innerWidth >= 1000;
    if (wide && card) {
      document.getElementById('rs-dc-pill-top')?.remove();
      const b = make('rs-dc-pill-side');
      if (b.previousElementSibling !== card) card.after(b);
    } else {
      document.getElementById('rs-dc-pill-side')?.remove();
      const bell = document.querySelector('header button[aria-label="Notifications"]');
      if (bell) { const b = make('rs-dc-pill-top'); if (b.nextElementSibling !== bell) bell.before(b); }
    }
  }

  const q = new URLSearchParams(location.search).get('discord');
  if (q) {
    const text = { linked: 'Ton Discord est lié à ton compte !', error: 'La liaison Discord a échoué, réessaie.', login: 'Connecte-toi au jeu avant de lier ton Discord.', off: 'La connexion Discord n\'est pas encore activée.' }[q];
    const u = new URL(location.href); u.searchParams.delete('discord'); history.replaceState(history.state, '', u);
    if (text) { const go = () => setTimeout(() => toast(text), 600); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); }
  }
  load().then(() => { inMenu(); pill(); });
  let pending = false;
  new MutationObserver(() => { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; inMenu(); pill(); }); })
    .observe(document.body || document.documentElement, { childList: true, subtree: true });
  window.rsDiscordRefresh = () => load();
})();
