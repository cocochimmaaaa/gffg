// Ambiance de Noël (du 1er décembre au 6 janvier) : neige légère + guirlande lumineuse.
// La neige peut se couper dans le menu du statut ; elle s'arrête si l'onglet est caché
// ou si le système demande moins d'animations.
(() => {
  if (window.__rsNoel) return;
  window.__rsNoel = true;
  const d = new Date(), m = d.getMonth(), day = d.getDate();
  if (!((m === 11) || (m === 0 && day <= 6))) return;
  const KEY = 'rs-snow';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();

  const css = document.createElement('style');
  css.textContent = `
  #rs-snow{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:58}
  .rs-garland{position:fixed;left:0;top:0;width:248px;height:24px;pointer-events:none;z-index:61}
  @media (max-width:999.98px){.rs-garland{width:100vw}}
  .rs-garland svg{width:100%;height:100%;display:block}
  .rs-garland .b{animation:rsTwinkle 2.4s ease-in-out infinite}
  .rs-garland .b:nth-child(3n){animation-delay:.8s}.rs-garland .b:nth-child(3n+1){animation-delay:1.6s}
  @keyframes rsTwinkle{0%,100%{opacity:1}50%{opacity:.35}}
  @media (prefers-reduced-motion: reduce){.rs-garland .b{animation:none}}
  .rs-snow-toggle{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border:0;border-top:1px solid rgba(255,74,92,.18);margin-top:4px;background:none;color:#f6e9ec;font:700 14px Nunito,Arial,sans-serif;cursor:pointer;border-radius:0 0 9px 9px;text-align:left}
  .rs-snow-toggle:hover{background:rgba(255,74,92,.1)}
  .rs-snow-toggle svg{width:16px;height:16px;flex:none}
  #rs-me-card .rs-av::before{content:"";position:absolute;left:4px;right:-6px;top:-11px;height:16px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 44 22'%3E%3Cpath d='M4 19C8 9 18 2 30 3c5 .4 8 3 9 7l-5 1c-2-3-5-4-9-3-7 2-12 7-14 13Z' fill='%23e3263a'/%3E%3Cpath d='M2 18c6-2 16-2 22 0v4H2Z' fill='%23fff'/%3E%3Ccircle cx='38' cy='12' r='4' fill='%23fff'/%3E%3C/svg%3E") no-repeat center/contain;pointer-events:none}`;
  document.head.appendChild(css);

  // ---- guirlande lumineuse en haut du menu / de l'en-tête
  const COLORS = ['#ff4a5c', '#ffd24a', '#4ad07a', '#5fb8ff'];
  function garland() {
    // posée par-dessus le haut du menu (jamais à l'intérieur : le site le redessine)
    if (document.querySelector('body > .rs-garland') || !document.querySelector('header.topbar')) return;
    const g = document.createElement('div');
    g.className = 'rs-garland';
    g.setAttribute('aria-hidden', 'true');
    const n = 14, w = 280;
    let bulbs = '', path = 'M0 4';
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n), y = 8 + Math.sin(i * 1.1) * 3;
      path += ` Q${x - w / n / 2} ${y + 6} ${x} ${y}`;
      bulbs += `<g class="b"><rect x="${x - 1.5}" y="${y}" width="3" height="3" fill="#2a2a2a"/><ellipse cx="${x}" cy="${y + 7}" rx="3.2" ry="4.4" fill="${COLORS[i % 4]}"/></g>`;
    }
    g.innerHTML = `<svg viewBox="0 0 ${w} 22" preserveAspectRatio="none"><path d="${path}" fill="none" stroke="#2e1a1d" stroke-width="1.2"/>${bulbs}</svg>`;
    document.body.appendChild(g);
  }

  // ---- neige
  let canvas = null, ctx = null, flakes = [], raf = 0, last = 0;
  function makeFlake(top) {
    return { x: Math.random() * innerWidth, y: top ? -10 : Math.random() * innerHeight, r: 1 + Math.random() * 2.6,
      vy: 18 + Math.random() * 34, vx: -8 + Math.random() * 16, ph: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5 };
  }
  function start() {
    if (canvas || reduce || !on) return;
    canvas = document.createElement('canvas'); canvas.id = 'rs-snow'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas); ctx = canvas.getContext('2d');
    const size = () => { const k = Math.min(2, devicePixelRatio || 1); canvas.width = innerWidth * k; canvas.height = innerHeight * k; ctx.setTransform(k, 0, 0, k, 0, 0); };
    size(); addEventListener('resize', size);
    const count = Math.round(Math.min(90, innerWidth / 18));
    flakes = Array.from({ length: count }, () => makeFlake(false));
    last = performance.now();
    // pendant une course ou une POV : pas de neige (le jeu et la vidéo restent fluides)
    const busy = () => document.body.classList.contains('rs-in-run') || !!document.getElementById('rs-pov-view');
    const tick = (now) => {
      if (busy()) { ctx.clearRect(0, 0, innerWidth, innerHeight); canvas.style.display = 'none'; raf = 0; setTimeout(() => { if (canvas) { last = performance.now(); raf = requestAnimationFrame(tick); } }, 1000); return; }
      canvas.style.display = '';
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const f of flakes) {
        f.ph += dt; f.y += f.vy * dt; f.x += (f.vx + Math.sin(f.ph) * 10) * dt;
        if (f.y > innerHeight + 10 || f.x < -20 || f.x > innerWidth + 20) Object.assign(f, makeFlake(true));
        ctx.globalAlpha = f.a; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; canvas?.remove(); canvas = null; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });

  // ---- interrupteur dans le menu du statut
  function toggleInMenu() {
    const menu = document.getElementById('rs-status-menu');
    if (!menu || menu.querySelector('.rs-snow-toggle')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rs-snow-toggle'; b.setAttribute('role', 'menuitemcheckbox');
    const draw = () => { b.setAttribute('aria-checked', String(on)); b.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1v18M2.2 5.5l15.6 9M2.2 14.5l15.6-9" stroke="#bfe4ff" stroke-width="1.8" stroke-linecap="round"/></svg><span>Neige : ${on ? 'activée' : 'désactivée'}</span>`; };
    draw();
    b.addEventListener('click', (e) => { e.stopPropagation(); on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} on ? start() : stop(); draw(); });
    menu.appendChild(b);
  }
  new MutationObserver(() => { garland(); toggleInMenu(); }).observe(document.documentElement, { childList: true, subtree: true });
  garland();
  start();
})();
