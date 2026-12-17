import {createPortalMaterial,updatePortalMaterial} from '/assets/shop-v1/portal-material-1d656d781640ae039c04.mjs';
                                                                                                                        
                                                                                                               
import * as THREE from './three.module.js';
import { buildWings, poseWings } from './wing-geometry.mjs';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const FILES = { cape: { file: 'rs-cape', flap: 1, zoom: 1 }, wings: { file: 'classic-wings', flap: 0.55, zoom: 1.35 } };
                                       
export const CAPE_COLORS = {
  classic: { name: 'Classic', c: ['#111111', '#ffffff'] }, arctic: { name: 'Arctic', c: ['#eef3f7', '#111111'] },
  navy:    { name: 'Navy',    c: ['#1b3a8c', '#d4af37'] }, crimson: { name: 'Crimson', c: ['#7d0f1a', '#f3e2c0'] },
  forest:  { name: 'Forest',  c: ['#1f3d2b', '#e3c26b'] }, royal: { name: 'Royal', c: ['#3d1f6e', '#f2c230'] },
  sky:     { name: 'Sky',     c: ['#9fd3f5', '#0f3a5f'] }, mint: { name: 'Mint', c: ['#bdf2df', '#0d5c4a'] },
  rose:    { name: 'Rose',    c: ['#f6b6c8', '#7a1f4d'] }, sunset: { name: 'Sunset', c: ['#ff7a3d', '#2a1208'] },
  slate:   { name: 'Slate',   c: ['#333c47', '#ff8a2a'] }, gold: { name: 'Gold', c: ['#d9a81e', '#141414'] },
};
export const WING_COLORS = {
  classic: { name: 'Original', c: null, show: '#427e89' }, raven: { name: 'Raven', c: ['#141019', '#5b4a78'], show: '#2a2236' },
  ivory: { name: 'Ivory', c: ['#b9ad98', '#fbf7ee'], show: '#efe8da' }, ember: { name: 'Ember', c: ['#4a0f06', '#ff8a2a'], show: '#e0611f' },
};
const cache = {};
const json = (url) => cache[url] ??= fetch(url).then(r => { if (!r.ok) throw Error(url); return r.json(); });
const image = (url) => cache[url] ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

                                                              
const W = 512, H = 1024;
let mask;
async function letters() {
  if (mask) return mask;
  const img = await image('/assets/shop-v1/rs-cape.png'), c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), px = d.data;
  for (let i = 0; i < px.length; i += 4) { px[i + 3] = (px[i] + px[i + 1] + px[i + 2]) / 3; px[i] = px[i + 1] = px[i + 2] = 255; }
  g.putImageData(d, 0, 0); return mask = c;
}
export async function paintCape(color, canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })) {
  if (color === 'classic') { try { const img = await image('/assets/look/superman-cape.png?v=2'); const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(img, 0, 0, canvas.width, canvas.height); return canvas; } catch (e) {} }
  const [cloth, ink] = (CAPE_COLORS[color] || CAPE_COLORS.classic).c, m = await letters();
  const t = Object.assign(document.createElement('canvas'), { width: W, height: H }), tg = t.getContext('2d');
  tg.drawImage(m, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = ink; tg.fillRect(0, 0, W, H);
  const g = canvas.getContext('2d'), k = canvas.width / W; g.save(); g.scale(k, k);
  g.fillStyle = cloth; g.fillRect(0, 0, W, H);
  g.drawImage(t, 0, 0); g.restore();
  return canvas;
}
                                                                                                                            
const NIGHT_FRAMES = ['z1', 'z2', 'zzz', 'moon', 'px'], NIGHT_TIMELINE = [0, 1, 2, 2, 3, 3, 3, 4, 4, 4, 4], nightCache = {};
                                                                                    
const TINSO_FRAMES = Array.from({ length: 10 }, (_, i) => String(i).padStart(2, '0')), TINSO_TIMELINE = TINSO_FRAMES.map((_, i) => i);
                                                                    
const PODIUM_FRAMES = Array.from({ length: 10 }, (_, i) => String(i).padStart(2, '0')), PODIUM_TIMELINE = PODIUM_FRAMES.map((_, i) => i);
                                                                                      
const JAPAN_FRAMES = Array.from({ length: 8 }, (_, i) => String(i).padStart(2, '0')), JAPAN_TIMELINE = JAPAN_FRAMES.map((_, i) => i);
const isNight = (c) => c === 'night-black' || c === 'night-white' || c === 'name-aby' || c === 'name-chima' || c === 'name-ryd' || c === 'name-hix' || c === 'tinso-gold' || c === 'japan-neon' || c === 'podium-gold' || c === 'podium-silver' || c === 'godsave' || c === 'clover';
const frameSet = (color) => String(color).startsWith('name-') ? { frames: ['z1', 'z2', 'zzz', 'moon', 'name'], timeline: NIGHT_TIMELINE, ms: 150, still: 4, url: (f) => '/assets/shop-v1/' + color + '-' + f + '.png?v=1' } : color === 'clover' ? { frames: ['00','01','02','03','04','05','06','07','08','09','10','11'], timeline: [0,1,2,3,4,5,6,7,8,9,10,11], ms: 100, still: 0, url: (f) => '/assets/shop-v1/clover-' + f + '.png' } : color === 'godsave' ? { frames: ['00'], timeline: [0], ms: 150, still: 0, url: (f) => '/assets/shop-v1/godsave-' + f + '.png' } : color === 'podium-gold' || color === 'podium-silver' ? { frames: PODIUM_FRAMES, timeline: PODIUM_TIMELINE, ms: 100, still: 3, url: (f) => '/assets/shop-v1/' + color + '-v3-' + f + '.png?v=4' } : color === 'japan-neon' ? { frames: JAPAN_FRAMES, timeline: JAPAN_TIMELINE, ms: 150, still: 0, url: (f) => '/assets/shop-v1/japan-neon-' + f + '.png' } : color === 'tinso-gold' ? { frames: TINSO_FRAMES, timeline: TINSO_TIMELINE, ms: 100, still: 4, url: (f) => '/assets/shop-v1/tinso-gold-' + f + '.png' } : { frames: NIGHT_FRAMES, timeline: NIGHT_TIMELINE, ms: 150, still: 4, url: (f) => '/assets/shop-v1/piroxx-' + color + '-' + f + '.png' + (color === 'night-black' ? '?v=6' : '') };
function nightFrames(color) {
  const set = frameSet(color);
  return nightCache[color] ??= Promise.all(set.frames.map(async (f) => { const x = new THREE.Texture(await image(set.url(f))); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; if (color === 'japan-neon') x.magFilter = THREE.NearestFilter; x.needsUpdate = true; return x; }));
}
async function capeMaterial(color) {
  if (color === 'portal') return createPortalMaterial(THREE);
  if (isNight(color)) { const frames = await nightFrames(color), set = frameSet(color), m = color === 'japan-neon' ? new THREE.MeshBasicMaterial({ map: frames[set.still], side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: frames[set.still], roughness: 0.85, side: THREE.DoubleSide }); m.userData.night = frames; m.userData.nightSet = set; return m; }
  return new THREE.MeshStandardMaterial({ map: await capeTexture(color), roughness: 0.85, side: THREE.DoubleSide });
}
const disposeMaterial = (m) => { if (!m.userData.night) m.map?.dispose(); m.dispose(); };                             
async function capeTexture(color) { const x = new THREE.CanvasTexture(await paintCape(color)); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; }
function wingColors(base, id) {
  const p = WING_COLORS[id]?.c; if (!p) return base;
  const lo = new THREE.Color(p[0]).convertSRGBToLinear(), hi = new THREE.Color(p[1]).convertSRGBToLinear(), out = new Float32Array(base.length);
  for (let i = 0; i < base.length; i += 4) {
    const t = Math.min(1, (0.2126 * base[i] + 0.7152 * base[i + 1] + 0.0722 * base[i + 2]) * 1.6);
    out[i] = lo.r + (hi.r - lo.r) * t; out[i + 1] = lo.g + (hi.g - lo.g) * t; out[i + 2] = lo.b + (hi.b - lo.b) * t; out[i + 3] = base[i + 3];
  }
  return out;
}

                                                   
                                                                                                                   
const wingShapes = {};
function wingShape(style) {
  return wingShapes[style] ??= (() => {
    const g = buildWings(style), frames = [];
    for (let n = 0; n < 48; n++) frames.push({ positions: poseWings(g, n * 0.1) });
    return { positions: g.rest.flat(), uv: g.uv.flat(), indices: g.indices, colors: g.colors.flat(), frames };
  })();
}
async function accessory(kind, opts) {
  const def = FILES[kind], shape = kind === 'wings' && opts.wingDesign==='nocturne' ? await json('/assets/nocturne-wings.json') : kind === 'wings' && opts.wingStyle !== undefined ? wingShape(opts.wingStyle) : await json('/assets/shop-v1/' + def.file + '.json');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(shape.frames[0].positions), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(shape.uv, 2)); geo.setIndex(shape.indices);
  let material, color = opts.cape || 'classic';
  if (kind === 'wings') {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(wingColors(shape.colors, opts.wing), 4));
    material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, roughness: 0.6 });
  } else material = await capeMaterial(color);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material), box = new THREE.Box3();
  for (const f of shape.frames) for (let i = 0; i < f.positions.length; i += 3) box.expandByPoint(new THREE.Vector3(f.positions[i], f.positions[i + 1], f.positions[i + 2]));
  const pos = geo.attributes.position.array, rest = shape.positions, k = def.flap;
  return {
    mesh, box, rest: shape.positions, zoom: def.zoom,
    tick(t, still) {
      if(kind==='cape'&&color==='portal')updatePortalMaterial(material,t,still);
      if(kind==='cape'&&material.userData.night){const set=material.userData.nightSet;const fr=material.userData.night[still?set.still:set.timeline[Math.floor(t/set.ms)%set.timeline.length]];if(material.map!==fr){material.map=fr;material.needsUpdate=true;}}
      const n = shape.frames.length, f = (still || opts?.cloth === false) ? 0 : (t / 100) % n, a = Math.floor(f), b = (a + 1) % n, m = f - a, A = shape.frames[a].positions, B = shape.frames[b].positions;
      for (let i = 0; i < pos.length; i++) { const v = A[i] + (B[i] - A[i]) * m; pos[i] = k === 1 ? v : rest[i] * (1 - k) + v * k; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    },
    async set(o) {
      if (kind === 'cape' && o.cape && o.cape !== color) { color = o.cape; const old = material; material = await capeMaterial(color); mesh.material = material; disposeMaterial(old); }
      if (kind === 'wings' && o.wing) { geo.attributes.color.array.set(wingColors(shape.colors, o.wing)); geo.attributes.color.needsUpdate = true; }
    },
    dispose() { geo.dispose(); disposeMaterial(material); },
  };
}

                                                                 
                                                                                                         
                                                                                                                          
                                                                                          
