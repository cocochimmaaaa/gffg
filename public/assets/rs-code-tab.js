/* Onglet Code + nom Ryzensbs (patch local, sans toucher au bundle React) */
(() => {
  if (window.__rsCodeTab) return;
  window.__rsCodeTab = true;

  const CSS = `
  #rs-code-page { padding: 26px 24px 40px; }
  #rs-code-page h1 { margin: 0 0 6px; font: 900 30px/1 Nunito, system-ui, sans-serif; color: #fff; }
  #rs-code-page p { margin: 0 0 20px; color: rgba(255, 226, 230, .72); font: 700 14px/1.5 Nunito, system-ui, sans-serif; }
  .rs-code-box { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; max-width: 560px; }
  .rs-code-box input { flex: 1 1 220px; padding: 13px 16px; border-radius: 999px; border: 1px solid rgba(255, 92, 108, .35); background: rgba(10, 3, 5, .72) !important; color: #fff !important; font: 800 14px Nunito, system-ui, sans-serif; outline: none; }
  .rs-code-box input:focus { border-color: rgba(255, 120, 132, .7); }
  .rs-code-box button { padding: 13px 22px; border-radius: 999px; border: 1px solid rgba(255, 92, 108, .4); background: linear-gradient(180deg, #c81324, #7d070f); color: #fff; font: 900 13px Nunito, system-ui, sans-serif; cursor: pointer; }
  .rs-code-box button:disabled { opacity: .55; cursor: default; }
  #rs-code-status { font: 800 13px Nunito, system-ui, sans-serif; color: rgba(255, 226, 230, .8); }
  #rs-code-status.ok { color: #8ef0a8; }
  #rs-code-status.err { color: #ff9a9a; }
  #rs-code-bar { display: none !important; }
  `;

  const css = document.createElement('style');
  css.textContent = CSS;
  document.head.appendChild(css);

  const KEY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-key"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/></svg>';

  const nav = () => document.querySelector('header nav');
  const panel = () => document.getElementById('rs-code-page');
  const movePill = (b) => {
    const p = nav() && nav().querySelector('.rs-pill');
    if (!p || !b) return;
    p.style.transform = 'translateX(' + (b.offsetLeft - (p.offsetLeft || 0)) + 'px)';
    p.style.width = b.offsetWidth + 'px';
  };

  let open = false;

  function buildButton() {
    const n = nav();
    if (!n) return null;
    const existing = document.getElementById('rs-code-nav');
    if (existing) return existing;
    const play = [...n.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Play');
    if (!play) return null;
    const btn = play.cloneNode(true);
    btn.id = 'rs-code-nav';
    btn.classList.remove('selected');
    btn.removeAttribute('aria-current');
    const svg = btn.querySelector('svg');
    if (svg) svg.outerHTML = KEY_SVG;
    const walk = (node) => {
      for (const c of [...node.childNodes]) {
        if (c.nodeType === 3) c.textContent = c.textContent.replace('Play', 'Code');
        else if (c.nodeType === 1 && c.tagName.toLowerCase() !== 'svg') walk(c);
      }
    };
    walk(btn);
    play.after(btn);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      show();
    });
    n.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b === btn || !open) return;
      close();
    }, true);
    return btn;
  }

  function ensurePanel() {
    let el = panel();
    if (el) return el;
    const host = [...document.querySelectorAll('section.page-surface')].find((s) => s.id !== 'rs-code-page')
      || document.querySelector('main') || document.body;
    el = document.createElement('section');
    el.id = 'rs-code-page';
    el.className = 'page-surface';
    el.innerHTML = '<h1>Code</h1><p>Entre un code. Si le code est valide, le panneau admin s ouvre.</p>' +
      '<div class="rs-code-box"><input id="rs-code-input" type="text" autocomplete="off" spellcheck="false" placeholder="Enter a code" maxlength="40"><button id="rs-code-submit" type="button">Redeem</button><span id="rs-code-status" role="status" aria-live="polite"></span></div>';
    if (host.parentElement) host.parentElement.insertBefore(el, host);
    else host.appendChild(el);
    const input = el.querySelector('#rs-code-input');
    const button = el.querySelector('#rs-code-submit');
    const status = el.querySelector('#rs-code-status');
    async function redeem() {
      const code = input.value.trim();
      if (!code) { input.focus(); return; }
      button.disabled = true;
      status.className = '';
      status.textContent = 'Checking...';
      try {
        const res = await fetch('/api/shop/redeem', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Invalid code');
        status.className = 'ok';
        status.textContent = 'Admin panel opened';
        input.value = '';
        window.dispatchEvent(new Event('rs-admin-open'));
      } catch (err) {
        status.className = 'err';
        status.textContent = err.message;
      } finally {
        button.disabled = false;
      }
    }
    button.addEventListener('click', redeem);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); redeem(); }
    });
    return el;
  }

  function show() {
    const el = ensurePanel();
    if (!el) return;
    if (!open) {
      document.querySelectorAll('section.page-surface').forEach((s) => {
        if (s.id === 'rs-code-page') return;
        if (s.style.display !== 'none') { s.dataset.rsCodeHid = '1'; s.style.display = 'none'; }
      });
      open = true;
    }
    el.style.display = 'block';
    document.querySelectorAll('header nav button').forEach((b) => {
      b.classList.toggle('selected', b.id === 'rs-code-nav');
    });
    movePill(document.getElementById('rs-code-nav'));
    document.getElementById('rs-code-input')?.focus();
  }

  function close() {
    open = false;
    document.querySelectorAll('[data-rs-code-hid]').forEach((s) => {
      s.style.display = '';
      delete s.dataset.rsCodeHid;
    });
    const el = panel();
    if (el) el.style.display = 'none';
    document.getElementById('rs-code-nav')?.classList.remove('selected');
  }

  function rename() {
    if (document.title.indexOf('Ryzensbs') === -1) document.title = 'Ryzensbs · Ranked 1v1';
    const brand = document.querySelector('button.game-brand span');
    if (brand && brand.textContent.toUpperCase().indexOf('RANKED') !== -1) {
      brand.innerHTML = 'RYZEN<br><strong>SBS</strong>';
    }
  }

  function tick() {
    const bar = document.getElementById('rs-code-bar');
    if (bar) bar.remove();
    buildButton();
    rename();
    if (open) {
      const el = ensurePanel();
      if (el && el.style.display === 'none') el.style.display = 'block';
      const btn = document.getElementById('rs-code-nav');
      if (btn && !btn.classList.contains('selected')) {
        btn.classList.add('selected');
        movePill(btn);
      }
    }
  }

  const start = () => { tick(); setInterval(tick, 700); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
