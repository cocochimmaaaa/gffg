// Barre « Code » ajoutée en bas de page (build local).
// Rend le code promo accessible sans toucher au bundle React minifié.
(() => {
  if (window.__rsLocalCode) return;
  window.__rsLocalCode = true;

  const STYLE = `
    #rs-code-bar {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
      margin: 0 24px 18px;
      padding: 14px 18px;
      border-radius: 14px;
      background: linear-gradient(180deg, #0b7fb3, #08628f);
      box-shadow: inset 0 2px 0 rgba(255, 255, 255, .28), 0 6px 16px rgba(4, 42, 66, .28);
      font: 800 11px/1 Nunito, system-ui, sans-serif;
      color: #eaf9ff;
      text-transform: uppercase;
      letter-spacing: .4px;
    }
    #rs-code-bar label { opacity: .85; }
    #rs-code-bar input {
      padding: 9px 12px;
      border: 0;
      border-radius: 9px;
      font: 900 12px/1 Nunito, system-ui, sans-serif;
      letter-spacing: .5px;
      text-transform: none;
      color: #08324a;
      background: #fff;
      min-width: 190px;
      box-shadow: inset 0 1px 3px rgba(0, 0, 0, .22);
    }
    #rs-code-bar input:focus { outline: 3px solid #ffd84a; outline-offset: 1px; }
    #rs-code-bar button {
      padding: 9px 16px;
      border: 0;
      border-radius: 9px;
      background: #ffd84a;
      color: #12253d;
      font: 900 11px/1 Nunito, system-ui, sans-serif;
      text-transform: uppercase;
      letter-spacing: .6px;
      cursor: pointer;
      box-shadow: 0 3px 0 #c9a112;
    }
    #rs-code-bar button:disabled { opacity: .6; cursor: default; box-shadow: none; }
    #rs-code-status { font-weight: 800; text-transform: none; letter-spacing: 0; color: #d8f6ff; }
    #rs-code-status.ok { color: #b9ff8f; }
    #rs-code-status.err { color: #ffd0c4; }
    @media (max-width: 640px) { #rs-code-bar { margin: 0 15px 14px; font-size: 10px; } }
  `;

  const css = document.createElement('style');
  css.textContent = STYLE;
  document.head.appendChild(css);

  const bar = document.createElement('section');
  bar.id = 'rs-code-bar';
  bar.setAttribute('aria-label', 'Redeem a code');
  bar.innerHTML = `
    <label for="rs-code-input">Code</label>
    <input id="rs-code-input" type="text" autocomplete="off" spellcheck="false"
           placeholder="Enter a code" maxlength="40" />
    <button id="rs-code-submit" type="button">Redeem</button>
    <span id="rs-code-status" role="status" aria-live="polite"></span>
  `;

  // l'app React monte son footer après nous : on réessaie jusqu'à le voir
  function mount(tries = 0) {
    const footer = document.querySelector('footer');
    if (footer && footer.parentElement) {
      if (bar.nextElementSibling !== footer) footer.parentElement.insertBefore(bar, footer);
      return;
    }
    if (!bar.isConnected) document.body.appendChild(bar);
    if (tries < 40) setTimeout(() => mount(tries + 1), 250);
  }

  const input = bar.querySelector('#rs-code-input');
  const button = bar.querySelector('#rs-code-submit');
  const status = bar.querySelector('#rs-code-status');

  async function redeem() {
    const code = input.value.trim();
    if (!code) { input.focus(); return; }
    button.disabled = true;
    status.className = '';
    status.textContent = 'Checking…';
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
      input.value = '';
      // aucun code ne donne d'objets : ils ouvrent seulement le panneau admin
      status.textContent = 'Admin panel ouvert';
      window.dispatchEvent(new Event('rs-admin-open'));
      button.disabled = false;
    } catch (err) {
      status.className = 'err';
      status.textContent = err.message;
      button.disabled = false;
    }
  }

  button.addEventListener('click', redeem);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); redeem(); }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
