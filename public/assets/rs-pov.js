// POV en direct : l'écran de jeu d'un joueur, filmé par son navigateur et envoyé en direct
// (WebRTC, de navigateur à navigateur) aux spectateurs autorisés par le serveur :
//   * cup : tout le monde, seulement pendant la course du joueur ;
//   * 2v2 : quand tu es mort, tu regardes ton coéquipier encore en course.
(() => {
  if (window.__rsPov) return;
  window.__rsPov = true;

  const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  const live = () => window.rsLive || {};

  const css = document.createElement('style');
  css.textContent = `
  #rs-pov-live{position:fixed;top:104px;right:16px;z-index:2147483450;padding:6px 12px;border-radius:999px;background:rgba(193,18,31,.92);color:#fff;
    font:900 12px Nunito,Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);pointer-events:none}
  #rs-pov-mate{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483450;border:0;border-radius:999px;padding:12px 20px;
    font:900 15px Nunito,Arial,sans-serif;cursor:pointer;color:#06240f;background:#3ccf6e;box-shadow:0 8px 24px rgba(0,0,0,.35)}
  #rs-pov-view{position:fixed;inset:0;z-index:2147483550;background:rgba(8,10,16,.78);contain:strict;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px}
  #rs-pov-view .top{display:flex;align-items:center;gap:12px;width:min(960px,100%);color:#fff;font:900 16px Nunito,Arial,sans-serif}
  #rs-pov-view .top span{flex:1}
  #rs-pov-view button{border:0;background:rgba(255,255,255,.14);color:#fff;border-radius:999px;padding:8px 14px;font:900 13px Nunito,Arial,sans-serif;cursor:pointer}
  .rs-pov-tile{position:relative;width:100%;aspect-ratio:16/9;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.25)}
  #rs-pov-view .rs-pov-tile{width:min(960px,100%)}
  .rs-pov-tile video{width:100%;height:100%;object-fit:contain;background:transparent;display:block;transform:translateZ(0)}
  .rs-pov-tile .lbl{position:absolute;left:10px;top:10px;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font:900 13px Nunito,Arial,sans-serif}
  .rs-pov-tile .m{position:absolute;right:10px;top:10px;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.6);color:#ffcf33;font:900 15px Nunito,Arial,sans-serif}
  .rs-pov-tile .st{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:20px;color:#fff;font:900 16px Nunito,Arial,sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.5);background:transparent}
  .rs-pov-tile .st:empty{display:none}
  .rs-pov-tile .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#ff3b3b;margin-right:6px;vertical-align:1px}`;
  document.head.appendChild(css);

  async function api(path, body) {
    const r = await fetch('/api/stream/' + path, {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Erreur ' + r.status), { status: r.status });
    return data;
  }
  const iceDone = (pc, ms = 2500) => new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });

  /* ------------------------------------------------ côté joueur (diffusion) */
  const peers = new Map();
  window.rsPovPeers = peers; // session id -> RTCPeerConnection
  let cached = null;
  function gameStream() {
    if (cached && cached.rsCanvas && cached.rsCanvas.isConnected && cached.getVideoTracks().some((t) => t.readyState === 'live')) return cached;
    // l'iframe du jeu (pas celle des replays), visible de préférence
    const frames = [...document.querySelectorAll('iframe')].filter((f) => /arena\.html/.test(f.src || '') && !/viewer=1/.test(f.src || ''));
    frames.sort((a, b) => (b.getBoundingClientRect().width > 0) - (a.getBoundingClientRect().width > 0));
    let canvas = null;
    for (const f of frames) {
      try { canvas = f.contentDocument && f.contentDocument.querySelector('canvas'); } catch {}
      if (canvas) break;
    }
    if (!canvas || !canvas.captureStream) return null;
    cached = canvas.captureStream(24);
    cached.rsWidth = canvas.width || 1280;
    cached.rsCanvas = canvas;
    return cached;
  }
  function myId(m) { return m && m.players && m.players[0] && m.players[0].id; }
  function canBroadcast(m) {
    if (!m || m.status !== 'running' || !(m.cup || m.kind === '2v2')) return false;
    const me = myId(m);
    if (!me || (m.results && m.results[me])) return false;
    const now = Date.now() + ((m.serverNow || Date.now()) - Date.now());
    return now >= (m.started || 0) - 5000;
  }
  function closePeer(id) {
    const pc = peers.get(id);
    if (pc) { try { pc.close(); } catch {} peers.delete(id); }
  }
  function badge() {
    const n = [...peers.values()].filter((pc) => pc.connectionState === 'connected').length;
    let el = document.getElementById('rs-pov-live');
    if (!n) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'rs-pov-live'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.textContent = `🔴 En direct · ${n} spectateur${n > 1 ? 's' : ''}`;
  }
  async function answer(sess) {
    const stream = gameStream();
    if (!stream) return; // jeu pas prêt : le spectateur verra « indisponible »
    const pc = new RTCPeerConnection({ iceServers: ICE });
    peers.set(sess.id, pc);
    for (const t of stream.getVideoTracks()) {
      const sender = pc.addTrack(t, stream);
      try {
        const p = sender.getParameters();
        // fluidité d'abord : image réduite (≤ 640 px de large), 30 i/s, débit suffisant
        const down = Math.max(1, (stream.rsWidth || 1280) / 640);
        p.encodings = [{ ...(p.encodings && p.encodings[0]), maxBitrate: 1200000, maxFramerate: 24, scaleResolutionDownBy: down }];
        await sender.setParameters(p);
      } catch {}
    }
    pc.addEventListener('connectionstatechange', () => {
      if (['failed', 'closed'].includes(pc.connectionState)) closePeer(sess.id);
      badge();
    });
    await pc.setRemoteDescription({ type: 'offer', sdp: sess.offer });
    await pc.setLocalDescription(await pc.createAnswer());
    await iceDone(pc);
    await api('answer', { id: sess.id, answer: pc.localDescription.sdp }).catch(() => closePeer(sess.id));
  }
  let busy = false;
  async function streamerTick() {
    if (busy) return;
    const m = live().match;
    if (!canBroadcast(m)) {
      if (peers.size) { for (const id of [...peers.keys()]) closePeer(id); badge(); }
      return;
    }
    busy = true;
    try {
      const out = await api('inbox');
      const keep = new Set(out.live || []);
      for (const id of [...peers.keys()]) if (!keep.has(id) && !(out.pending || []).some((p) => p.id === id)) closePeer(id);
      for (const sess of out.pending || []) if (!peers.has(sess.id)) await answer(sess).catch(() => closePeer(sess.id));
    } catch {}
    busy = false;
    badge();
  }
  setInterval(streamerTick, 1500);

  /* ------------------------------------------------ côté spectateur ------- */
  // Regarde `target` dans `match` : affiche la vidéo dans `tile` (élément .rs-pov-tile).
  function watch(matchId, target, tile, onEnd) {
    const video = tile.querySelector('video');
    const st = tile.querySelector('.st');
    const say = (t) => { st.textContent = t; };
    let stopped = false, id = null, pc = null, timer = 0, remoteSet = false;
    const started = Date.now();
    const stop = (msg) => {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      try { pc && pc.close(); } catch {}
      if (video.srcObject) { video.srcObject.getTracks().forEach((t) => t.stop()); video.srcObject = null; }
      if (id) api('close', { id }).catch(() => {});
      say(msg || '');
      if (msg && onEnd) onEnd(msg);
    };
    (async () => {
      say('Connexion à l’écran du joueur…');
      try {
        pc = new RTCPeerConnection({ iceServers: ICE });
        pc.addTransceiver('video', { direction: 'recvonly' });
        video.rsPc = pc;
        pc.ontrack = (e) => {
          video.srcObject = e.streams[0] || new MediaStream([e.track]);
          video.play().catch(() => {});
          say('');
        };
        pc.addEventListener('connectionstatechange', () => {
          if (pc.connectionState === 'failed') say('La vidéo ne passe pas sur ce réseau.');
        });
        await pc.setLocalDescription(await pc.createOffer());
        await iceDone(pc);
        if (stopped) return;
        id = (await api('watch', { match: matchId, target, offer: pc.localDescription.sdp })).id;
      } catch (err) { stop(err.message); return; }
      const poll = async () => {
        if (stopped) return;
        try {
          const s = await api('poll', { id });
          if (s.status === 'closed') { stop(s.reason || 'Sa course est terminée'); return; }
          if (s.status === 'answered' && s.answer && !remoteSet) {
            remoteSet = true;
            await pc.setRemoteDescription({ type: 'answer', sdp: s.answer });
          }
          if (!remoteSet && Date.now() - started > 15000) { stop('Le joueur ne diffuse pas (site fermé ou jeu pas chargé).'); return; }
        } catch (err) { if (err.status === 404) { stop('Diffusion terminée'); return; } }
        timer = setTimeout(poll, remoteSet ? 2500 : 1000);
      };
      poll();
    })();
    return stop;
  }
  window.rsPov = { watch };

  /* ------------------------------------------------ 2v2 : regarder son coéquipier */
  let mateStop = null, mateId = null, mateRound = null;
  function mateTick() {
    const m = live().match;
    const me = myId(m);
    const mate = m && m.kind === '2v2' && m.status === 'running' && m.results && m.results[me] && Array.isArray(m.duo)
      ? m.duo.find((p) => p.mine && !p.me && !p.finished) : null;
    let btn = document.getElementById('rs-pov-mate');
    const view = document.getElementById('rs-pov-view');
    // nouvelle manche : la diffusion repart de zéro, on ferme la fenêtre
    if (view && mateRound && (!m || m.id !== mateRound)) { closeMate(); return; }
    if (view && mateId) {
      const d = m && m.duo && m.duo.find((p) => p.id === mateId);
      const mEl = view.querySelector('.m');
      if (d && mEl) mEl.textContent = Math.floor(d.meters || 0).toLocaleString() + ' m';
      if (!m || m.status !== 'running' || (d && d.finished)) {
        mateStop && mateStop(d && d.finished ? `${d.name} est tombé(e) à ${Math.floor(d.meters || 0).toLocaleString()} m` : 'Match terminé');
        mateStop = null;
        setTimeout(() => { if (!mateStop) closeMate(); }, 2500);
      }
    }
    if (!mate || view) { btn?.remove(); return; }
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'rs-pov-mate';
      btn.type = 'button';
      btn.addEventListener('click', () => openMate());
      document.body.appendChild(btn);
    }
    btn.dataset.id = mate.id;
    btn.dataset.name = mate.name;
    btn.textContent = `👁 Regarder ${mate.name}`;
  }
  function openMate() {
    const btn = document.getElementById('rs-pov-mate');
    const m = live().match;
    if (!btn || !m) return;
    mateId = btn.dataset.id;
    mateRound = m.id;
    btn.remove();
    const view = document.createElement('div');
    view.id = 'rs-pov-view';
    view.setAttribute('role', 'dialog');
    view.setAttribute('aria-label', 'Écran de ton coéquipier');
    view.innerHTML = `<div class="top"><span><span class="dot"></span>Écran de ${btn.dataset.name.replace(/[<>&]/g, '')} · en direct</span><button type="button">Fermer ✕</button></div>
      <div class="rs-pov-tile"><video autoplay playsinline muted></video><span class="lbl">${btn.dataset.name.replace(/[<>&]/g, '')}</span><span class="m"></span><div class="st"></div></div>`;
    view.querySelector('button').addEventListener('click', closeMate);
    document.body.appendChild(view);
    mateStop = watch(m.id, mateId, view.querySelector('.rs-pov-tile'));
  }
  function closeMate() {
    mateStop && mateStop();
    mateStop = null;
    mateId = null;
    mateRound = null;
    document.getElementById('rs-pov-view')?.remove();
  }
  setInterval(mateTick, 700);
})();