const AURA_STYLES = { 'toxic': { kind: 'wind', body: [46, 128, 32], edge: [150, 255, 96], puff: [32, 92, 22], streaks: 12, puffs: 14 }, 
  'bat-black': { kind: 'bats', wing: '#121018', rim: '#9d93c4', eye: '#ff3b3b', bats: 5, puff: [24, 24, 32], puffs: 0 },
  'sakura': { kind: 'sakura', petals: 18 },
  'wind-black': { kind: 'wind', body: [14, 14, 20], edge: [165, 170, 188], puff: [24, 24, 32], streaks: 10, puffs: 12 },
};
function batTextures(id) {
  return auraTextures[id + ':bat'] ??= (() => {
    const s = AURA_STYLES[id], wing = Object.assign(document.createElement('canvas'), { width: 128, height: 80 }), g = wing.getContext('2d');
                                                                                                                
    g.beginPath(); g.moveTo(0, 26); g.quadraticCurveTo(54, 2, 125, 12); g.quadraticCurveTo(118, 32, 104, 48); g.quadraticCurveTo(92, 38, 78, 58);
    g.quadraticCurveTo(64, 46, 50, 66); g.quadraticCurveTo(36, 54, 20, 66); g.quadraticCurveTo(10, 56, 0, 56); g.closePath();
    g.fillStyle = s.wing; g.fill(); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = s.rim; g.stroke();
    g.lineWidth = 1.5; g.globalAlpha = 0.55; for (const [x, y] of [[125, 12], [104, 48], [78, 58], [50, 66]]) { g.beginPath(); g.moveTo(2, 36); g.lineTo(x, y); g.stroke(); }
    const body = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), b = body.getContext('2d');
    b.fillStyle = s.wing; b.strokeStyle = s.rim; b.lineWidth = 2.5;
    b.beginPath(); b.ellipse(32, 38, 11, 17, 0, 0, Math.PI * 2); b.moveTo(23, 26); b.lineTo(21, 8); b.lineTo(30, 22); b.moveTo(41, 26); b.lineTo(43, 8); b.lineTo(34, 22); b.fill(); b.stroke();
    b.fillStyle = s.eye; for (const x of [27.5, 36.5]) { b.beginPath(); b.arc(x, 28, 2.6, 0, Math.PI * 2); b.fill(); }
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    return { wing: tex(wing), body: tex(body) };
  })();
}
function buildBats(char, id) {
  const s = AURA_STYLES[id], group = new THREE.Group(), c = char.box.getCenter(new THREE.Vector3()), foot = char.box.min.y, h = char.box.max.y - foot;
  const R = Math.max(char.span * 1.45, h * 0.3), span = h * 0.1, tex = batTextures(id), bats = [], puffs = [];
  const wingGeo = new THREE.PlaneGeometry(1, 0.625).translate(0.5, 0, 0);                                                                
  const faceCam = new THREE.Quaternion();
  const wingMat = new THREE.MeshBasicMaterial({ map: tex.wing, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
  const bodyMat = new THREE.SpriteMaterial({ map: tex.body, transparent: true, alphaTest: 0.35 });
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < s.bats; i++) {
    const bat = new THREE.Group(), right = new THREE.Mesh(wingGeo, wingMat), left = new THREE.Mesh(wingGeo, wingMat), body = new THREE.Sprite(bodyMat);
    left.scale.x = -1; body.scale.setScalar(0.5); bat.add(right, left, body); bat.scale.setScalar(span * (0.75 + rnd() * 0.45)); group.add(bat);
    bats.push({ bat, right, left, a0: i / s.bats * Math.PI * 2 + rnd() * 0.5, spin: (0.9 + rnd() * 0.7) * (i % 3 === 2 ? -1 : 1), r: R * (0.85 + rnd() * 0.4),
      y: h * (0.4 + (i / s.bats) * 0.6), bob: h * (0.04 + rnd() * 0.05), flap: 9 + rnd() * 5, swoop: 3000 + rnd() * 2500, off: rnd() * 10 });
  }
  const puffMat = auraPuffTexture(id);
  for (let i = 0; i < s.puffs; i++) {
    const material = new THREE.SpriteMaterial({ map: puffMat, transparent: true, depthWrite: false, opacity: 0 }), sp = new THREE.Sprite(material);
    sp.renderOrder = 1; group.add(sp); puffs.push({ sp, material, phase: i / s.puffs, a0: rnd() * Math.PI * 2, r: R * (0.5 + rnd() * 0.4), period: 1900 + rnd() * 700 });
  }
  group.position.set(c.x, foot, c.z); char.group.add(group);
  const box = new THREE.Box3(new THREE.Vector3(c.x - R * 1.1, foot, c.z - R * 1.1), new THREE.Vector3(c.x + R * 1.1, foot + h * 1.1, c.z + R * 1.1));
  return {
    box,
    tick(t, still) {
      if (still) t = 1200;
      group.getWorldQuaternion(faceCam).invert();                                                                                              
      for (const k of bats) {
        const sec = t / 1000, a = k.a0 + sec * k.spin, sw = Math.sin(sec * 6.283 / (k.swoop / 1000) + k.off);                                           
        const r = k.r * (1 + 0.22 * sw), y = k.y + Math.sin(sec * 2.1 + k.off) * k.bob;
        k.bat.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        k.bat.quaternion.copy(faceCam); k.bat.rotateZ(0.3 * sw * Math.sign(k.spin));                                    
        const f = 0.15 + Math.sin(sec * k.flap + k.off) * 0.6; k.right.rotation.z = f; k.left.rotation.z = -f;
      }
      for (const q of puffs) {
        const life = ((t / q.period) + q.phase) % 1, a = q.a0 + t * 0.001, r = q.r * (0.7 + life * 0.6);
        q.sp.position.set(Math.cos(a) * r, h * (0.02 + life * 0.18), Math.sin(a) * r);
        q.sp.scale.setScalar(h * (0.12 + life * 0.18)); q.material.opacity = Math.sin(Math.PI * life) * 0.6;
      }
    },
    set() {},
    dispose() { group.removeFromParent(); wingGeo.dispose(); wingMat.dispose(); bodyMat.dispose(); puffs.forEach(q => q.material.dispose()); },
  };
}
const auraTextures = {};
function auraStreakTexture(id) {
  return auraTextures[id] ??= (() => {
    const s = AURA_STYLES[id], c = Object.assign(document.createElement('canvas'), { width: 256, height: 64 }), g = c.getContext('2d'), d = g.createImageData(256, 64), px = d.data;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) {
      const u = x / 255, v = Math.abs(y / 63 - 0.5) * 2;                                                                                        
      const along = Math.min(1, u / 0.08) * Math.pow(1 - u, 1.4);                                                                                 
      const band = Math.pow(Math.max(0, 1 - v), 1.6), lines = 0.55 + 0.45 * Math.sin(v * 11 + u * 3) ** 2;
      const rim = 0.7 * Math.exp(-((v - 0.72) ** 2) / 0.008);                                                                                         
      const a = Math.min(1, along * 1.5 * (band * lines + rim * 0.9)), k = rim / (rim + band + 1e-3), i = (y * 256 + x) * 4;
      for (let ch = 0; ch < 3; ch++) px[i + ch] = s.body[ch] + (s.edge[ch] - s.body[ch]) * k;
      px[i + 3] = a * 255;
    }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
}
function auraPuffTexture(id) {
  return auraTextures[id + ':puff'] ??= (() => {
    const s = AURA_STYLES[id], c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${s.puff},.75)`); gr.addColorStop(0.55, `rgba(${s.puff},.35)`); gr.addColorStop(1, `rgba(${s.puff},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
}
                                                                                                                    
                                                                                
function sakuraTexture(kind) {
  return auraTextures['sakura:' + kind] ??= (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'); g.translate(32, 32);
    const petal = (s, fill) => { g.beginPath(); g.moveTo(0, s * 0.95); g.bezierCurveTo(s * 0.75, s * 0.55, s * 0.7, -s * 0.55, s * 0.18, -s * 0.95); g.lineTo(0, -s * 0.7); g.lineTo(-s * 0.18, -s * 0.95); g.bezierCurveTo(-s * 0.7, -s * 0.55, -s * 0.75, s * 0.55, 0, s * 0.95); g.closePath(); g.fillStyle = fill; g.fill(); };
    if (kind === 'flower') {
      for (let k = 0; k < 5; k++) { g.save(); g.rotate(k * Math.PI * 2 / 5); g.translate(0, -13); petal(13, '#db5c8e'); petal(11.5, k % 2 ? '#ffb3d1' : '#ff9cc2'); petal(5, '#ffe6f0'); g.restore(); }
      g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fillStyle = '#ffd86e'; g.fill();
    } else { petal(28, '#db5c8e'); petal(25, '#ffffff'); petal(11, '#ffe6f0'); }                                                      
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
}
function buildSakura(char, id) {
  const s = AURA_STYLES[id], group = new THREE.Group(), c = char.box.getCenter(new THREE.Vector3()), foot = char.box.min.y, h = char.box.max.y - foot;
  const R = Math.max(char.span * 1.45, h * 0.3), petals = [], flowers = [], shades = [0xff9ec7, 0xffbdd8, 0xf784b5, 0xffd1e3];
  let seed = 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < s.petals; i++) {
    const material = new THREE.SpriteMaterial({ map: sakuraTexture('petal'), color: shades[i % shades.length], transparent: true, depthWrite: false, opacity: 0 }), sp = new THREE.Sprite(material);
    sp.renderOrder = 2; group.add(sp);
    petals.push({ sp, material, phase: rnd(), a0: rnd() * Math.PI * 2, spin: 0.55 + rnd() * 0.5, r: R * (0.7 + rnd() * 0.55), rise: 0.9 + rnd() * 0.5, size: h * (0.04 + rnd() * 0.03), tumble: 2 + rnd() * 3 });
  }
  for (let i = 0; i < 4; i++) {
    const material = new THREE.SpriteMaterial({ map: sakuraTexture('flower'), transparent: true, depthWrite: false }), sp = new THREE.Sprite(material);
    sp.renderOrder = 3; group.add(sp); flowers.push({ sp, material, i });
  }
  group.position.set(c.x, foot, c.z); char.group.add(group);
  const box = new THREE.Box3(new THREE.Vector3(c.x - R * 1.25, foot, c.z - R * 1.25), new THREE.Vector3(c.x + R * 1.25, foot + h * 1.25, c.z + R * 1.25));
  return {
    box,
    tick(t, still) {
      if (still) t = 1400;
      const sec = t / 1000;
      for (const p of petals) {
        const life = (p.phase + sec * 0.08 * p.rise) % 1, fade = Math.min(1, life / 0.12) * Math.min(1, (1 - life) / 0.18);
        const a = p.a0 + sec * p.spin + life * 2.4, r = p.r * (1 - 0.25 * life);
        p.sp.position.set(Math.cos(a) * r, life * h * 0.95, Math.sin(a) * r);
        const squash = 0.35 + 0.65 * Math.abs(Math.cos(sec * p.tumble * 0.7 + p.a0));
        p.sp.scale.set(p.size * squash, p.size, 1); p.material.rotation = sec * p.tumble + p.a0; p.material.opacity = fade;
      }
      for (const f of flowers) {
        const a = sec * 0.45 + f.i * Math.PI * 2 / 4;
        f.sp.position.set(Math.cos(a) * R * 0.85, h * (0.45 + 0.06 * Math.sin(sec * 1.3 + f.i)), Math.sin(a) * R * 0.85);
        f.sp.scale.setScalar(h * 0.09); f.material.rotation = sec * 0.9 + f.i;
      }
    },
    set() {},
    dispose() { group.removeFromParent(); petals.forEach((p) => p.material.dispose()); flowers.forEach((f) => f.material.dispose()); },
  };
}
function buildAura(char, id) {
  if (AURA_STYLES[id].kind === 'bats') return buildBats(char, id);
  if (AURA_STYLES[id].kind === 'sakura') return buildSakura(char, id);
  const s = AURA_STYLES[id], group = new THREE.Group(), c = char.box.getCenter(new THREE.Vector3()), foot = char.box.min.y, h = char.box.max.y - foot;
  const R = Math.max(char.span * 1.5, h * 0.3), SEG = 36, streaks = [], puffs = [], tex = auraStreakTexture(id), puffTex = auraPuffTexture(id);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < s.streaks; i++) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array((SEG + 1) * 6), uv = new Float32Array((SEG + 1) * 4), idx = [];
    for (let j = 0; j <= SEG; j++) { uv.set([j / SEG, 0, j / SEG, 1], j * 4); if (j < SEG) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 });
    const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh);
    streaks.push({ geo, pos, material, phase: i / s.streaks + rnd() * 0.08, spin: 2.2 + rnd() * 0.9, arc: 2.2 + rnd() * 1.1, r: R * (0.85 + rnd() * 0.3), w: h * (0.08 + rnd() * 0.05), period: 2300 + rnd() * 900, a0: rnd() * Math.PI * 2 });
  }
  for (let i = 0; i < s.puffs; i++) {
    const material = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 }), sp = new THREE.Sprite(material);
    sp.renderOrder = 1; group.add(sp); puffs.push({ sp, material, phase: i / s.puffs, a0: rnd() * Math.PI * 2, r: R * (0.55 + rnd() * 0.5), period: 1700 + rnd() * 700 });
  }
  group.position.set(c.x, foot, c.z); char.group.add(group);
  const box = new THREE.Box3(new THREE.Vector3(c.x - R * 1.25, foot, c.z - R * 1.25), new THREE.Vector3(c.x + R * 1.25, foot + h * 1.08, c.z + R * 1.25));
  return {
    box,
    tick(t, still) {
      if (still) t = 900;                                                                                                   
      for (const k of streaks) {
        const life = ((t / k.period) + k.phase) % 1, fade = Math.sin(Math.PI * life) ** 1.3;                                                          
        const head = k.a0 + t * 0.001 * k.spin, yHead = h * (0.02 + life * 0.98), rise = h * 0.16;
        for (let j = 0; j <= SEG; j++) {
          const u = j / SEG, a = head - u * k.arc, y = yHead - u * rise, r = k.r * (1 + 0.06 * Math.sin(a * 3 + life * 6)) * (0.85 + 0.15 * life);
          const w = k.w * (1 - u * 0.55) * (0.6 + 0.4 * fade), x = Math.cos(a) * r, z = Math.sin(a) * r, tilt = w * 0.35;                               
          k.pos.set([x - Math.sin(a) * tilt, y - w / 2, z + Math.cos(a) * tilt, x + Math.sin(a) * tilt, y + w / 2, z - Math.cos(a) * tilt], j * 6);
        }
        k.geo.attributes.position.needsUpdate = true; k.material.opacity = Math.min(1, fade * 1.3);
      }
      for (const q of puffs) {
        const life = ((t / q.period) + q.phase) % 1, a = q.a0 + t * 0.0012, r = q.r * (0.7 + life * 0.6);
        q.sp.position.set(Math.cos(a) * r, h * (0.02 + life * 0.22), Math.sin(a) * r);
        q.sp.scale.setScalar(h * (0.14 + life * 0.2)); q.material.opacity = Math.sin(Math.PI * life) * 0.85;
      }
    },
    set() {},
    dispose() { group.removeFromParent(); streaks.forEach(k => { k.geo.dispose(); k.material.dispose(); }); puffs.forEach(q => q.material.dispose()); },
  };
}

                                                                                                    
function rig(data) {
  const sk = data.skeleton, clip = data.idle, local = sk.map(() => new THREE.Matrix4()), world = sk.map(() => new THREE.Matrix4());
  const depth = (i) => sk[i].parent < 0 ? 0 : 1 + depth(sk[i].parent), order = sk.map((_, i) => i).sort((a, b) => depth(a) - depth(b));
  const binds = data.parts.map(p => p.rig?.binds.map(b => new THREE.Matrix4().set(...b)));
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), m = new THREE.Matrix4();
  const skinMatrices = data.parts.map(p => p.rig?.bones.map(() => new THREE.Matrix4()));
  const skinElements = skinMatrices.map(ms => ms?.map(m => m.elements));
  const joint = (name) => { const i = sk.findIndex(b => b.name === name); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(world[i]); };
  pose.joint = joint;
  return pose;
  function pose(time, out) {                                                                          
    const f = (time * clip.fps) % clip.frames, f0 = Math.floor(f), f1 = (f0 + 1) % clip.frames, u = f - f0;
    for (const i of order) {
      const b = sk[i], tr = clip.tracks[i];
      q.set(...b.r); P.set(...b.p); S.set(...b.s);
      if (tr?.r) { q.fromArray(tr.r, f0 * 4); q2.fromArray(tr.r, f1 * 4); q.slerp(q2, u); }
      if (tr?.p) { const a = f0 * 3, b = f1 * 3, v = tr.p; P.set(v[a] + (v[b] - v[a]) * u, v[a+1] + (v[b+1] - v[a+1]) * u, v[a+2] + (v[b+2] - v[a+2]) * u); }
      if (tr?.s) { S.fromArray(tr.s, f0 * 3); }
      local[i].compose(P, q, S);
      if (b.parent < 0) world[i].copy(local[i]); else world[i].multiplyMatrices(world[b.parent], local[i]);
    }
    data.parts.forEach((part, k) => {
      const src = part.positions, dst = out[k];
      if (part.rig) {
        part.rig.bones.forEach((bone, j) => skinMatrices[k][j].multiplyMatrices(world[bone], binds[k][j]));
        const mats = skinElements[k], sw = part.rig.skin;
        for (let v = 0; v < src.length / 3; v++) {
          const x = src[v * 3], y = src[v * 3 + 1], z = src[v * 3 + 2]; let ox = 0, oy = 0, oz = 0;
          for (let j = 0; j < 4; j++) {
            const w = sw[v * 8 + 4 + j]; if (!w) continue; const e = mats[sw[v * 8 + j]];
            ox += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); oy += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); oz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
          }
          dst[v * 3] = ox; dst[v * 3 + 1] = oy; dst[v * 3 + 2] = oz;
        }
      } else if (part.node != null) {
        const e = m.copy(world[part.node]).elements;
        for (let v = 0; v < src.length; v += 3) { const x = src[v], y = src[v + 1], z = src[v + 2]; dst[v] = e[0] * x + e[4] * y + e[8] * z + e[12]; dst[v + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; dst[v + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
      }
    });
  };
}
async function character(skin) {
  const list = await json('/assets/shop-v1/chars/index.json'), def = list.find(s => s.id === skin) || list[0];
  const [data, img] = await Promise.all([json('/assets/shop-v1/chars/' + def.mesh + '.json'), image('/assets/shop-v1/chars/' + def.texture + '.png')]);
  const map = new THREE.Texture(img); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide }), group = new THREE.Group(), body = new THREE.Group(), geos = [];
  for (const p of data.parts) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); geo.setIndex(p.indices); geo.computeVertexNormals();
    geos.push(geo); body.add(new THREE.Mesh(geo, material));
  }
  const pose = data.skeleton && data.idle ? rig(data) : null, outs = geos.map(g => g.attributes.position.array);
  const apply = (t) => { if (!pose) return; pose(t, outs); geos.forEach(g => { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }); };
  apply(0);
                                                                      
  let box = new THREE.Box3().setFromObject(body); const c = box.getCenter(new THREE.Vector3());
  body.position.set(-c.x, -box.min.y, -c.z); group.add(body); box = new THREE.Box3().setFromObject(group);
                                                                                                      
                                                                                                        
  const h = box.max.y - box.min.y, pts = outs[0], o = body.position, J = (n) => pose?.joint(n)?.add(o);
  const L = J('jShoulder_L'), R = J('jShoulder_R'), hip = J('jRoot');
  const mid = L && R ? L.clone().add(R).multiplyScalar(0.5) : new THREE.Vector3(0, box.min.y + h * 0.62, 0);
  const span = L && R ? Math.hypot(L.x - R.x, L.z - R.z) : h * 0.3, neck = mid.y, torso = neck - (hip ? hip.y : box.min.y + h * 0.45);
  let back = Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i] + o.x, y = pts[i + 1] + o.y, z = pts[i + 2] + o.z;
    if (Math.abs(x - mid.x) < span * 0.45 && y > neck - torso * 0.5 && y < neck + torso * 0.1) back = Math.min(back, z);
  }
  if (!isFinite(back)) back = mid.z - span * 0.4;
  return { group, box, neck, back, mid, span, torso, name: def.name, socket: () => {
      const l=J('jShoulder_L'), r=J('jShoulder_R'), hip=J('jRoot');
      if(!l||!r||!hip)return {position:new THREE.Vector3(mid.x,neck,back-.06),rotation:new THREE.Quaternion()};
      const center=l.clone().add(r).multiplyScalar(.5), right=r.clone().sub(l).normalize();
      if(right.x<0)right.negate();
      const up=center.clone().sub(hip).normalize(), forward=new THREE.Vector3().crossVectors(right,up).normalize();
      up.crossVectors(forward,right).normalize();
      const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,forward));
      return {position:center.addScaledVector(forward,-(mid.z-back+.06)),rotation};
    }, tick: (t, still) => { if (!still) apply(t / 1000); },
    dispose() { geos.forEach(g => g.dispose()); map.dispose(); material.dispose(); } };
}
function wear(char, item, kind) {
  const size=item.box.getSize(new THREE.Vector3()),holder=new THREE.Group(),orient=new THREE.Group();
  const scale=char.span*(kind==='cape'?1.4:4.5)/size.x;
  orient.rotation.y=Math.PI;orient.scale.setScalar(scale);orient.add(item.mesh);holder.add(orient);
                                                                                           
  if(kind==='cape')item.mesh.position.set(0,0,0);
  else item.mesh.position.set(0,.9,-1.45);                                                               
  const follow=()=>{const socket=char.socket();holder.position.copy(socket.position);holder.quaternion.copy(socket.rotation);};
  follow();char.group.add(holder);return follow;
}

                                                                                 
function stage(canvas, root, fitBox, { interactive, zoom = 1, start = 0, pivot, sway: swaying = true, shadow: hasShadow = !!pivot, showcase = 0, onTick, shadowBox = null }) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-3, 5, 9); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, 1.4); back.position.set(3, 4, -8); scene.add(back);
                                                                                                                
  const center = (pivot || fitBox.getCenter(new THREE.Vector3())).clone(), size = fitBox.getSize(new THREE.Vector3());
  center.y = (fitBox.min.y + fitBox.max.y) / 2;
  if (pivot) { const r = Math.max(...[fitBox.min.x, fitBox.max.x].map(x => Math.abs(x - center.x)), ...[fitBox.min.z, fitBox.max.z].map(z => Math.abs(z - center.z))); size.x = size.z = r * 2; }
  const spin = new THREE.Group(); root.position.sub(center); spin.add(root); scene.add(spin);
  if (pivot && hasShadow) {                                                               
    const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(10,30,50,.32)'); gr.addColorStop(1, 'rgba(10,30,50,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize(shadowBox, center, size) * 0.75, shadowSize(shadowBox, center, size) * 0.75), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = fitBox.min.y - center.y + 0.02; scene.add(shadow);
  }
  const listeners=[];const listen=(type,fn)=>{canvas.addEventListener(type,fn);listeners.push([type,fn]);};
  let born, seen, angle = start, vel = 0, drag = false, lastX = 0, lastT = 0, sway = 0, frame, last = 0, stopped = false;
  if (interactive) {
    listen('pointerdown', e => { drag = true; vel = 0; lastX = e.clientX; lastT = performance.now(); canvas.setPointerCapture(e.pointerId); });
    listen('pointermove', e => { if (!drag) return; const d = (e.clientX - lastX) * 0.01, now = performance.now(); angle += d; vel = d / Math.max(8, now - lastT) * 16; lastX = e.clientX; lastT = now; });
    for (const ev of ['pointerup', 'pointercancel']) listen(ev, () => { drag = false; if (performance.now() - lastT > 80) vel = 0; });
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect(); if (!width || !height) return;
    renderer.setSize(width, height, false); camera.aspect = width / height;
    const fit = Math.max(size.y * 1.3, (Math.max(size.x, size.z) * 1.25) / camera.aspect) / zoom;
    camera.position.set(0, size.y * 0.06, fit / (2 * Math.tan(THREE.MathUtils.degToRad(15))) + size.z);
    camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  function tick(t) {
    if (stopped) return; frame = requestAnimationFrame(tick);
    if (document.hidden || !canvas.clientWidth || !canvas.clientHeight || t - last < 32 || document.querySelector('.rs-match-overlay.live')) return; const dt = Math.min(64, t - (last || t)); last = t;
    const still = reduced.matches; onTick(t, still);
    if (!drag && interactive) { angle += vel * dt / 16; vel *= Math.pow(0.92, dt / 16); }                                    
    if (!interactive && swaying && !still) sway += dt;
    if (showcase) { const t2 = (t - (born ??= t)) % 8000; angle += ((t2 > 1800 && t2 < 5200 ? start + showcase : start) - angle) * (still ? 1 : 1 - Math.pow(0.955, Math.min(1000, t - (seen ?? t)) / 16)); seen = t; }                                                        
    spin.rotation.y = angle + Math.sin(sway * 0.0006) * 0.3;
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(frame); ro.disconnect();listeners.forEach(([type,fn])=>canvas.removeEventListener(type,fn));scene.traverse(o=>{if(o.isMesh&&o.geometry!==root.geometry&&!root.getObjectById(o.id)){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});renderer.dispose();renderer.forceContextLoss(); };
}

                                     
export async function mountItem(canvas, kind, { zoom = 1, sway = true, ...opts } = {}) {
  const item = await accessory(kind, opts), root = new THREE.Group(); root.add(item.mesh);
  const stop = stage(canvas, root, item.box, { zoom: zoom * item.zoom, sway, onTick: item.tick });
  return { set: o => item.set(o), dispose() { stop(); item.dispose(); } };
}
                                                                                                               
const shadowSize = (b, c, size) => b ? 2 * Math.max(...[b.min.x, b.max.x].map(x => Math.abs(x - c.x)), ...[b.min.z, b.max.z].map(z => Math.abs(z - c.z))) : size.x;
export async function mountAvatar(canvas, { skin = 0, parts = [], interactive = true, start = Math.PI * 0.85, zoom = 1.08, shadow = true, showcase = 0, ...opts } = {}) {
  const char = await character(skin), items = {}, followers=[];
  for (const kind of [...new Set(parts.filter(p => p === "cape" || p === "wings"))].slice(0,1)) { items[kind] = await accessory(kind, opts); followers.push(wear(char, items[kind], kind)); }
  const aura = AURA_STYLES[opts.aura] ? buildAura(char, opts.aura) : null; if (aura) items.aura = aura;
  const list = Object.values(items), box = char.box.clone(), pivot = char.box.getCenter(new THREE.Vector3()); if (aura) box.union(aura.box);
  const stop = stage(canvas, char.group, box, { interactive, zoom, start, pivot, shadow, showcase, sway: false, shadowBox: items.aura ? char.box : null, onTick: (t, still) => { char.tick(t, still); followers.forEach(f=>f()); list.forEach(i => i.tick(t, still)); } });
  return { set: o => Promise.all(list.map(i => i.set(o))), dispose() { stop(); list.forEach(i => i.dispose()); char.dispose(); } };
}
