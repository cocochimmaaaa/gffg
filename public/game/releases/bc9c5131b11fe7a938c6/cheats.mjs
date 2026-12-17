// Layer de cheats embarqué dans le build Unity (arena.html).
// Il tourne DANS l'iframe du jeu : accès direct à l'instance, au Module wasm et à la heap.
// Le panneau admin du site pilote par postMessage {source:'ranked-site', type:'admin-cheat'}.

const state = {
  jump: false,
  freeze: new Map(), // addr -> valeur figée
  jumpTimer: null,
  freezeTimer: null,
};

const waitFor = (pred, cb, tries = 0) => {
  const v = pred();
  if (v) return cb(v);
  if (tries > 600) return;
  setTimeout(() => waitFor(pred, cb, tries + 1), 100);
};

const moduleOf = () => window.__rsModule || window.__rsUnity?.Module || null;

// Unity n'expose pas toujours HEAPF32/HEAPU8 : toutes les vues partagent le même
// ArrayBuffer, on les reconstruit depuis HEAPU32 (ou wasmMemory) après chaque grow.
let cache = { buffer: null, f32: null, u8: null };

function views() {
  const m = moduleOf();
  if (!m) return cache;
  const buffer = m.HEAPU32?.buffer || m.wasmMemory?.buffer || m.HEAPF64?.buffer || null;
  if (!buffer) return cache;
  if (cache.buffer !== buffer) {
    cache = {
      buffer,
      f32: new Float32Array(buffer),
      u8: new Uint8Array(buffer),
    };
  }
  return cache;
}

function heapF32() {
  const m = moduleOf();
  if (m?.HEAPF32 && m.HEAPF32.buffer === cache.buffer) return m.HEAPF32;
  const v = views();
  return v.f32;
}

function heapU8() {
  return views().u8;
}

/* ------------------------------------------------------------------ jump --- */

function pressSpace(type) {
  const canvas = document.getElementById('game') || document.body;
  const ev = new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true, cancelable: true });
  try {
    Object.defineProperty(ev, 'keyCode', { get: () => 32 });
    Object.defineProperty(ev, 'which', { get: () => 32 });
  } catch {}
  canvas.dispatchEvent(ev);
  window.dispatchEvent(ev);
}

export function setJump(on) {
  if (state.jumpTimer) {
    clearInterval(state.jumpTimer);
    state.jumpTimer = null;
  }
  state.jump = !!on;
  if (!on) {
    pressSpace('keyup');
    return;
  }
  // touche maintenue : Unity lit l'état de la touche, un keyup la relâche
  state.jumpTimer = setInterval(() => pressSpace('keydown'), 120);
}

/* ------------------------------------------------------------ mémoire ----- */

// Scan Cheat-Engine : renvoie toutes les adresses (index dans HEAPF32) qui valent `value`.
export function scan(value, max = 200000) {
  const f32 = heapF32();
  if (!f32) return [];
  const out = [];
  for (let i = 0; i < f32.length && out.length < max; i += 1) {
    if (f32[i] === value) out.push(i);
  }
  return out;
}

// Filtre les adresses candidates dont la valeur a changé depuis le dernier scan.
export function filterUnchanged(addrs, value) {
  const f32 = heapF32();
  if (!f32) return [];
  return addrs.filter((i) => f32[i] === value);
}

export function read(addr) {
  const f32 = heapF32();
  return f32 ? f32[addr] : null;
}

export function write(addr, value) {
  const f32 = heapF32();
  if (!f32) return false;
  f32[addr] = value;
  return true;
}

export function freeze(addr, value) {
  state.freeze.set(Number(addr), Number(value));
  if (!state.freezeTimer) {
    state.freezeTimer = setInterval(() => {
      const f32 = heapF32();
      if (!f32) return;
      for (const [a, v] of state.freeze) f32[a] = v;
    }, 16);
  }
  return state.freeze.size;
}

export function unfreeze(addr) {
  if (addr === undefined) {
    state.freeze.clear();
    if (state.freezeTimer) {
      clearInterval(state.freezeTimer);
      state.freezeTimer = null;
    }
    return 0;
  }
  state.freeze.delete(Number(addr));
  return state.freeze.size;
}

export function info() {
  const m = moduleOf();
  const f32 = heapF32();
  return {
    ready: !!window.__rsUnity,
    module: !!m,
    heapF32: !!f32,
    heapU8: !!heapU8(),
    bytes: f32 ? f32.byteLength : 0,
    jump: state.jump,
    frozen: state.freeze.size,
  };
}

/* ------------------------------------------------------- messages du site -- */

function command(data) {
  if (!data || typeof data !== 'object') return;
  const type = String(data.command || data.key || '');
  switch (type) {
    case 'jump':
    case 'Space':
      setJump(data.action !== 'up');
      break;
    case 'scan':
      window.__rsScanResult = scan(Number(data.value));
      break;
    case 'freeze':
      freeze(data.addr, data.value);
      break;
    case 'unfreeze':
      unfreeze(data.addr);
      break;
    default:
      break;
  }
}

window.addEventListener('message', (e) => {
  if (e.source !== parent || e.origin !== location.origin) return;
  if (e.data?.source !== 'ranked-site') return;

  if (e.data.type === 'cheats') command(e.data);
});

waitFor(() => window.__rsUnity && moduleOf(), () => {
  window.__rsCheats = { setJump, scan, filterUnchanged, read, write, freeze, unfreeze, info, command };
});
