// Temps réel de Ranked Surfers sans serveur WebSocket.
// Le site ouvre ws://…/ws pour recevoir « match trouvé » et la distance de l'adversaire,
// mais l'hébergement n'a pas de WebSocket : sans ce fichier, tout passait par un sondage
// toutes les 10 s (match lancé en retard, mètres de l'adversaire figés).
// Ici on remplace ce socket par un équivalent HTTP : sondage rapide pendant un match,
// envoi de la distance locale environ 2 fois par seconde.
(() => {
  if (window.__rsLive) return;
  window.__rsLive = true;

  const NativeWS = window.WebSocket;
  const sockets = new Set();
  const ACTIVE = ['ready', 'running'];
  const FAST_MS = 500;
  const QUEUE_MS = 1500;
  const IDLE_MS = 6000;

  const hub = {
    match: null, // dernier match vu (ready/running/terminé)
    signature: '',
    scores: {}, // playerId -> sequence déjà transmise
    queued: false,
    timer: 0,
    busy: false,
    local: { matchId: null, meters: 0, sentMeters: -1, at: 0, inflight: false, armed: false, runStartAt: 0 },
    skew: 0,
  };

  const api = async (path, method = 'GET', body) => {
    const res = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'HTTP ' + res.status), { status: res.status, data });
    return data;
  };

  const emit = (payload) => {
    const data = JSON.stringify(payload);
    for (const s of sockets) s._dispatch('message', { data });
  };

  // ce qui change vraiment pour l'interface (pas l'horloge ni la télémétrie)
  const signatureOf = (m) =>
    m ? JSON.stringify([m.id, m.status, m.ready, m.results, m.winner, m.started, m.blitz, m.modeVote, (m.chat || []).length, m.deltas]) : '';

  function seeMatch(m) {
    if (!m || typeof m !== 'object' || !m.id) return;
    const sig = signatureOf(m);
    if (sig !== hub.signature) {
      hub.signature = sig;
      emit({ type: 'match', match: m });
    }
    if (Number.isFinite(m.serverNow)) hub.skew = m.serverNow - Date.now();
    try { document.body && document.body.classList.toggle('rs-in-run', m.status === 'running' && !(m.results && m.players && m.players[0] && m.results[m.players[0].id])); } catch {}
    if (hub.match?.id !== m.id) hub.scores = {};
    // manche terminée (l'autre est mort et tu menais, ou tout le monde est tombé) : ta course s'arrête
    // tout de suite et tu reviens à l'écran de la manche, au lieu de continuer à courir pour rien
    const prev = hub.match;
    if (prev && prev.id !== m.id && prev.status === 'running' && m.status === 'running'
        && (m.seriesId || m.id) === (prev.seriesId || prev.id)
        && Number.isFinite(m.started) && m.started - (Date.now() + (hub.skew || 0)) > 1500) {
      try {
        const f = [...document.querySelectorAll('iframe')].find((x) => /arena\.html/.test(x.src || ''));
        f?.contentWindow?.postMessage({ source: 'ranked-site', type: 'leave' }, location.origin);
      } catch {}
    }
    hub.match = m;
    window.dispatchEvent(new CustomEvent('rs-live-update'));
    if (m.status === 'running') {
      for (const t of m.telemetry || []) {
        if (!t || !Number.isFinite(t.meters) || !Number.isInteger(t.sequence)) continue;
        if (t.sequence <= (hub.scores[t.id] || 0)) continue;
        hub.scores[t.id] = t.sequence;
        emit({ type: 'score', matchId: m.id, playerId: t.id, meters: t.meters, sequence: t.sequence });
      }
    }
  }

  async function tick() {
    if (hub.busy) return schedule();
    hub.busy = true;
    try {
      const q = await api('/queue');
      hub.queued = !!q.queued;
      hub.queue = q;
      window.dispatchEvent(new CustomEvent('rs-live-update'));
      if (q.match) seeMatch(q.match);
      else if (hub.match && ACTIVE.includes(hub.match.status)) {
        // le match n'est plus actif : on récupère le résultat final
        const m = await api('/matches/' + encodeURIComponent(hub.match.id)).catch(() => null);
        if (m) seeMatch(m);
      }
    } catch (err) {
      if (err.status === 401) hub.match = null;
    } finally {
      hub.busy = false;
      schedule();
    }
  }

  function schedule() {
    clearTimeout(hub.timer);
    if (!sockets.size) return;
    const inMatch = hub.match && ACTIVE.includes(hub.match.status);
    const ms = inMatch ? FAST_MS : hub.queued ? QUEUE_MS : document.hidden ? IDLE_MS * 2 : IDLE_MS;
    hub.timer = setTimeout(tick, ms);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sockets.size) tick(); });

  // après « Find match », « Accept », etc. on resonde tout de suite au lieu d'attendre le prochain tour
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    // mode 2v2 choisi : la recherche lancée par le site part dans la file 2v2
    try {
      const u = typeof input === 'string' ? input : input && input.url;
      const meth = String((init && init.method) || 'GET').toUpperCase();
      if (window.rsTeamMode === '2v2' && meth === 'POST' && /\/api\/queue(\?|$)/.test(u || '') && init && typeof init.body === 'string') {
        const b = JSON.parse(init.body || '{}');
        if (!b.leave) init = { ...init, body: JSON.stringify({ ...b, mode: '2v2' }) };
      }
    } catch {}
    // « finish » d'une course qui n'est pas celle de la manche en cours : on ne l'envoie pas
    try {
      const u = typeof input === 'string' ? input : input && input.url;
      const meth = String((init && init.method) || 'GET').toUpperCase();
      const fm = meth === 'POST' && /\/api\/matches\/([^/?]+)\/finish/.exec(u || '');
      if (fm) {
        let reason = '';
        try { reason = String(JSON.parse((init && init.body) || '{}').reason || ''); } catch {}
        const m = hub.match, id = decodeURIComponent(fm[1]);
        const quit = /^(quit|forfeit|leave)$/.test(reason);
        if (!quit && m && m.id === id && m.status === 'running' && !window.rsRoundArmed(id)
            && !(Number.isFinite(m.started) && serverNow() > m.started + 4000)) {
          console.info('[rs-live] finish ignoré : la course de cette manche n\'a pas commencé');
          return nativeFetch('/api/matches/' + fm[1], { credentials: 'same-origin' });
        }
      }
    } catch {}
    const p = nativeFetch(input, init);
    try {
      const url = typeof input === 'string' ? input : input && input.url;
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method !== 'GET' && /\/api\/(queue|matches\/[^/]+\/(ready|accept|decline|mode-vote|finish|forfeit))/.test(url || '')) {
        p.then(() => { if (sockets.size) { clearTimeout(hub.timer); hub.timer = setTimeout(tick, 250); } }, () => {});
      }
    } catch {}
    return p;
  };

  // distance locale -> serveur (l'adversaire la voit en direct)
  // Une manche n'écoute la distance du jeu qu'une fois SA course lancée : avant, ce sont les restes
  // de la course d'avant (100 m affichés au départ, manche finie avant d'avoir joué).
  const serverNow = () => Date.now() + (hub.skew || 0);
  function roundOf(m) {
    const L = hub.local;
    if (L.matchId !== m.id) Object.assign(L, { matchId: m.id, meters: 0, sentMeters: -1, at: 0, armed: false });
    return L;
  }
  function started(m) { return !Number.isFinite(m.started) || serverNow() >= m.started - 250; }
  function runStarted() {
    hub.local.runStartAt = Date.now();
    const m = hub.match;
    if (m && m.status === 'running') {
      const L = roundOf(m);
      if (started(m) || (Number.isFinite(m.started) && m.started - serverNow() < 6000)) Object.assign(L, { armed: true, meters: 0 });
    }
  }
  function localProgress(meters) {
    const m = hub.match;
    if (!m || m.status !== 'running' || !Number.isFinite(meters)) return;
    const L = roundOf(m);
    if (!started(m)) return;
    if (!L.armed) {
      // pas encore vu le départ : on attend que le compteur du jeu reparte de presque 0
      // (ou une distance plausible depuis le départ de la manche : page rechargée en pleine course)
      const since = Number.isFinite(m.started) ? (serverNow() - m.started) / 1000 : 0;
      if (meters > 25 && !(since > 2 && meters <= since * 40 + 25)) return;
      L.armed = true; if (meters <= 25) L.meters = 0;
    }
    if (meters > L.meters) L.meters = meters;
    flushProgress();
  }
  window.rsRoundArmed = (id) => { const m = hub.match, L = hub.local; return !!(m && L.matchId === (id || m.id) && L.armed && started(m)); };
  async function flushProgress() {
    const L = hub.local;
    const now = Date.now();
    if (L.inflight || Math.floor(L.meters) <= L.sentMeters || now - L.at < 300 || !L.matchId || !L.armed) return;
    L.inflight = true;
    L.at = now;
    const meters = Math.floor(L.meters);
    try {
      const m = await api('/matches/' + encodeURIComponent(L.matchId) + '/progress', 'POST', { meters });
      L.sentMeters = meters;
      if (m && m.id) seeMatch(m);
    } catch {}
    finally { L.inflight = false; }
  }
  setInterval(flushProgress, 300);

  // skin choisi dans le jeu -> compte (les autres joueurs voient ton personnage)
  let skinTimer = 0;
  let lastSkin = null;
  function saveSkin(skin) {
    if (skin === lastSkin) return;
    lastSkin = skin;
    clearTimeout(skinTimer);
    skinTimer = setTimeout(() => {
      nativeFetch('/api/shop/skin', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ skin }) })
        .catch(() => { lastSkin = null; });
    }, 600);
  }

  // le jeu parle au site par un MessageChannel : on lit la distance au passage
  const NativeMC = window.MessageChannel;
  const portDesc = window.MessagePort && Object.getOwnPropertyDescriptor(MessagePort.prototype, 'onmessage');
  if (NativeMC && portDesc && portDesc.set) {
    const tap = (ev) => {
      try {
        const d = ev.data;
        if (!d || d.source !== 'ranked-game') return;
        const e = d.event || d;
        if (e.type === 'skin-selected' && Number.isInteger(e.skin)) saveSkin(e.skin);
        else if (e.type === 'run-start') runStarted();
        else if (e.type === 'run-hud' && Number.isFinite(e.meters)) localProgress(e.meters);
        else if (e.type === 'frame' && Number.isFinite(e.m)) localProgress(e.m);
      } catch {}
    };
    window.MessageChannel = function MessageChannel() {
      const ch = new NativeMC();
      const port = ch.port1;
      let handler = null;
      Object.defineProperty(port, 'onmessage', {
        configurable: true,
        get: () => handler,
        set(fn) {
          handler = fn;
          portDesc.set.call(port, typeof fn === 'function' ? function (ev) { tap(ev); return fn.call(this, ev); } : fn);
        },
      });
      return ch;
    };
    window.MessageChannel.prototype = NativeMC.prototype;
  }

  class LiveSocket extends EventTarget {
    constructor(url) {
      super();
      this.url = String(url);
      this.readyState = 0;
      this.protocol = '';
      this.extensions = '';
      this.bufferedAmount = 0;
      this.binaryType = 'blob';
      this.onopen = this.onmessage = this.onclose = this.onerror = null;
      sockets.add(this);
      setTimeout(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this._dispatch('open', {});
        tick();
      }, 0);
    }
    _dispatch(type, init) {
      if (this.readyState === 3 && type !== 'close') return;
      const ev = type === 'message' ? new MessageEvent('message', init) : type === 'close' ? new CloseEvent('close', init) : new Event(type);
      const h = this['on' + type];
      try { if (typeof h === 'function') h.call(this, ev); } catch (e) { console.error(e); }
      this.dispatchEvent(ev);
    }
    send(raw) {
      if (this.readyState !== 1) throw new DOMException('Socket is not open', 'InvalidStateError');
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (msg && msg.type === 'run-start') { runStarted(); return; }
      if (!msg || !msg.matchId) return;
      const id = encodeURIComponent(msg.matchId);
      if (msg.type === 'progress' && msg.frame) {
        localProgress(Number(msg.frame.m));
      } else if (msg.type === 'telemetry' && msg.requestId) {
        api('/matches/' + id + '/telemetry', 'POST', { frames: msg.frames, token: msg.token })
          .then((result) => {
            if (result && result.match) seeMatch(result.match);
            this._dispatch('message', { data: JSON.stringify({ type: 'ack', requestId: msg.requestId, result }) });
          })
          .catch((err) => {
            this._dispatch('message', {
              data: JSON.stringify({ type: 'ack', requestId: msg.requestId, error: err.message, status: err.status || 500 }),
            });
          });
      }
      else if (msg.type === 'run-start') runStarted();
      // input : rien à faire côté serveur
    }
    close() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      sockets.delete(this);
      if (!sockets.size) clearTimeout(hub.timer);
      this._dispatch('close', { code: 1000, wasClean: true });
    }
  }
  window.rsLive = { get match() { return hub.match; }, get queue() { return hub.queue; }, get skew() { return hub.skew; }, refresh: () => tick() };
  LiveSocket.CONNECTING = 0; LiveSocket.OPEN = 1; LiveSocket.CLOSING = 2; LiveSocket.CLOSED = 3;

  window.WebSocket = function WebSocket(url, protocols) {
    let u;
    try { u = new URL(url, location.href); } catch { return new NativeWS(url, protocols); }
    if (u.host === location.host && /^\/ws(\/|$)/.test(u.pathname)) return new LiveSocket(u.href);
    return new NativeWS(url, protocols);
  };
  Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  window.WebSocket.prototype = NativeWS.prototype;
})();
