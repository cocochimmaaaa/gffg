// Annonces admin : bandeau affiché à tous les joueurs, signé du pseudo de l'admin.
(() => {
  if (window.__rsAnnounce) return;
  window.__rsAnnounce = true;

  const css = document.createElement('style');
  css.textContent = `
  #rs-announce{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;flex-direction:column;gap:8px;
    width:min(560px,calc(100vw - 24px));pointer-events:none}
  #rs-announce .item{pointer-events:auto;display:flex;gap:12px;align-items:flex-start;padding:12px 14px 12px 16px;border-radius:18px;
    background:linear-gradient(180deg,#c1121f,#8f0d17);color:#fff;border:2px solid #ff5a5f;box-shadow:0 14px 36px rgba(0,0,0,.35);
    font:800 15px/1.35 Nunito,Arial,sans-serif;animation:rsAnnIn .35s cubic-bezier(.2,1.2,.4,1)}
  #rs-announce .item.out{opacity:0;transform:translateY(-8px);transition:.3s}
  #rs-announce .ico{flex:none;font-size:22px;line-height:1}
  #rs-announce .txt{flex:1;min-width:0;word-wrap:break-word}
  #rs-announce .who{display:block;font:900 11px Nunito,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;opacity:.85;margin-bottom:2px}
  #rs-announce button{flex:none;border:0;background:transparent;color:#fff;font:900 18px/1 system-ui;cursor:pointer;opacity:.8;padding:0 2px}
  @keyframes rsAnnIn{from{opacity:0;transform:translateY(-12px) scale(.97)}}`;
  document.head.appendChild(css);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SEEN = 'rs-announce-seen';
  const seen = new Set();
  try { for (const id of JSON.parse(localStorage.getItem(SEEN) || '[]')) seen.add(id); } catch {}
  const remember = (id) => {
    seen.add(id);
    try { localStorage.setItem(SEEN, JSON.stringify([...seen].slice(-60))); } catch {}
  };

  function box() {
    let el = document.getElementById('rs-announce');
    if (!el) { el = document.createElement('div'); el.id = 'rs-announce'; el.setAttribute('aria-live', 'assertive'); document.body.appendChild(el); }
    return el;
  }

  function show(a) {
    remember(a.id);
    const el = document.createElement('div');
    el.className = 'item';
    el.setAttribute('role', 'alert');
    el.innerHTML = `<span class="ico" aria-hidden="true">📢</span><span class="txt"><span class="who">Annonce · ${esc(a.name)}</span>${esc(a.text)}</span><button type="button" aria-label="Fermer">✕</button>`;
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 300); };
    el.querySelector('button').addEventListener('click', close);
    box().appendChild(el);
    setTimeout(close, Math.min(20000, 8000 + a.text.length * 60));
  }

  async function poll() {
    try {
      const r = await fetch('/api/announcements', { credentials: 'same-origin', cache: 'no-store' });
      if (r.ok) {
        const { announcements = [] } = await r.json();
        for (const a of announcements) if (a && a.id && !seen.has(a.id)) show(a);
      }
    } catch {}
    setTimeout(poll, document.hidden ? 20000 : 6000);
  }
  // le panneau admin prévient tout de suite après un envoi
  addEventListener('rs-announce-refresh', () => { setTimeout(async () => {
    try {
      const r = await fetch('/api/announcements', { credentials: 'same-origin', cache: 'no-store' });
      const { announcements = [] } = await r.json();
      for (const a of announcements) if (!seen.has(a.id)) show(a);
    } catch {}
  }, 100); });
  if (document.body) poll(); else addEventListener('DOMContentLoaded', poll);
})();
