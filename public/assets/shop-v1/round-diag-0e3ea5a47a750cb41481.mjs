                                                                                           
                                                                                                                  
                                                                                                                      
                                                                                                                   
                                                                            
                                                                                                         
                                                                                                                     
                                                                                                                     
                                                 
const FLAGS = ['no-first-frame', 'retries', 'claim-error', 'context-lost', 'context-restored', 'game-reloaded', 'stall', 'long-tasks', 'hidden', 'game-error', 'pagehide'];

export function createRoundDiag({ win = globalThis.window, doc = globalThis.document, now = () => Date.now(), every = (f, ms) => setInterval(f, ms), later = (f, ms) => setTimeout(f, ms), send } = {}) {
  let reloadingAt = 0, s = null, iframe = () => null, live = () => false, canvas = null                                , timer = 0, last = 0, hiddenAt = 0;
  const post = send || ((matchId, body, beacon) => {
    const url = '/api/matches/' + matchId + '/diagnostics', data = JSON.stringify(body);
    try { if (beacon && win?.navigator?.sendBeacon?.(url, new Blob([data], { type: 'application/json' }))) return; } catch {}
    try { win?.fetch?.(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true }).catch(() => {}); } catch {}
  });
  const event = (type, d) => { if (!s || s.events.length >= 40) return; s.events.push(d == null ? { t: now() - s.at, type } : { t: now() - s.at, type, d: String(d).slice(0, 80) }); };
  const visible = () => !doc?.hidden;
  function onLost(e) {
    try { e.preventDefault(); } catch {}                                                          
    if (!s) return;
    s.contextLost++; event('context-lost');
    const at = s.contextLost;
    later(() => { if (!s || s.restoredFor === at) return; reloadGame('context-lost'); }, 3000);
  }
  function onRestored() { if (!s) return; s.contextRestored++; s.restoredFor = s.contextLost; event('context-restored'); }
  function reloadGame(why) {
    const f = iframe();
    try { f?.contentWindow?.location.reload(); } catch { return; }
    reloadingAt = now();
    if (s) { s.reloads++; event('game-reload', why); }
  }
                                                                                                                 
                                                                                                                     
                                                                                                          
  function attach() {
    let w = null;
    try { w = iframe()?.contentDocument || null; } catch {}
    if (w === canvas) return;
    try { canvas?.removeEventListener?.('webglcontextlost', onLost, true); canvas?.removeEventListener?.('webglcontextrestored', onRestored, true); } catch {}
    canvas = w;
    try { w?.addEventListener?.('webglcontextlost', onLost, true); w?.addEventListener?.('webglcontextrestored', onRestored, true); } catch {}
  }
  function tick() {
    const t = now(), gap = t - last; last = t;
    attach();
    if (!s) return;
                                                                                                                   
    if (gap >= 2000 && visible() && !s.justVisible) { s.stalls++; s.maxStallMs = Math.max(s.maxStallMs, gap); event('stall', gap); }
    s.justVisible = false;
    if (!live()) flush('round-end');
  }
  function start() {
    if (timer) return;
    last = now(); timer = every(tick, 500);
    doc?.addEventListener?.('visibilitychange', () => {
      if (!s) return;
      if (doc.hidden) { hiddenAt = now(); s.hiddenCount++; event('hidden'); }
      else { if (hiddenAt) s.hiddenMs += now() - hiddenAt; hiddenAt = 0; s.justVisible = true; event('visible'); }
    });
    try {
      new win.PerformanceObserver((list) => { if (s) for (const e of list.getEntries()) if (e.duration >= 200) s.longTasks++; }).observe({ type: 'longtask', buffered: false });
    } catch {}
  }
  function flush(reason, beacon = false) {
    if (!s) return null;
    const r = s; s = null;
    if (hiddenAt) { r.hiddenMs += now() - hiddenAt; hiddenAt = 0; }
    const flags = [];
    if (r.firstFrameAt == null) flags.push('no-first-frame');
    if (r.retries) flags.push('retries');
    if (r.claimErrors) flags.push('claim-error');
    if (r.contextLost) flags.push('context-lost');
    if (r.contextRestored) flags.push('context-restored');
    if (r.reloads) flags.push('game-reloaded');
    if (r.stalls) flags.push('stall');
    if (r.longTasks >= 5) flags.push('long-tasks');
    if (r.hiddenCount) flags.push('hidden');
    if (r.gameErrors.length) flags.push('game-error');
    if (reason === 'pagehide') flags.push('pagehide');
    const body = { round: r.round, reason, flags: FLAGS.filter((f) => flags.includes(f)), goMs: r.goAt == null ? null : r.goAt - r.at,
      firstFrameMs: r.firstFrameAt == null ? null : r.firstFrameAt - r.at, retries: r.retries, claimErrors: r.claimErrors, contextLost: r.contextLost,
      contextRestored: r.contextRestored, reloads: r.reloads, stalls: r.stalls, maxStallMs: r.maxStallMs, longTasks: r.longTasks,
      hiddenMs: r.hiddenMs, hiddenCount: r.hiddenCount, gameErrors: r.gameErrors, events: r.events };
    const problem = flags.some((f) => f !== 'pagehide' && f !== 'long-tasks') || r.longTasks >= 5;
    if (problem) post(r.matchId, body, beacon);
    return problem ? body : null;
  }
  return {
                                                                                      
    begin(matchId, round, getIframe, isLive) {
      iframe = getIframe || iframe; live = isLive || live; start();
      if (s?.matchId === matchId) return;
      if (s) flush('next-round');
      s = { matchId, round, at: now(), goAt: null, firstFrameAt: null, retries: 0, claimErrors: 0, contextLost: 0, contextRestored: 0, restoredFor: 0, reloads: 0,
        stalls: 0, maxStallMs: 0, longTasks: 0, hiddenMs: 0, hiddenCount: doc?.hidden ? 1 : 0, gameErrors: [], events: [], justVisible: false };
      if (doc?.hidden) hiddenAt = now();
      event('begin', round); attach();
    },
    mark(type, d) {
      if (!s) return;
      if (type === 'go') { if (s.goAt == null) s.goAt = now(); }
      else if (type === 'retry') s.retries++;
      else if (type === 'claim-error') s.claimErrors++;
      else if (type === 'game-error') { if (s.gameErrors.length < 3) s.gameErrors.push(String(d).slice(0, 120)); }
      event(type, d);
    },
    frame() { if (s && s.firstFrameAt == null) { s.firstFrameAt = now(); event('first-frame'); } },
    loaded(bridge) { attach(); if (!bridge) reloadingAt = 0; if (s && !bridge) event('loaded'); },
                                                                                                    
    reloading: () => reloadingAt > 0 && now() - reloadingAt < 60000,
    flush,
    state: () => s,
  };
}

export const rsDiag = createRoundDiag();
