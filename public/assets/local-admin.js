// Panneau admin local (rouge) : rang, badges, objets, et onglet AdminCheat.
// Caché par défaut — s'ouvre uniquement avec un code (barre « Code » du site,
// qui émet l'évènement `rs-admin-open`). Branché sur /api/admin/*.
(() => {
  if (window.__rsAdmin) return;
  window.__rsAdmin = true;

  const CSS = `
    #rs-admin{position:fixed;right:18px;bottom:18px;z-index:9999;width:360px;max-height:82vh;overflow:auto;
      background:linear-gradient(180deg,#1b0407,#2a060b);color:#ffe8e9;border:2px solid #ff5a5f;border-radius:16px;
      box-shadow:0 18px 44px rgba(0,0,0,.6);font:800 12px/1.45 Nunito,system-ui,sans-serif;display:none}
    #rs-admin.open{display:block}
    #rs-admin header{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;
      background:#c1121f;border-radius:14px 14px 0 0}
    #rs-admin header strong{font:900 12px/1 Nunito,system-ui,sans-serif;letter-spacing:1.4px;text-transform:uppercase}
    #rs-admin header button{background:0;border:0;color:#fff;font:900 16px/1 system-ui;cursor:pointer;opacity:.85}
    #rs-admin .tabs{display:flex;gap:6px;padding:10px 12px 0}
    #rs-admin .tabs button{flex:1;padding:9px 6px;border:0;border-radius:9px 9px 0 0;cursor:pointer;
      background:#3a0a10;color:#ffb7ba;font:900 10px/1 Nunito,system-ui,sans-serif;letter-spacing:.8px;text-transform:uppercase}
    #rs-admin .tabs button[aria-selected="true"]{background:#7a0b12;color:#fff}
    #rs-admin .body{padding:14px 16px 18px;border-top:2px solid #ff5a5f}
    #rs-admin h3{margin:14px 0 8px;font:900 10px/1 Nunito,system-ui,sans-serif;letter-spacing:1px;
      text-transform:uppercase;color:#ff8a8d}
    #rs-admin h3:first-child{margin-top:0}
    #rs-admin .row{display:flex;align-items:center;gap:8px;margin:6px 0}
    #rs-admin textarea{width:100%;box-sizing:border-box;resize:vertical;padding:8px;border-radius:8px;border:1px solid #ff5a5f;background:#2a060b;color:#fff;font:800 12px/1.35 Nunito,system-ui,sans-serif}
    #rs-admin select,#rs-admin input[type=number],#rs-admin input[type=text]{flex:1;min-width:0;padding:8px;border-radius:8px;border:1px solid #ff5a5f;
      background:#2a060b;color:#fff;font:900 11px/1.2 Nunito,system-ui,sans-serif}
    #rs-admin button.act{padding:8px 12px;border:0;border-radius:8px;background:#ff5a5f;color:#2a060b;cursor:pointer;
      font:900 10px/1 Nunito,system-ui,sans-serif;letter-spacing:.6px;text-transform:uppercase}
    #rs-admin button.act.ghost{background:#3a0a10;color:#ffb7ba}
    #rs-admin button.act:disabled{opacity:.5;cursor:default}
    #rs-admin label.chk{display:flex;align-items:center;gap:8px;margin:6px 0;cursor:pointer;font-weight:800}
    #rs-admin label.chk input{accent-color:#ff5a5f;width:15px;height:15px}
    #rs-admin .note{margin-top:10px;padding:8px 10px;border-radius:8px;background:#3a0a10;color:#ffb7ba;font-size:10px}
    #rs-admin .status{margin-top:10px;font-size:11px;color:#9dfab0}
    #rs-admin .status.err{color:#ffb7ba}
    #rs-admin .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    #rs-admin .chip{display:inline-flex;align-items:center;gap:5px;padding:5px 7px 5px 9px;border-radius:999px;
      background:#3a0a10;border:1px solid #7a0b12;color:#ffd9da;font:900 10px/1 Nunito,system-ui,sans-serif}
    #rs-admin .chip button{background:0;border:0;color:#ff8a8d;cursor:pointer;font:900 11px/1 system-ui;padding:0}
    #rs-admin .chip button:hover{color:#fff}
  `;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const panel = document.createElement('section');
  panel.id = 'rs-admin';
  panel.setAttribute('aria-label', 'Admin panel');
  panel.innerHTML = `
    <header><strong>Ranked Surfers · Admin</strong><button type="button" id="rs-admin-close" aria-label="Fermer">✕</button></header>
    <div class="tabs" role="tablist">
      <button type="button" role="tab" data-tab="admin" aria-selected="true">Admin</button>
      <button type="button" role="tab" data-tab="player" aria-selected="false">Joueur</button>
    </div>
    <div class="body" id="rs-admin-body"></div>
  `;

  const api = async (path, body) => {
    const res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  };

  const state = { data: null, items: [], tab: 'admin', status: '', error: false, target: null, targetName: '' };
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const BADGES = [['moderator', 'Moderator'], ['creator', 'Content creator'], ['supporter', 'Supporter'], ['pride', 'Pride'], ['pumpkin', 'Halloween pumpkin'], ['topTen', 'Top 10 · saison'], ['crown', 'Couronne'], ['developer', 'Développeur'], ['booster', 'Boost'], ['artist', 'Bug Hunter']];

  function say(msg, isError = false) {
    state.status = msg;
    state.error = isError;
    const el = panel.querySelector('.status');
    if (el) { el.textContent = msg; el.className = 'status' + (isError ? ' err' : ''); }
  }

  // un « grant » (ce que l'inventaire contient) n'a pas toujours le nom de la tuile
  const labelFor = (grant) => {
    const hit = state.items.find((i) => Array.isArray(i.grants) && i.grants.includes(grant));
    return hit && hit.name ? hit.name : grant;
  };

  function renderAdmin(d) {
    const ranks = Object.keys(d.ratings || {});
    const owned = d.owned || [];
    const items = state.items;
    const anns = state.announcements || [];
    return `
      <h3>Annonce à tous les joueurs</h3>
      <textarea id="rs-ad-ann" maxlength="300" rows="3" placeholder="Ton message (signé de ton pseudo)">${esc(state.annDraft || '')}</textarea>
      <div class="row">
        <select id="rs-ad-ann-min">${[[5, '5 min'], [10, '10 min'], [30, '30 min'], [60, '1 h'], [1440, '24 h']].map(([v, l]) => `<option value="${v}"${v === (state.annMinutes || 10) ? ' selected' : ''}>Visible ${l}</option>`).join('')}</select>
        <button class="act" data-act="announce">Envoyer à tous</button>
      </div>
      <div class="chips">${anns.length
        ? anns.map((a) => `<span class="chip" title="${esc(a.text)}">📢 ${esc(a.name)} : ${esc(a.text.length > 28 ? a.text.slice(0, 28) + '…' : a.text)}<button type="button" data-unann="${a.id}" aria-label="Retirer l'annonce">✕</button></span>`).join('')
        : '<span class="note" style="margin:0">Aucune annonce en cours</span>'}</div>
      <div class="note">Les joueurs connectés la voient en haut de l'écran dans les secondes qui suivent, avec ton pseudo. Ceux qui arrivent pendant la durée choisie la voient aussi.</div>

      <h3>Mon rang</h3>
      <div class="row">
        <select id="rs-ad-rank">${ranks.map((r) => `<option value="${r}"${d.player.rank === r ? ' selected' : ''}>${r} (${d.ratings[r]})</option>`).join('')}</select>
        <button class="act" data-act="rank">Appliquer</button>
      </div>
      <div class="row">
        <input id="rs-ad-elo" type="number" min="0" max="5000" value="${d.player.rating}" />
        <button class="act ghost" data-act="elo">Elo exact</button>
      </div>

      <h3>Badges</h3>
      ${[['moderator', 'Moderator'], ['creator', 'Content creator'], ['supporter', 'Supporter'], ['pride', 'Pride'], ['pumpkin', 'Halloween pumpkin'], ['topTen', 'Top 10 · saison'], ['crown', 'Couronne'], ['developer', 'Développeur'], ['booster', 'Boost'], ['artist', 'Bug Hunter']]
        .map(([k, label]) => `<label class="chk"><input type="checkbox" data-badge="${k}"${d.badges[k] ? ' checked' : ''}> ${label}</label>`).join('')}

      <h3>Objets · donner / retirer</h3>
      <div class="row">
        <select id="rs-ad-item">${items.map((i) => `<option value="${i.id}">${i.name}${owned.some((g) => i.grants.includes(g)) ? ' · possédé' : ''}</option>`).join('')}</select>
        <button class="act" data-act="give">Donner</button>
        <button class="act ghost" data-act="take">Retirer</button>
        <button class="act ghost" data-act="give-all" title="Donner toutes les capes et auras">Tout</button>
      </div>
      <div class="chips">
        ${owned.length
          ? owned.map((g) => `<span class="chip">${labelFor(g)}<button type="button" data-ungrant="${g}" aria-label="Retirer">✕</button></span>`).join('')
          : '<span class="note" style="margin:0">Inventaire vide</span>'}
      </div>
      <h3>Classement</h3>
      <div class="chips" id="rs-ad-lb">
        ${(d.leaderboard || []).length
          ? (d.leaderboard || []).map((r) => `<span class="chip" title="${r.rating} Elo · ${r.rank}">#${r.position} ${r.name}<button type="button" data-lb="remove" data-name="${r.name}" title="Retirer du classement">✕</button><button type="button" data-lb="unrank" data-name="${r.name}" title="Retirer le rang">⎯</button></span>`).join('')
          : '<span class="note" style="margin:0">Classement vide</span>'}
      </div>
      <div class="note">✕ retire la personne du classement · ⎯ remet son rang à zéro (Unranked, 0 Elo)</div>

      <h3>Donner à un joueur</h3>
      <div class="row">
        <input id="rs-ad-name" type="text" placeholder="pseudo du joueur" maxlength="24" />
        <button class="act" data-act="give-user">Donner</button>
      </div>
      <div class="note">${(d.roster || []).length
        ? (d.roster || []).map((r) => r.name + ' (' + (r.owned || []).length + ')').join(' · ')
        : "Aucun joueur servi · l'objet choisi ci-dessus lui sera donné"}</div>

      <h3>Coins</h3>
      <div class="row">
        <input id="rs-ad-coins" type="number" min="0" max="999999" value="${d.coins}" />
        <button class="act ghost" data-act="coins">Créditer</button>
      </div>
      <div class="note">Possédés : ${owned.length} · équipé : ${d.equipped} · aura : ${d.aura}</div>
      <div class="status"></div>
    `;
  }

  function renderPlayer() {
    const t = state.target;
    const items = state.items;
    const head = `
      <h3>Joueur</h3>
      <div class="row">
        <input id="rs-pl-name" type="text" placeholder="pseudo du joueur" maxlength="24" value="${esc(state.targetName)}" />
        <button class="act" data-pact="load">Charger</button>
      </div>`;
    if (!t) return head + '<div class="note">Entre un pseudo puis « Charger » pour gérer ses badges, objets, pièces et Elo.</div><div class="status"></div>';
    const owned = t.owned || [];
    const duo = t.duo || {};
    return head + `
      <div class="note"><b>${esc(t.name)}</b> · 1v1 : ${t.rank} ${t.rating} Elo · 2v2 : ${esc(duo.rank || 'Unranked')} ${duo.rating ?? 1000} Elo · ${t.coins ?? 0} coins · ${owned.length} objets</div>

      <h3>Badges</h3>
      ${BADGES.map(([k, label]) => `<label class="chk"><input type="checkbox" data-pbadge="${k}"${t.badges && t.badges[k] ? ' checked' : ''}> ${label}</label>`).join('')}

      <h3>Objets</h3>
      <div class="row">
        <select id="rs-pl-item">${items.map((i) => `<option value="${i.id}">${esc(i.name)}${owned.some((g) => i.grants.includes(g)) ? ' · possédé' : ''}</option>`).join('')}</select>
        <button class="act" data-pact="give">Donner</button>
        <button class="act ghost" data-pact="take">Retirer</button>
      </div>
      <div class="row">
        <button class="act" data-pact="all">Full locker</button>
        <button class="act ghost" data-pact="reset">Tout retirer</button>
      </div>
      <div class="chips">${owned.length ? owned.map((g) => `<span class="chip">${esc(labelFor(g))}</span>`).join('') : '<span class="note" style="margin:0">Inventaire vide</span>'}</div>

      <h3>Coins</h3>
      <div class="row">
        <input id="rs-pl-coins" type="number" min="0" max="999999" value="${t.coins ?? 0}" />
        <button class="act ghost" data-pact="coins">Fixer</button>
      </div>

      <h3>Elo</h3>
      <div class="row">
        <input id="rs-pl-elo" type="number" min="0" max="5000" value="${t.rating}" />
        <button class="act ghost" data-pact="elo">Fixer Elo 1v1</button>
      </div>
      <div class="row">
        <input id="rs-pl-elo2" type="number" min="0" max="5000" value="${duo.rating ?? 1000}" />
        <button class="act ghost" data-pact="elo2">Fixer Elo 2v2</button>
      </div>
      <div class="note">Fixer un Elo compte aussi les 5 matchs de placement, pour que le rang s'affiche.</div>
      <div class="status"></div>`;
  }

  function renderCheat(d) {
    const c = d.cheats || {};
    return `
      <h3>Cheats de manche</h3>
      <label class="chk"><input type="checkbox" data-cheat="infinityJump"${c.infinityJump ? ' checked' : ''}> Infinity jump</label>
      <label class="chk"><input type="checkbox" data-cheat="noCollide"${c.noCollide ? ' checked' : ''}> No collision (la chute ne termine plus la manche)</label>
      <label class="chk"><input type="checkbox" data-cheat="skipCoins"${c.skipCoins ? ' checked' : ''}> Traverser les pièces sans les prendre</label>
      <label class="chk"><input type="checkbox" data-cheat="stealCoin"${c.stealCoin ? ' checked' : ''}> Pièces volées comptent pour moi</label>
      <div class="row">
        <button class="act" data-act="steal">Voler 1 pièce à l'adversaire</button>
      </div>
      <div class="note">Pièces volées : ${d.stolenCoins || 0}${d.match ? '' : ' · aucune manche en cours'}</div>
      <div class="note">Compteurs : chutes annulées ${d.cheatStats?.crashesBlocked || 0} · pièces bloquées ${d.cheatStats?.coinsBlocked || 0} · vols appliqués ${d.cheatStats?.steals || 0}</div>
      <div class="note">Infinity jump appuie sur Espace en boucle dans l'arène. No collision et les pièces sont appliqués côté serveur : le build WebGL ne peut pas être modifié à chaud.</div>
      <div class="status"></div>
    `;
  }

  function render() {
    const body = panel.querySelector('#rs-admin-body');
    const d = state.data || { player: { rank: 'Unranked', rating: 0 }, ratings: {}, badges: {}, owned: [], coins: 0, equipped: 'none', aura: 'none', cheats: {}, stolenCoins: 0, leaderboard: [] };
    body.innerHTML = state.tab === 'admin' ? renderAdmin(d) : renderPlayer();
    body.querySelector('.status').textContent = state.status;
    if (state.error) body.querySelector('.status').className = 'status err';
    bind();
  }

  async function refresh() {
    try {
      const [adminState, catalog] = await Promise.all([
        api('/api/admin/state'),
        api('/api/admin/items').catch(() => api('/api/shop/config').catch(() => ({ items: [] }))),
      ]);
      state.data = adminState;
      state.announcements = (await api('/api/announcements').catch(() => ({ announcements: [] }))).announcements || [];
      state.items = (catalog.items || []).map((i) => ({ ...i, grants: i.grants && i.grants.length ? i.grants : [i.id] }));
      render();
    } catch (err) { say(err.message, true); }
  }

  function bind() {
    const body = panel.querySelector('#rs-admin-body');

    body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
      const act = b.dataset.act;
      b.disabled = true;
      try {
        if (act === 'announce') {
          const text = body.querySelector('#rs-ad-ann').value.trim();
          state.annMinutes = Number(body.querySelector('#rs-ad-ann-min').value) || 10;
          if (!text) throw new Error('Écris un message');
          const out = await api('/api/admin/announce', { text, minutes: state.annMinutes });
          state.announcements = out.announcements;
          state.annDraft = '';
          window.dispatchEvent(new Event('rs-announce-refresh'));
          say('Annonce envoyée à tous les joueurs');
        } else if (act === 'rank') {
          const rank = body.querySelector('#rs-ad-rank').value;
          const out = await api('/api/admin/rating', { rank });
          say('Rang : ' + out.rank + ' · ' + out.rating + ' Elo');
        } else if (act === 'elo') {
          const rating = Number(body.querySelector('#rs-ad-elo').value);
          const out = await api('/api/admin/rating', { rating });
          say('Elo fixé à ' + out.rating + ' (' + out.rank + ')');
        } else if (act === 'give') {
          const item = body.querySelector('#rs-ad-item').value;
          const out = await api('/api/admin/grant', { item });
          say('Donné · ' + out.owned.length + ' objets');
        } else if (act === 'give-user') {
          const name = body.querySelector('#rs-ad-name').value.trim();
          if (!name) throw new Error('Pseudo requis');
          const item = body.querySelector('#rs-ad-item').value;
          const out = await api('/api/admin/grant-user', { name, item });
          say(out.player.name + ' · ' + out.player.owned.length + ' objets');
        } else if (act === 'give-all') {
          const out = await api('/api/admin/grant', { all: true });
          say('Toutes les capes et auras données · ' + out.owned.length + ' objets');
        } else if (act === 'take') {
          const item = body.querySelector('#rs-ad-item').value;
          const out = await api('/api/admin/grant', { remove: item });
          say('Retiré · ' + out.owned.length + ' objets');
        } else if (act === 'coins') {
          const coins = Number(body.querySelector('#rs-ad-coins').value);
          const out = await api('/api/admin/grant', { coins });
          say('Coins : ' + out.coins);
        } else if (act === 'steal') {
          const out = await api('/api/admin/cheat/steal-coin', {});
          say('Pièce volée · total ' + out.stolenCoins + (out.match ? ' (en jeu)' : ' (hors manche)'));
        }
      } catch (err) { say(err.message, true); }
      await refresh();
    }));

    const playerUpdate = async (patch, msg) => {
      const name = state.target?.name || state.targetName;
      const out = await api('/api/admin/player/update', { name, ...patch });
      state.target = out.player;
      say(msg);
      render();
    };
    body.querySelectorAll('[data-pact]').forEach((b) => b.addEventListener('click', async () => {
      const act = b.dataset.pact;
      b.disabled = true;
      try {
        if (act === 'load') {
          const name = body.querySelector('#rs-pl-name').value.trim();
          if (!name) throw new Error('Pseudo requis');
          state.targetName = name;
          const out = await api('/api/admin/player', { name });
          state.target = out.player;
          say('Joueur chargé : ' + out.player.name);
          render();
          return;
        }
        if (!state.target) throw new Error('Charge un joueur d\'abord');
        const n = state.target.name;
        if (act === 'give') await playerUpdate({ item: body.querySelector('#rs-pl-item').value }, 'Objet donné à ' + n);
        else if (act === 'take') await playerUpdate({ remove: body.querySelector('#rs-pl-item').value }, 'Objet retiré à ' + n);
        else if (act === 'all') await playerUpdate({ all: true }, 'Full locker donné à ' + n);
        else if (act === 'reset') {
          if (!confirm('Retirer tous les objets de ' + n + ' ?')) { b.disabled = false; return; }
          await playerUpdate({ reset: true }, 'Inventaire de ' + n + ' vidé');
        }
        else if (act === 'coins') await playerUpdate({ coins: Number(body.querySelector('#rs-pl-coins').value) }, 'Coins de ' + n + ' fixés');
        else if (act === 'elo') await playerUpdate({ rating: Number(body.querySelector('#rs-pl-elo').value) }, 'Elo 1v1 de ' + n + ' fixé');
        else if (act === 'elo2') await playerUpdate({ rating2: Number(body.querySelector('#rs-pl-elo2').value) }, 'Elo 2v2 de ' + n + ' fixé');
      } catch (err) { say(err.message, true); b.disabled = false; }
    }));
    body.querySelectorAll('[data-pbadge]').forEach((c) => c.addEventListener('change', async () => {
      try {
        await playerUpdate({ badge: c.dataset.pbadge, on: c.checked }, 'Badge ' + c.dataset.pbadge + (c.checked ? ' donné' : ' retiré'));
      } catch (err) { say(err.message, true); c.checked = !c.checked; }
    }));
    const nameInput = body.querySelector('#rs-pl-name');
    if (nameInput) nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); body.querySelector('[data-pact="load"]').click(); } });

    const annInput = body.querySelector('#rs-ad-ann');
    if (annInput) annInput.addEventListener('input', () => { state.annDraft = annInput.value; });
    body.querySelectorAll('[data-unann]').forEach((x) => x.addEventListener('click', async () => {
      try {
        const out = await api('/api/admin/announce/delete', { id: x.dataset.unann });
        state.announcements = out.announcements;
        say('Annonce retirée');
      } catch (err) { say(err.message, true); }
      await refresh();
    }));

    body.querySelectorAll('[data-ungrant]').forEach((x) => x.addEventListener('click', async () => {
      const grant = x.dataset.ungrant;
      try {
        await api('/api/admin/grant', { drop: grant });
        say('Retiré · ' + grant);
      } catch (err) { say(err.message, true); }
      await refresh();
    }));

    body.querySelectorAll('[data-lb]').forEach((b) => b.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      const name = b.dataset.name;
      try {
        await api('/api/admin/leaderboard', { name, action: b.dataset.lb });
        say(b.dataset.lb === 'remove' ? name + ' retiré du classement' : name + ' · rang retiré');
      } catch (err) { say(err.message, true); }
      await refresh();
    }));

    body.querySelectorAll('[data-badge]').forEach((c) => c.addEventListener('change', async () => {
      try {
        await api('/api/admin/badge', { badge: c.dataset.badge, on: c.checked });
        say('Badge ' + c.dataset.badge + (c.checked ? ' activé' : ' retiré'));
      } catch (err) { say(err.message, true); }
      await refresh();
    }));

    body.querySelectorAll('[data-cheat]').forEach((c) => c.addEventListener('change', async () => {
      try {
        await api('/api/admin/cheat', { name: c.dataset.cheat, on: c.checked });
        say(c.dataset.cheat + (c.checked ? ' activé' : ' désactivé'));
        if (c.dataset.cheat === 'infinityJump') toggleJump(c.checked);
      } catch (err) { say(err.message, true); }
      await refresh();
    }));
  }

  // --- infinity jump : la première iframe de la page est le challenge Cloudflare,
  //     on vise donc explicitement l'arène, sinon les touches partent dans le vide.
  let jumpTimer = null;

  function arenaFrame() {
    return [...document.querySelectorAll('iframe')].find(
      (f) => /\/arena\.html(\?|$)/.test(f.getAttribute('src') || '') && !/viewer=1/.test(f.src || ''),
    );
  }

  function postCheat(payload) {
    const frame = arenaFrame();
    if (!frame) return false;
    try {
      const w = frame.contentWindow;
      // les touches partent uniquement vers le layer embarqué dans le build :
      // l'envoyer aussi en admin-cheat doublait chaque saut
      if (payload.key === 'Space') {
        w.postMessage({ source: 'ranked-site', type: 'cheats', command: 'jump', action: payload.action }, location.origin);
      } else {
        w.postMessage({ source: 'ranked-site', ...payload }, location.origin);
      }
      return true;
    } catch { return false; }
  }

  function pressSpace(type) {
    const frame = arenaFrame();
    if (!frame) return;
    const doc = frame.contentDocument;
    const target = doc?.querySelector('canvas') || doc?.body;
    if (!target) return;
    const ev = new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true, cancelable: true });
    try {
      Object.defineProperty(ev, 'keyCode', { get: () => 32 });
      Object.defineProperty(ev, 'which', { get: () => 32 });
    } catch {}
    try { target.dispatchEvent(ev); } catch {}
  }

  function toggleJump(on) {
    if (jumpTimer) { clearInterval(jumpTimer); jumpTimer = null; }
    if (!on) {
      postCheat({ type: 'admin-cheat', key: 'Space', action: 'up' });
      pressSpace('keyup');
      return;
    }
    // touche maintenue : on n'envoie pas de keyup, Unity lit l'état de la touche
    const tick = () => {
      const frame = arenaFrame();
      if (!frame) return;
      try { frame.contentWindow.focus(); } catch {}
      postCheat({ type: 'admin-cheat', key: 'Space', action: 'down' });
      pressSpace('keydown');
    };
    tick();
    jumpTimer = setInterval(tick, 260);
  }

  async function open() {
    panel.classList.add('open');
    await refresh();
    if (state.data?.cheats?.infinityJump) toggleJump(true);
  }

  function close() {
    panel.classList.remove('open');
    if (jumpTimer) toggleJump(false);
  }

  panel.querySelectorAll('.tabs button').forEach((t) => t.addEventListener('click', () => {
    state.tab = t.dataset.tab;
    panel.querySelectorAll('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    render();
  }));

  panel.querySelector('#rs-admin-close').addEventListener('click', close);

  // ouvert uniquement par code : la barre « Code » émet cet évènement
  window.addEventListener('rs-admin-open', open);

  const mount = () => {
    document.body.appendChild(panel);
    if (sessionStorage.getItem('rs-admin-open') === '1') {
      sessionStorage.removeItem('rs-admin-open');
      open();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();

  window.rsAdmin = { open, close, refresh, toggleJump };
})();
