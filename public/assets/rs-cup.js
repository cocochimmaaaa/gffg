// Onglet « Cup » : réservé aux admins (comptes qui ont entré le code admin).
// Inscription des joueurs, arbre du tournoi, lancement simultané de chaque tour.
(() => {
  if (window.__rsCup) return;
  window.__rsCup = true;

  const css = document.createElement('style');
  css.textContent = `
  #rs-cup{position:fixed;inset:0;z-index:2147483500;background:rgba(10,4,6,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
    display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:18px 10px 40px;font-family:Nunito,Arial,sans-serif;color:#fff}
  #rs-cup .box{width:min(1180px,100%);background:linear-gradient(180deg,#24090d,#12070a);border:2px solid #7a1420;border-radius:22px;box-shadow:0 24px 60px rgba(0,0,0,.5);padding:16px 16px 20px}
  #rs-cup header{display:flex;align-items:center;gap:12px;margin-bottom:10px}
  #rs-cup h2{margin:0;font:900 24px Nunito,Arial,sans-serif;letter-spacing:.02em;flex:1}
  #rs-cup h2 small{display:block;font:800 12px Nunito,Arial,sans-serif;opacity:.65;letter-spacing:.06em;text-transform:uppercase}
  #rs-cup .x{border:0;background:rgba(255,255,255,.1);color:#fff;width:36px;height:36px;border-radius:50%;font:900 18px system-ui;cursor:pointer}
  #rs-cup .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0 14px}
  #rs-cup .btn{border:0;border-radius:999px;padding:10px 18px;font:900 14px Nunito,Arial,sans-serif;cursor:pointer;color:#fff;background:linear-gradient(180deg,#e3263a,#9b0f1d);box-shadow:0 4px 14px rgba(227,38,58,.35)}
  #rs-cup .btn.go{background:linear-gradient(180deg,#ffcf33,#f0a800);color:#3b2600;box-shadow:0 4px 14px rgba(255,190,0,.35);font-size:16px;padding:12px 22px}
  #rs-cup .btn.ghost{background:rgba(255,255,255,.08);box-shadow:none;border:1px solid rgba(255,255,255,.2)}
  #rs-cup .btn:disabled{opacity:.45;cursor:default}
  #rs-cup .msg{font:800 13px Nunito,Arial,sans-serif;opacity:.9}
  #rs-cup .msg.err{color:#ff8b94}
  #rs-cup .champ{margin:4px 0 14px;padding:14px;border-radius:16px;text-align:center;background:linear-gradient(90deg,rgba(255,207,51,.15),rgba(255,207,51,.3),rgba(255,207,51,.15));border:1px solid #ffcf33;font:900 20px Nunito,Arial,sans-serif}
  #rs-cup .tree{display:flex;gap:26px;overflow-x:auto;padding:6px 2px 12px}
  #rs-cup .col{display:flex;flex-direction:column;min-width:190px;flex:1}
  #rs-cup .col h3{margin:0 0 8px;font:900 12px Nunito,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-align:center;opacity:.8}
  #rs-cup .col h3 .live{color:#3ccf6e}
  #rs-cup .slots{display:flex;flex-direction:column;justify-content:space-around;flex:1;gap:10px}
  #rs-cup .duel{position:relative;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:12px;overflow:visible}
  #rs-cup .col:not(:last-child) .duel::after{content:"";position:absolute;right:-27px;top:50%;width:26px;border-top:2px solid rgba(255,255,255,.22)}
  #rs-cup .duel.playing{border-color:#3ccf6e;box-shadow:0 0 0 1px #3ccf6e inset}
  #rs-cup .p{display:flex;align-items:center;gap:6px;padding:7px 9px;font:800 13px Nunito,Arial,sans-serif;min-height:20px}
  #rs-cup .p + .p{border-top:1px solid rgba(255,255,255,.1)}
  #rs-cup .p .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #rs-cup .p .m{opacity:.8;font-size:12px;white-space:nowrap}
  #rs-cup .p.win{background:rgba(255,207,51,.18)}#rs-cup .p.win .n{color:#ffcf33}
  #rs-cup .p.lose{opacity:.45}
  #rs-cup .p.tbd .n{opacity:.4;font-style:italic}
  #rs-cup .p .f{border:0;border-radius:999px;padding:2px 8px;font:900 11px Nunito,Arial,sans-serif;cursor:pointer;background:rgba(255,255,255,.12);color:#fff}
  #rs-cup .how{font:800 10px Nunito,Arial,sans-serif;opacity:.6;padding:0 9px 5px}
  #rs-cup .champcol{justify-content:center;align-items:center;text-align:center;font:900 15px Nunito,Arial,sans-serif;color:#ffcf33;min-width:140px}
  #rs-cup form .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin:10px 0 14px}
  #rs-cup form .pair{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.05);border-radius:12px;padding:6px 8px}
  #rs-cup form .pair b{font:900 11px Nunito,Arial,sans-serif;opacity:.6;width:52px}
  #rs-cup input,#rs-cup select{box-sizing:border-box;border-radius:10px;border:1px solid rgba(255,255,255,.22);background:rgba(0,0,0,.35);color:#fff;padding:8px 10px;font:800 13px Nunito,Arial,sans-serif;min-width:0}
  #rs-cup form .pair input{flex:1;width:0}
  #rs-cup form .pair i{opacity:.5;font-style:normal;font-weight:900;font-size:11px}
  .rs-cup-nav{position:relative}
  #rs-cup .watchbtn{border:0;border-radius:999px;padding:4px 10px;margin:0 9px 7px;font:900 11px Nunito,Arial,sans-serif;cursor:pointer;background:#3ccf6e;color:#06240f}
  #rs-cup .race{margin:8px 0 6px;padding:16px;border-radius:18px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.12)}
  #rs-cup .race h3{margin:0 0 4px;font:900 20px Nunito,Arial,sans-serif;text-align:center}
  #rs-cup .race .sub{text-align:center;font:800 13px Nunito,Arial,sans-serif;opacity:.8;margin-bottom:14px;min-height:18px}
  #rs-cup .povs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  @media (max-width:700px){#rs-cup .povs{grid-template-columns:1fr}}
  #rs-cup .rs-pov-tile.win{box-shadow:0 0 0 3px #ffcf33}
  #rs-cup .p .w{min-width:20px;height:20px;border-radius:6px;display:inline-grid;place-items:center;background:rgba(255,255,255,.14);font:900 12px Nunito,Arial,sans-serif;margin-left:6px}
  #rs-cup .p.win .w{background:#ffcf33;color:#2a1a00}
  #rs-cup .rs-pov-tile.dead video{filter:grayscale(1) brightness(.6)}
  #rs-cup .rs-pov-tile .lbl,#rs-cup .rs-pov-tile .m{z-index:2}
  #rs-cup .viewer{font:800 12px Nunito,Arial,sans-serif;opacity:.7;text-align:center;margin-top:6px}
  `;
  document.head.appendChild(css);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = (n) => Math.floor(Math.max(0, Number(n) || 0)).toLocaleString();
  const state = { open: false, cup: null, msg: '', err: false, busy: false, size: 16, draft: null, admin: false, timer: 0, publicCup: null, watch: null };

  async function api(path, body) {
    const r = await fetch('/api/admin/' + path, {
      method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Erreur ' + r.status);
    return data;
  }

  /* ------------------------------------------------ bouton dans le menu ---- */
  async function checkAdmin() {
    try {
      const r = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' });
      const me = r.ok ? await r.json() : null;
      state.admin = me?.role === 'admin';
    } catch { state.admin = false; }
    navButton();
  }
  function navButton() {
    const nav = [...document.querySelectorAll('nav')].find((n) => [...n.querySelectorAll('button')].some((b) => /Tournaments/i.test(b.textContent)));
    let btn = document.getElementById('rs-cup-nav');
    if (!(state.admin || state.publicCup) || !nav) { btn?.remove(); return; }
    if (btn && btn.parentElement === nav) return;
    const ref = [...nav.querySelectorAll('button')].find((b) => /Tournaments/i.test(b.textContent));
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'rs-cup-nav';
    btn.className = (ref.className || '') + ' rs-cup-nav';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg><span>Cup</span>';
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); open(); });
    ref.after(btn);
  }
  setInterval(navButton, 1500);
  setInterval(checkAdmin, 20000);
  addEventListener('rs-admin-open', () => setTimeout(checkAdmin, 400));
  addEventListener('focus', checkAdmin);
  checkAdmin();
  // tout le monde voit le bouton Cup quand une cup est prévue, en cours ou vient de finir
  async function checkPublic() {
    if (document.hidden && !state.open) return;
    try {
      const r = await fetch('/api/cup', { credentials: 'same-origin', cache: 'no-store' });
      state.publicCup = r.ok ? (await r.json()).cup : null;
    } catch {}
    navButton();
  }
  checkPublic();
  setInterval(checkPublic, 15000);

  /* ------------------------------------------------------- panneau ------ */
  function open() {
    state.open = true;
    state.msg = '';
    render();
    refresh();
    clearInterval(state.timer);
    state.timer = setInterval(() => { if (state.open && !state.busy) refresh(); }, 1200);
  }
  function close() {
    state.open = false;
    state.watch = null;
    stopAllPov();
    clearInterval(state.timer);
    document.getElementById('rs-cup')?.remove();
  }
  async function refresh() {
    try {
      if (state.admin) state.cup = (await api('cup')).cup;
      else {
        const r = await fetch('/api/cup', { credentials: 'same-origin', cache: 'no-store' });
        state.cup = (await r.json()).cup;
      }
      state.serverSkew = state.cup && state.cup.serverNow ? state.cup.serverNow - Date.now() : 0;
    } catch (err) {
      state.msg = err.message; state.err = true;
    }
    render();
  }
  async function act(path, body, okMsg) {
    state.busy = true; render();
    try {
      const out = await api(path, body || {});
      state.cup = out.cup;
      state.msg = okMsg; state.err = false; state.msgAt = Date.now();
      if (path === 'cup/create') state.draft = null;
    } catch (err) {
      state.msg = err.message; state.err = true;
    }
    state.busy = false;
    render();
  }

  function formHtml(prev) {
    const n = state.size;
    const names = state.draft && state.draft.length === n ? state.draft : Array.from({ length: n }, (_, i) => (prev && prev[i]) || '');
    state.draft = names;
    const pairs = [];
    for (let i = 0; i < n; i += 2) {
      pairs.push(`<div class="pair"><b>Duel ${i / 2 + 1}</b><input data-i="${i}" maxlength="24" placeholder="Joueur ${i + 1}" value="${esc(names[i])}" autocomplete="off"><i>VS</i><input data-i="${i + 1}" maxlength="24" placeholder="Joueur ${i + 2}" value="${esc(names[i + 1])}" autocomplete="off"></div>`);
    }
    return `<form id="rs-cup-form" autocomplete="off">
      <div class="bar">
        <input id="rs-cup-name" maxlength="60" placeholder="Nom de la cup" value="${esc(state.draftName || 'Cup du soir')}" style="flex:1;min-width:180px">
        <select id="rs-cup-size" aria-label="Nombre de joueurs">${[16, 8, 4, 2].map((v) => `<option value="${v}"${v === n ? ' selected' : ''}>${v} joueurs</option>`).join('')}</select>
      </div>
      <div class="msg">Inscris les pseudos exacts des joueurs (comptes existants). Les duels se jouent dans cet ordre.</div>
      <div class="grid">${pairs.join('')}</div>
      <div class="bar"><button class="btn go" type="submit"${state.busy ? ' disabled' : ''}>Créer la cup</button></div>
    </form>`;
  }

  function treeHtml(c) {
    const cols = c.rounds.map((r) => {
      const playing = r.launched && !r.done;
      const duels = r.matches.map((m) => {
        const decided = !!m.winner;
        const live = r.launched && !decided && m.matchId;
        const row = (p) => {
          if (!p) return '<div class="p tbd"><span class="n">À venir</span></div>';
          const win = decided && m.winner === p.id, lose = decided && m.winner !== p.id;
          const meters = r.launched && m.matchId ? `<span class="w" title="Manches gagnées">${p.wins || 0}</span>` + (!decided && p.meters != null ? `<span class="m">${fmt(p.meters)} m${p.finished ? ' ✝' : ''}</span>` : '') : '';
          const force = state.admin && live && c.status === 'running' ? `<button type="button" class="f" data-win="${p.id}" data-round="${r.round}" data-idx="${m.idx}" title="Faire gagner ${esc(p.name)}">Gagne</button>` : '';
          return `<div class="p${win ? ' win' : ''}${lose ? ' lose' : ''}"><span class="n">${win ? '🏆 ' : ''}${esc(p.name)}</span>${meters}${force}</div>`;
        };
        const how = m.decidedBy === 'tirage' ? 'égalité · tirage au sort' : m.decidedBy === 'admin' ? 'décidé par un admin' : live && m.roundNumber ? `Manche ${m.roundNumber} · premier à 3` : '';
        const watch = live ? `<button type="button" class="watchbtn" data-watch="${r.round}:${m.idx}">👁 Regarder</button>` : '';
        return `<div class="duel${live ? ' playing' : ''}">${row(m.p1)}${row(m.p2)}${how ? `<div class="how">${how}</div>` : ''}${watch}</div>`;
      }).join('');
      return `<div class="col"><h3>${esc(r.label)}${playing ? ' · <span class="live">en cours</span>' : r.done ? ' ✓' : ''}</h3><div class="slots">${duels}</div></div>`;
    }).join('');
    const champ = `<div class="col champcol"><h3>Vainqueur</h3><div>${c.champion ? '🏆<br>' + esc(c.champion.name) : '?'}</div></div>`;
    return `<div class="tree">${cols}${champ}</div>`;
  }

  function render() {
    if (!state.open) return;
    let root = document.getElementById('rs-cup');
    if (!root) {
      root = document.createElement('div');
      root.id = 'rs-cup';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', 'Cup');
      root.addEventListener('click', onClick);
      root.addEventListener('submit', onSubmit);
      root.addEventListener('input', onInput);
      root.addEventListener('change', onChange);
      document.body.appendChild(root);
    }
    const c = state.cup;
    const active = c && (c.status === 'draft' || c.status === 'running');
    let body = '';
    if (state.watch && c) {
      body = watchHtml(c);
    } else if (!state.admin && (!c || c.status === 'cancelled')) {
      body = '<div class="msg">Aucune cup en ce moment. Reviens quand un admin en lance une !</div>';
    } else if (!state.admin) {
      const current = c.rounds[c.currentRound - 1];
      const info = c.status === 'draft' ? 'La cup va bientôt commencer.' : c.status === 'complete' ? '' : current && !current.done ? current.label + ' en cours : clique sur « 👁 Regarder » pour voir l’écran des deux joueurs en direct.' : 'Prochain tour bientôt…';
      body = (c.status === 'complete' && c.champion ? `<div class="champ">🏆 ${esc(c.champion.name)} remporte « ${esc(c.name)} » !</div>` : '')
        + (info ? `<div class="bar"><span class="msg">${esc(info)}</span></div>` : '') + treeHtml(c);
    } else if (!c || state.creating || c.status === 'cancelled') {
      body = formHtml(state.prevNames);
    } else {
      const next = c.rounds[c.currentRound];
      const current = c.rounds[c.currentRound - 1];
      let bar = '';
      if (active) {
        const label = next ? 'Lancer : ' + next.label : '';
        const canLaunch = next && next.ready && (!current || current.done);
        bar += next ? `<button type="button" class="btn go" data-act="launch"${canLaunch && !state.busy ? '' : ' disabled'}>▶ ${esc(label)}</button>` : '';
        if (current && !current.done) bar += `<span class="msg">${esc(current.label)} en cours… les gagnants se qualifient automatiquement.</span>`;
        else if (next && canLaunch) bar += `<span class="msg">Les ${next.matches.length * 2} joueurs doivent avoir le site ouvert : la partie démarre 20 s après le lancement, pour tout le monde en même temps.</span>`;
        bar += `<button type="button" class="btn ghost" data-act="cancel"${state.busy ? ' disabled' : ''}>Annuler la cup</button>`;
        if (c.status === 'draft') bar += `<button type="button" class="btn ghost" data-act="edit">Modifier les joueurs</button>`;
      } else {
        bar += `<button type="button" class="btn" data-act="new">Nouvelle cup</button>`;
      }
      body = (c.status === 'complete' && c.champion ? `<div class="champ">🏆 ${esc(c.champion.name)} remporte « ${esc(c.name)} » !</div>` : '')
        + `<div class="bar">${bar}</div>` + treeHtml(c);
    }
    const title = c && (!state.creating || !state.admin) && c.status !== 'cancelled' ? `<small>Cup · ${c.size} joueurs · ${c.status === 'draft' ? 'pas encore lancée' : c.status === 'running' ? 'en cours' : 'terminée'}</small>${esc(c.name)}` : '<small>Cup</small>Nouvelle cup';
    if (state.msg && !state.err && state.msgAt && Date.now() - state.msgAt > 12000) state.msg = '';
    const html = `<div class="box"><header><h2>${title}</h2><button type="button" class="x" data-act="close" aria-label="Fermer">✕</button></header>`
      + (state.msg ? `<div class="msg${state.err ? ' err' : ''}" role="status">${esc(state.msg)}</div>` : '') + body + '</div>';
    // ne pas effacer ce que l'admin est en train de taper
    if (root.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const shell = state.watch && root.querySelector(`.povduel[data-key="${state.watch.round}:${state.watch.idx}"]`);
    if (shell) {
      const box = root.querySelector('.box');
      let msgEl = box.querySelector(':scope > .msg');
      if (state.msg) { if (!msgEl) { msgEl = document.createElement('div'); box.insertBefore(msgEl, box.children[1]); } msgEl.className = 'msg' + (state.err ? ' err' : ''); msgEl.textContent = state.msg; }
      else msgEl?.remove();
    } else {
      if (!state.watch) stopAllPov();
      if (root.innerHTML !== html) root.innerHTML = html;
    }
    if (state.watch) updateWatch();
  }

  /* ------------------------------------------- regarder un duel en direct -- */
  function watchedDuel(c) {
    if (!state.watch || !c) return null;
    const r = c.rounds.find((x) => x.round === state.watch.round);
    const m = r && r.matches.find((x) => x.idx === state.watch.idx);
    return m ? { r, m } : null;
  }
  function watchHtml(c) {
    const w = watchedDuel(c);
    if (!w) return '<div class="msg">Duel introuvable.</div><div class="bar"><button type="button" class="btn ghost" data-act="back">← Retour à l’arbre</button></div>';
    const { r, m } = w;
    const tile = (p, k) => `<div class="rs-pov-tile" id="rs-pov-${k}"><video autoplay playsinline muted></video><span class="lbl">${esc(p ? p.name : '?')}</span><span class="m">0 m</span><div class="st"></div></div>`;
    return `<div class="povduel" data-key="${r.round}:${m.idx}"><div class="bar"><button type="button" class="btn ghost" data-act="back">← Retour à l’arbre</button></div>
      <div class="race"><h3>${esc(r.label)} · Duel ${m.idx + 1}</h3><div class="sub" id="rs-race-sub"></div>
      <div class="povs">${tile(m.p1, 'a')}${tile(m.p2, 'b')}</div>
      <div class="viewer">Écrans des joueurs en direct, seulement pendant leur course · le plus loin gagne</div></div></div>`;
  }
  // une connexion vidéo par joueur regardé, coupée dès que sa course se termine
  function stopPov(k) {
    const p = state.pov && state.pov[k];
    if (p && p.stop) p.stop(p.msg);
    if (state.pov) delete state.pov[k];
  }
  function stopAllPov() { stopPov('a'); stopPov('b'); state.pov = null; }
  function updateWatch() {
    const w = watchedDuel(state.cup);
    if (!w) { stopAllPov(); return; }
    const { m } = w;
    const a = m.p1 || {}, b = m.p2 || {};
    const ma = Number(a.meters) || 0, mb = Number(b.meters) || 0;
    const now = Date.now() + (state.serverSkew || 0);
    const decided = !!m.winner;
    const startsIn = m.started ? Math.ceil((m.started - now) / 1000) : 0;
    const key = `${m.matchId}`;
    if (!state.pov || state.pov.key !== key) { stopAllPov(); state.pov = { key }; }
    const set = (k, p, meters) => {
      const el = document.getElementById('rs-pov-' + k);
      if (!el) return;
      el.querySelector('.m').textContent = fmt(meters) + ' m';
      el.classList.toggle('dead', !!p.finished && !decided);
      el.classList.toggle('win', decided && m.winner === p.id);
      const st = el.querySelector('.st');
      const running = m.matchId && m.matchStatus === 'running' && !p.finished && !decided && p.id;
      const cur = state.pov[k];
      if (running && startsIn <= 3) {
        // pas encore connecté, ou la vidéo a été coupée (nouvel essai toutes les 8 s)
        if (!cur || (cur.ended && Date.now() - cur.ended > 8000)) {
          if (cur && cur.stop) cur.stop();
          const entry = { id: p.id };
          state.pov[k] = entry;
          if (window.rsPov) {
            const stop = window.rsPov.watch(m.matchId, p.id, el, () => { entry.ended = Date.now(); });
            entry.stop = (msg) => stop(msg);
          } else st.textContent = 'Vidéo indisponible';
        }
      } else {
        if (cur) stopPov(k);
        st.textContent = decided ? (m.winner === p.id ? '🏆 Qualifié(e)' : `Éliminé(e) · ${fmt(meters)} m`)
          : p.finished ? `✝ Tombé(e) à ${fmt(meters)} m` : startsIn > 0 ? `Départ dans ${startsIn} s…` : m.matchStatus === 'running' ? 'Connexion…' : 'En attente';
      }
    };
    set('a', a, ma);
    set('b', b, mb);
    const sub = document.getElementById('rs-race-sub');
    if (sub) {
      let t;
      if (decided) t = `🏆 ${m.winnerName || ''} passe au tour suivant${m.decidedBy === 'tirage' ? ' (tirage au sort)' : m.decidedBy === 'admin' ? ' (décision admin)' : ''}`;
      else if (startsIn > 0) t = `Départ dans ${startsIn} s…`;
      else if (a.finished && !b.finished) t = `${a.name} est tombé(e) à ${fmt(ma)} m : ${b.name} doit le dépasser !`;
      else if (b.finished && !a.finished) t = `${b.name} est tombé(e) à ${fmt(mb)} m : ${a.name} doit le dépasser !`;
      else t = ma === mb ? 'Égalité parfaite…' : `${ma > mb ? a.name : b.name} mène de ${fmt(Math.abs(ma - mb))} m`;
      if (!decided && m.roundNumber) t = `Manche ${m.roundNumber} · ${a.name} ${a.wins || 0} – ${b.wins || 0} ${b.name} · ` + t;
      sub.textContent = t;
    }
  }

  function onInput(e) {
    const i = e.target.dataset?.i;
    if (i != null && state.draft) state.draft[Number(i)] = e.target.value;
    if (e.target.id === 'rs-cup-name') state.draftName = e.target.value;
  }
  function onChange(e) {
    if (e.target.id === 'rs-cup-size') {
      const keep = state.draft || [];
      state.size = Number(e.target.value);
      state.draft = Array.from({ length: state.size }, (_, k) => keep[k] || '');
      render();
    }
  }
  function onSubmit(e) {
    e.preventDefault();
    const names = (state.draft || []).map((x) => x.trim());
    if (names.some((x) => !x)) { state.msg = 'Remplis les ' + state.size + ' pseudos.'; state.err = true; render(); return; }
    state.creating = false;
    act('cup/create', { name: state.draftName || 'Cup du soir', players: names }, 'Cup créée. Vérifie l’arbre puis lance le premier tour.');
  }
  function onClick(e) {
    if (e.target.id === 'rs-cup') { close(); return; }
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const a = b.dataset.act;
    if (b.dataset.watch) {
      const [round, idx] = b.dataset.watch.split(':').map(Number);
      state.watch = { round, idx };
      render();
      return;
    }
    if (a === 'back') { state.watch = null; stopAllPov(); render(); return; }
    if (a === 'close') close();
    else if (a === 'launch') {
      const next = state.cup.rounds[state.cup.currentRound];
      if (confirm(`Lancer « ${next.label} » pour ${next.matches.length * 2} joueurs en même temps ?`)) act('cup/launch', {}, next.label + ' lancé(e)s : départ dans 20 secondes !');
    } else if (a === 'cancel') {
      if (confirm('Annuler la cup ? Les parties en cours seront arrêtées.')) act('cup/cancel', {}, 'Cup annulée.');
    } else if (a === 'edit' || a === 'new') {
      const c = state.cup;
      state.prevNames = a === 'edit' && c ? c.rounds[0].matches.flatMap((m) => [m.p1?.name || '', m.p2?.name || '']) : null;
      state.size = a === 'edit' && c ? c.size : 16;
      state.draft = null;
      state.draftName = a === 'edit' && c ? c.name : 'Cup du soir';
      state.creating = true;
      state.msg = '';
      render();
    } else if (b.dataset.win) {
      const name = b.closest('.p').querySelector('.n').textContent;
      if (confirm(`Faire gagner ${name} ce duel (sa partie s'arrête) ?`)) {
        act('cup/winner', { round: Number(b.dataset.round), idx: Number(b.dataset.idx), winner: b.dataset.win }, name + ' qualifié(e).');
      }
    }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.open) close(); });
})();
