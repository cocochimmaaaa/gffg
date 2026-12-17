// Marché local : remplace le bloc « Opening soon » du site par un vrai marché
// alimenté par /api/trades (annonces, achat, vente, annulation).
(() => {
  if (window.__rsLocalMarket) return;
  window.__rsLocalMarket = true;

  const CSS = `
    .rs-market-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
    .rs-mt-live{display:inline-block;margin-left:10px;padding:4px 9px;border-radius:999px;background:#119bda;color:#fff;
      font:900 10px/1 Nunito,system-ui,sans-serif;letter-spacing:.6px;text-transform:uppercase;vertical-align:middle}
    .rs-mk-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}
    @media(max-width:820px){.rs-mk-cols{grid-template-columns:1fr}}
    .rs-mk-card{background:#fff;border-radius:14px;padding:16px;box-shadow:0 2px 0 #b7dcef,0 6px 18px rgba(4,42,66,.10)}
    .rs-mk-card h2{margin:0 0 10px;font:900 13px/1 Nunito,system-ui,sans-serif;text-transform:uppercase;letter-spacing:.7px;color:#0a5f88}
    .rs-mk-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px dashed #d8eef8}
    .rs-mk-row:first-of-type{border-top:0}
    .rs-mk-row strong{font:900 12px/1.2 Nunito,system-ui,sans-serif;color:#12253d;flex:1}
    .rs-mk-row small{font:800 10px/1 Nunito,system-ui,sans-serif;color:#6d93a8;text-transform:uppercase}
    .rs-mk-price{font:900 12px/1 Nunito,system-ui,sans-serif;color:#0a5f88}
    .rs-mk-btn{padding:7px 12px;border:0;border-radius:8px;background:#ffd84a;color:#12253d;cursor:pointer;
      font:900 10px/1 Nunito,system-ui,sans-serif;letter-spacing:.5px;text-transform:uppercase;box-shadow:0 2px 0 #c9a112}
    .rs-mk-btn.ghost{background:#e8f6fd;box-shadow:0 2px 0 #b7dcef;color:#0a5f88}
    .rs-mk-btn:disabled{opacity:.55;box-shadow:none;cursor:default}
    .rs-mk-input{width:72px;padding:6px 8px;border:1px solid #cfe8f5;border-radius:8px;
      font:800 12px/1 Nunito,system-ui,sans-serif;color:#12253d}
    .rs-mk-empty{font:800 11px/1.5 Nunito,system-ui,sans-serif;color:#6d93a8;padding:6px 0}
    .rs-mk-msg{font:800 11px/1.4 Nunito,system-ui,sans-serif;color:#0a5f88;margin-top:8px}
  `;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const state = { config: null, trades: null, message: '' };

  const api = async (path, body) => {
    const res = await fetch('/api' + path, {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  async function refresh() {
    const [config, trades] = await Promise.all([
      api('/shop/config').catch(() => null),
      api('/trades').catch(() => null),
    ]);
    state.config = config;
    state.trades = trades;
    render();
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function ownedItems() {
    const items = state.config?.items || [];
    const owned = state.trades?.owned || state.config?.owned || [];
    return items.filter((i) => (state.trades?.coins !== undefined ? true : true)).filter((i) => ownedList().includes(i.grants[0]));
  }

  function ownedList() {
    return state.inventory?.owned || [];
  }

  async function loadInventory() {
    try { state.inventory = await api('/shop/inventory'); } catch { state.inventory = { owned: [] }; }
  }

  function render() {
    const host = document.getElementById('rs-mt');
    if (!host || !host.isConnected) return;
    const chip = host.querySelector('.rs-mt-chip');
    if (chip) { chip.textContent = 'Live'; chip.classList.add('rs-mt-live'); }

    let box = host.querySelector('.rs-mk-wrap');
    if (!box) {
      const grid = host.querySelector('.rs-grid');
      if (grid) grid.remove();
      box = document.createElement('div');
      box.className = 'rs-mk-wrap';
      host.appendChild(box);
    }

    const listings = state.trades?.listings || [];
    const mine = state.trades?.mine || [];
    const coins = state.trades?.coins ?? 0;
    const owned = state.inventory?.owned || [];
    const sellable = (state.config?.items || []).filter((i) => owned.includes(i.grants[0]));

    box.innerHTML = `
      <div class="rs-mk-cols">
        <div class="rs-mk-card">
          <h2>Open listings · ${coins.toLocaleString('en-US')} coins</h2>
          ${listings.length ? listings.map((t) => `
            <div class="rs-mk-row">
              <strong>${esc(t.name)}</strong>
              <span class="rs-mk-price">${t.price} c</span>
              <small>${esc(t.seller?.name || 'player')}</small>
              <button class="rs-mk-btn" data-buy="${esc(t.id)}">Buy</button>
            </div>`).join('') : '<p class="rs-mk-empty">No listings yet — put something up for sale.</p>'}
        </div>
        <div class="rs-mk-card">
          <h2>Your items</h2>
          ${sellable.length ? sellable.map((i) => `
            <div class="rs-mk-row">
              <strong>${esc(i.name)}</strong>
              <input class="rs-mk-input" type="number" min="0" max="99999" value="50" data-price="${esc(i.id)}" aria-label="Price for ${esc(i.name)}" />
              <button class="rs-mk-btn ghost" data-sell="${esc(i.id)}">Sell</button>
            </div>`).join('') : '<p class="rs-mk-empty">Redeem a code in the Code bar to unlock items you can trade.</p>'}
        </div>
      </div>
      ${mine.filter((t) => t.status === 'open').length ? `
        <div class="rs-mk-card" style="margin-top:16px">
          <h2>Your listings</h2>
          ${mine.filter((t) => t.status === 'open').map((t) => `
            <div class="rs-mk-row">
              <strong>${esc(t.name)}</strong>
              <span class="rs-mk-price">${t.price} c</span>
              <button class="rs-mk-btn ghost" data-cancel="${esc(t.id)}">Cancel</button>
            </div>`).join('')}
        </div>` : ''}
      <p class="rs-mk-msg" role="status">${esc(state.message)}</p>
    `;

    box.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const out = await api('/trades/' + encodeURIComponent(b.dataset.buy) + '/accept', {});
        state.message = 'Bought for ' + (out.trade?.price ?? 0) + ' coins — equip it in the Shop.';
      } catch (err) { state.message = err.message; }
      await loadInventory(); await refresh();
    }));

    box.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', async () => {
      const price = Number(box.querySelector('[data-price="' + b.dataset.sell + '"]')?.value || 0);
      b.disabled = true;
      try {
        await api('/trades', { item: b.dataset.sell, price });
        state.message = 'Listed ' + b.dataset.sell + ' for ' + price + ' coins.';
      } catch (err) { state.message = err.message; }
      await refresh();
    }));

    box.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await api('/trades/' + encodeURIComponent(b.dataset.cancel) + '/cancel', {}); state.message = 'Listing cancelled.'; }
      catch (err) { state.message = err.message; }
      await refresh();
    }));
  }

  // le site recrée la section market à chaque visite : on la décore à chaque apparition
  let timer = null;
  const watch = () => {
    const host = document.getElementById('rs-mt');
    if (host && !host.querySelector('.rs-mk-wrap') && !host.dataset.rsMkBusy) {
      host.dataset.rsMkBusy = '1';
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await loadInventory();
        await refresh();
        delete host.dataset.rsMkBusy;
      }, 120);
    }
  };
  setInterval(watch, 400);

  window.rsLocalMarket = { refresh };
})();