// Spectateur : plein écran + choix de la vue sur chaque vidéo (2v2 et Cup)
(() => {
  if (window.__rsPovTools) return;
  window.__rsPovTools = true;
  const VIEWS = [
    { name: 'Normal', css: 'none', origin: '50% 50%', fit: 'contain' },
    { name: 'Proche', css: 'scale(1.45)', origin: '50% 64%', fit: 'contain' },
    { name: 'Très proche', css: 'scale(1.9)', origin: '50% 72%', fit: 'contain' },
    { name: 'Plein cadre', css: 'none', origin: '50% 50%', fit: 'cover' },
  ];
  const st = document.createElement('style');
  st.textContent = `
  .rs-pov-tools{position:absolute;right:10px;bottom:10px;z-index:3;display:flex;gap:6px}
  .rs-pov-tools button{border:0;border-radius:999px;padding:7px 12px;background:rgba(0,0,0,.62);color:#fff;font:900 12px Nunito,Arial,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
  .rs-pov-tools button:hover{background:rgba(225,29,72,.85)}
  .rs-pov-tools svg{width:14px;height:14px}
  .rs-pov-tile video{transition:transform .35s ease}
  .rs-pov-tile:fullscreen{width:100vw!important;height:100vh!important;aspect-ratio:auto;border-radius:0;border:0;background:#000}
  .rs-pov-tile:-webkit-full-screen{width:100vw!important;height:100vh!important;aspect-ratio:auto;border-radius:0;border:0;background:#000}
  .rs-pov-tile:fullscreen .lbl,.rs-pov-tile:fullscreen .m{font-size:18px;padding:6px 14px}`;
  document.head.appendChild(st);
  const FS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8V3h5M12 3h5v5M17 12v5h-5M8 17H3v-5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CAM = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="5" width="11" height="10" rx="2" fill="none" stroke="#fff" stroke-width="2"/><path d="m13 9 5-3v8l-5-3" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  const isFull = (el) => (document.fullscreenElement || document.webkitFullscreenElement) === el;
  function full(tile) {
    const v = tile.querySelector('video');
    if (isFull(tile)) { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); return; }
    if (tile.requestFullscreen) tile.requestFullscreen().catch(() => v?.webkitEnterFullscreen?.());
    else if (tile.webkitRequestFullscreen) tile.webkitRequestFullscreen();
    else v?.webkitEnterFullscreen?.(); // iPhone : plein écran de la vidéo
  }
  function setView(tile, i) {
    const v = tile.querySelector('video'), b = tile.querySelector('.rs-pov-tools .cam span');
    const view = VIEWS[i % VIEWS.length];
    tile.dataset.view = String(i % VIEWS.length);
    if (v) { v.style.transform = view.css; v.style.transformOrigin = view.origin; v.style.objectFit = view.fit; }
    if (b) b.textContent = 'Vue : ' + view.name;
  }
  function equip(tile) {
    if (tile.querySelector('.rs-pov-tools')) return;
    const box = document.createElement('div');
    box.className = 'rs-pov-tools';
    box.innerHTML = `<button type="button" class="cam" aria-label="Changer la vue">${CAM}<span>Vue : Normal</span></button><button type="button" class="fs" aria-label="Plein écran">${FS}<span>Plein écran</span></button>`;
    box.querySelector('.cam').addEventListener('click', (e) => { e.stopPropagation(); setView(tile, Number(tile.dataset.view || 0) + 1); });
    box.querySelector('.fs').addEventListener('click', (e) => { e.stopPropagation(); full(tile); });
    tile.addEventListener('dblclick', () => full(tile));
    tile.appendChild(box);
    setView(tile, Number(localStorage.getItem('rs-pov-view') || 0));
    box.querySelector('.cam').addEventListener('click', () => { try { localStorage.setItem('rs-pov-view', tile.dataset.view); } catch {} });
  }
  const scan = () => document.querySelectorAll('.rs-pov-tile').forEach(equip);
  let t = 0;
  new MutationObserver(() => { if (!t) t = setTimeout(() => { t = 0; scan(); }, 150); }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
})();
