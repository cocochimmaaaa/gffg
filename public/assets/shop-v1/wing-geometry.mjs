                                                                                                                  
                                                                                            
                                                                                                                      
                                                                                                          
const FLAP = 4.8;
const v = (x, y, z) => [x, y, z];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a) => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, t) => { t = clamp01(t); t = t * t * (3 - 2 * t); return a + (b - a) * t; };                      
const mixC = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const ROOT = v(.55, -.90, 1.45), ELBOW = v(1.45, .80, 1.60), WRIST = v(2.05, 1.20, 1.72);
const wingWeight = (p) => smooth(0, 1, clamp01((p[0] - .55) / 2.6));

export function buildWings(style = 0) {
  const P = [], W = [], C = [], I = [], UV = [];
  const Add = (p, side, w, c, uv) => { const i = P.length; P.push([p[0] * side, p[1], p[2]]); W.push(w); C.push(c.length === 3 ? [...c, 1] : c); UV.push(uv); return i; };
  const Tri = (a, b, c) => I.push(a, b, c);
  function HaloQuad(a, b, c, d, side, wa, wb, ia, oa) {
    let col = [.43, .82, .78];
    if (style === 1) col = [.94, .91, .76]; else if (style === 2) col = [.55, .68, .80]; else if (style === 3) col = [.96, .35, .14];
    a = add(a, v(0, 0, .015)); b = add(b, v(0, 0, .015)); c = add(c, v(0, 0, .015)); d = add(d, v(0, 0, .015));
    const i = Add(a, side, wa, [...col, ia], [0, -1]), j = Add(b, side, wb, [...col, ia], [0, -1]);
    const k = Add(c, side, wa, [...col, oa], [0, -1]), l = Add(d, side, wb, [...col, oa], [0, -1]);
    Tri(i, j, k); Tri(k, j, l);
  }
  function Bone(a, b, side, outer, ra, rb) {
    const ring = 6, segs = 4, axis = norm(sub(b, a)), n = norm(cross(axis, v(0, 0, 1))), m = norm(cross(axis, n)), start = P.length;
    for (let s = 0; s <= segs; s++) for (let r = 0; r < ring; r++) {
      const t = s / segs, ph = r * Math.PI * 2 / ring, nn = add(mul(n, Math.cos(ph)), mul(m, Math.sin(ph)));
      const p = add(lerp(a, b, t), mul(nn, ra + (rb - ra) * t));
      const light = .5 + .5 * Math.max(0, dot(nn, norm(v(-.2, .6, .8))));
      Add(p, side, wingWeight(p), mixC([.025, .035, .060], [.10, .14, .19], light * .75), [t, 0]);
    }
    for (let s = 0; s < segs; s++) for (let r = 0; r < ring; r++) {
      const a0 = start + s * ring + r, a1 = start + s * ring + (r + 1) % ring, b0 = a0 + ring, b1 = a1 + ring;
      Tri(a0, b0, a1); Tri(a1, b0, b1);
    }
  }
  const EdgePoint = (edge, curve, panel, u) => { const t = 1 - u; return add(add(mul(edge[panel], t * t), mul(curve[panel], 2 * t * u)), mul(edge[panel + 1], u * u)); };
  function BuildSide(side) {
    let edge = [ROOT, v(1.85, 2.45, 1.52), v(5.05, 1.35, 1.95), v(4.20, -.60, 2.10), v(2.95, -1.80, 2.05), v(1.55, -2.55, 1.90), ROOT];
    let curve = [v(.82, 1.32, 1.46), v(3.25, 2.30, 1.66), v(3.46, .85, 2.15), v(2.68, .05, 2.22), v(1.70, -.60, 2.12), v(.83, -1.30, 1.62)];
    if (style === 3) {
      edge = [ROOT, v(1.5, 1.75, 1.52), v(3.8, 1.0, 1.8), v(3.15, -.50, 1.95), v(2.35, -1.35, 2), v(1.35, -1.9, 1.9), ROOT];
      curve = [v(.82, .75, 1.46), v(2.6, 1.65, 1.65), v(2.80, .65, 1.95), v(2.22, -.12, 2), v(1.5, -.65, 2), v(.8, -1.05, 1.6)];
    }
    const radial = 5, along = 12;
    for (let panel = 0; panel < edge.length - 1; panel++) {
      const start = P.length;
      for (let r = 0; r <= radial; r++) for (let t = 0; t <= along; t++) {
        const vv = r / radial, u = t / along, boundary = EdgePoint(edge, curve, panel, u), p = lerp(WRIST, boundary, vv);
        p[2] += Math.sin(vv * Math.PI) * Math.sin(u * Math.PI) * .16;
        const w = wingWeight(p), vein = Math.pow(Math.abs(u - .5) * 2, 18), light = Math.sin(u * Math.PI) * Math.sin(vv * Math.PI * .9);
        let c = mixC([.025, .055, .085], [.08, .31, .34], light * .80); c = mixC(c, [.12, .32, .36], vein * .30);
        if (style === 3) c = mixC([.10, .025, .023], [.48, .10, .055], .20 + light * .65);
        Add(p, side, w, [...c, 1], [vv, u]);
      }
      for (let r = 0; r < radial; r++) for (let t = 0; t < along; t++) { const a = start + r * (along + 1) + t, b = a + along + 1; Tri(a, b, a + 1); Tri(a + 1, b, b + 1); }
      for (let t = 0; t < along; t++) {
        const u0 = t / along, u1 = (t + 1) / along, a = EdgePoint(edge, curve, panel, u0), b = EdgePoint(edge, curve, panel, u1);
        const w0 = wingWeight(a), w1 = wingWeight(b), na = norm(sub(a, WRIST)), nb = norm(sub(b, WRIST));
        HaloQuad(a, b, add(a, mul(na, .045)), add(b, mul(nb, .045)), side, w0, w1, .85, .16);
        HaloQuad(add(a, mul(na, .045)), add(b, mul(nb, .045)), add(a, mul(na, .20)), add(b, mul(nb, .20)), side, w0, w1, .16, 0);
      }
    }
    Bone(ROOT, edge[1], side, 0, .095, .065); Bone(edge[1], edge[2], side, 1, .065, .014);
    for (let f = 3; f < edge.length - 1; f++) Bone(WRIST, edge[f], side, 1, .050, .012);
  }
  function Feather(start, tip, width, side, raven, cover) {
    const along = 8, across = 4, axis = norm(sub(tip, start)), normal = norm(v(-axis[1], axis[0], 0)), first = P.length;
    for (let row = 0; row <= along; row++) for (let col = 0; col <= across; col++) {
      const t = row / along, u = col / across, half = width * Math.pow(Math.max(0, Math.sin(t * Math.PI)), raven ? .65 : .45);
      const p = add(lerp(start, tip, t), mul(normal, (u - .5) * 2 * half));
      p[2] += Math.sin(t * Math.PI) * (.12 + .10 * (1 - Math.abs(u * 2 - 1)));
      const face = 1 - Math.abs(u * 2 - 1), dark = raven ? [.075, .09, .12] : [.52, .57, .61], light = raven ? [.32, .38, .45] : [.96, .94, .86];
      let c = mixC(dark, light, .30 + .65 * face); if (cover) c = mixC(c, light, .15);
      Add(p, side, wingWeight(p), [...c, 1], [t, u]);
    }
    for (let row = 0; row < along; row++) for (let col = 0; col < across; col++) { const a = first + row * (across + 1) + col, b = a + across + 1; Tri(a, b, a + 1); Tri(a + 1, b, b + 1); }
    if (!cover) for (let row = 1; row < along; row++) {
      const ta = row / along, tb = (row + 1) / along;
      const wa = width * Math.pow(Math.max(0, Math.sin(ta * Math.PI)), raven ? .65 : .45), wb = width * Math.pow(Math.max(0, Math.sin(tb * Math.PI)), raven ? .65 : .45);
      const a = add(add(lerp(start, tip, ta), mul(normal, wa)), v(0, 0, .025)), b = add(add(lerp(start, tip, tb), mul(normal, wb)), v(0, 0, .025));
      HaloQuad(a, b, add(a, mul(normal, .055)), add(b, mul(normal, .055)), side, wingWeight(a), wingWeight(b), .18, 0);
    }
  }
  function BuildFeatherSide(side) {
    const raven = style === 2;
    const tips = [v(3.05, 1.85, 1.70), v(3.85, 1.30, 1.78), v(4.05, .55, 1.88), v(3.80, -.20, 1.98), v(3.25, -.95, 2.02), v(2.55, -1.65, 2.04), v(1.75, -2.10, 2.04)];
    for (let i = tips.length - 1; i >= 0; i--) {
      const start = v(.65 + i * .10, -.55 - i * .10, 1.48 + i * .018), tip = [...tips[i]];
      if (raven) { tip[0] *= .97; tip[1] -= i * .045; } else tip[0] *= .92;
      Feather(start, tip, i < 3 ? .49 : .45, side, raven, false);
    }
    for (let i = 3; i >= 0; i--) Feather(v(.60 + i * .12, -.66 - i * .08, 1.70), v(1.90 + i * .18, .75 - i * .55, 1.95), .36, side, raven, true);
  }

                                                                                                  
                                                                                                         
                                                                                
  function Lozenge(start, tip, width, thick, side, colRoot, colTip, lift) {
    const along = 14, across = 8, axis = norm(sub(tip, start)), normal = norm(v(-axis[1], axis[0], 0));
    for (const face of [1, -1]) {
      const first = P.length;
      for (let row = 0; row <= along; row++) for (let col = 0; col <= across; col++) {
        const t = row / along, u = col / across, x = u * 2 - 1;
        const prof = Math.pow(Math.sin(Math.min(1, t * 1.15) * Math.PI * .5), .55) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, t - .55) / .45, 2.2)), .5);                                   
        const half = width * prof, p = add(lerp(start, tip, t), mul(normal, x * half));
        p[2] += lift * Math.sin(t * Math.PI * .8) + face * thick * prof * Math.sqrt(Math.max(0, 1 - x * x));
        const shade = .82 + .18 * Math.sqrt(Math.max(0, 1 - x * x));
        Add(p, side, wingWeight(p), mixC(colRoot, colTip, Math.pow(t, 1.6)).map(c => c * shade), [t, u]);
      }
      for (let row = 0; row < along; row++) for (let col = 0; col < across; col++) {
        const a = first + row * (across + 1) + col, b = a + across + 1;
        if (face > 0) { Tri(a, b, a + 1); Tri(a + 1, b, b + 1); } else { Tri(a, a + 1, b); Tri(a + 1, b + 1, b); }
      }
    }
  }
  function Arm(points, side, r0, r1, col) {
    const ring = 10, segs = 18, start = P.length;
    const at = (t) => { const n = points.length - 1, k = Math.min(n - 1, Math.floor(t * n)), u = t * n - k; return lerp(points[k], points[k + 1], u); };
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, c = at(t), axis = norm(sub(at(Math.min(1, t + .02)), at(Math.max(0, t - .02))));
      const n = norm(cross(axis, v(0, 0, 1))), m = norm(cross(axis, n)), r = (r0 + (r1 - r0) * t) * (s === segs ? .4 : 1);
      for (let k = 0; k < ring; k++) {
        const ph = k * Math.PI * 2 / ring, nn = add(mul(n, Math.cos(ph)), mul(m, Math.sin(ph)));
        Add(add(c, mul(nn, r)), side, wingWeight(c), col.map(x => x * (.86 + .14 * Math.max(0, dot(nn, v(0, .7, .7))))), [t, k / ring]);
      }
    }
    for (let s = 0; s < segs; s++) for (let k = 0; k < ring; k++) {
      const a0 = start + s * ring + k, a1 = start + s * ring + (k + 1) % ring, b0 = a0 + ring, b1 = a1 + ring;
      Tri(a0, b0, a1); Tri(a1, b0, b1);
    }
  }
  function BuildPlumeSide(side) {
    const white = [.97, .96, .93], soft = [.86, .88, .92], tipC = [.78, .83, .90];
    const sh = v(.58, -.35, 1.50), el = v(1.50, .95, 1.62), wr = v(2.30, 1.45, 1.74), hand = v(3.55, 1.55, 1.84);
                                                                                     
    for (let k = 0; k < 6; k++) {
      const base = lerp(hand, wr, k / 5 * .9), ang = (-28 - k * 11) * Math.PI / 180, len = 3.0 - k * .14;
      Lozenge(base, add(base, v(Math.cos(ang) * len, Math.sin(ang) * len, .25)), .46, .08, side, soft, tipC, .10 + k * .02);
    }
                                                   
    for (let k = 0; k < 5; k++) {
      const base = lerp(wr, el, k / 4), ang = (-86 - k * 3) * Math.PI / 180, len = 2.9 - k * .14;
      Lozenge(add(base, v(0, 0, .05)), add(base, v(Math.cos(ang) * len, Math.sin(ang) * len, .30)), .50, .08, side, soft, tipC, .12 + k * .02);
    }
                                     
    for (let k = 0; k < 3; k++) {
      const base = lerp(el, sh, .25 + k * .3), len = 2.3 - k * .3;
      Lozenge(add(base, v(0, 0, .08)), add(base, v(.10, -len, .28)), .40, .07, side, soft, tipC, .12);
    }
                                                                          
    for (let k = 0; k < 7; k++) {
      const t = k / 6, base = t < .5 ? lerp(sh, el, t * 2) : lerp(el, hand, (t - .5) * 2), ang = (-70 + t * 25) * Math.PI / 180;
      Lozenge(add(base, v(0, 0, .14)), add(base, v(Math.cos(ang) * 1.15, Math.sin(ang) * 1.15, .32)), .40, .09, side, white, soft, .10);
    }
    Arm([sh, el, wr, hand], side, .20, .11, white);
  }

                                                                                                     
                                                                                                  
                                                                                        
  function Blade(start, tip, width, thick, side, lift, curve, rim) {
    const along = 10, across = 4, axis = norm(sub(tip, start)), normal = norm(v(-axis[1], axis[0], 0)), len = Math.hypot(...sub(tip, start));
    for (const face of [1, -1]) {
      const first = P.length;
      for (let row = 0; row <= along; row++) for (let col = 0; col <= across; col++) {
        const t = row / along, u = col / across, x = u * 2 - 1;
                                                                                
        const prof = Math.pow(Math.min(1, t / .12), .55) * Math.pow(Math.max(0, 1 - Math.max(0, t - .50) / .50), .85);
        const half = width * prof;
        const p = add(add(lerp(start, tip, t), mul(normal, x * half - curve * len * t * t)), v(0, 0, 0));
        p[2] += lift * Math.sin(t * Math.PI * .85) + face * thick * prof * Math.sqrt(Math.max(0, 1 - x * x));
        const edge = Math.pow(Math.abs(x), 6), body = .80 + .20 * Math.sqrt(Math.max(0, 1 - x * x));
        const base = mixC([.018, .019, .024], [.040, .043, .055], Math.pow(t, 1.4)).map((c) => c * body);
        Add(p, side, wingWeight(p), mixC(base, rim, edge * .55 * (face > 0 ? 1 : .4)), [t, u]);
      }
      for (let row = 0; row < along; row++) for (let col = 0; col < across; col++) {
        const a = first + row * (across + 1) + col, b = a + across + 1;
        if (face > 0) { Tri(a, b, a + 1); Tri(a + 1, b, b + 1); } else { Tri(a, a + 1, b); Tri(a + 1, b + 1, b); }
      }
    }
  }
  function BuildEclipseSide(side) {
    const rim = [.20, .22, .27], black = [.03, .032, .04], first = P.length;
    const sh = v(.58, -.30, 1.50), el = v(1.55, 1.05, 1.62), wr = v(2.40, 1.55, 1.74), hand = v(3.70, 1.80, 1.84);
                                                                         
    for (let k = 0; k < 8; k++) {
      const base = lerp(hand, wr, k / 7 * .95), ang = (-10 - k * 9.5) * Math.PI / 180, len = 3.75 - k * .16;
      Blade(base, add(base, v(Math.cos(ang) * len, Math.sin(ang) * len, .22)), .56, .08, side, .08 + k * .015, .05, rim);
    }
                                                                     
    for (let k = 0; k < 6; k++) {
      const base = lerp(wr, el, k / 5), ang = (-84 - k * 2.5) * Math.PI / 180, len = 2.75 - k * .12;
      Blade(add(base, v(0, 0, .05)), add(base, v(Math.cos(ang) * len, Math.sin(ang) * len, .28)), .62, .08, side, .10 + k * .015, .04, rim);
    }
                                     
    for (let k = 0; k < 3; k++) {
      const base = lerp(el, sh, .2 + k * .3), len = 2.15 - k * .32;
      Blade(add(base, v(0, 0, .08)), add(base, v(.12, -len, .26)), .52, .07, side, .10, .03, rim);
    }
                                                            
    for (let k = 0; k < 9; k++) {
      const t = k / 8, base = t < .45 ? lerp(sh, el, t / .45) : lerp(el, hand, (t - .45) / .55), ang = (-64 + t * 30) * Math.PI / 180;
      Blade(add(base, v(0, 0, .14)), add(base, v(Math.cos(ang) * 1.5, Math.sin(ang) * 1.5, .30)), .50, .08, side, .08, .02, rim);
    }
                                                                     
    for (let k = 0; k < 7; k++) {
      const t = k / 6, base = lerp(lerp(sh, el, .5), lerp(wr, hand, .5), t), ang = (-78 + t * 22) * Math.PI / 180;
      Blade(add(base, v(0, -.25, .18)), add(base, v(Math.cos(ang) * 1.9, -.25 + Math.sin(ang) * 1.9, .32)), .58, .08, side, .09, .02, rim);
    }
    Arm([sh, el, wr, hand], side, .19, .10, black);
                                                                  
    const o = [sh[0] * side, sh[1], sh[2]];
    for (let i = first; i < P.length; i++) P[i] = add(o, mul(sub(P[i], o), .70));
  }

  for (const side of [-1, 1]) style === 6 ? BuildEclipseSide(side) : style === 4 ? BuildPlumeSide(side) : (style === 1 || style === 2) ? BuildFeatherSide(side) : BuildSide(side);
  return { rest: P, weights: W, colors: C, indices: I, uv: UV };
}

                                                                                                
export function poseWings(g, time, { flight = 0, roll = 0, playing = false, bank = 0 } = {}, out = new Float32Array(g.rest.length * 3)) {
  const phase = time * (Math.PI * 2 / FLAP), flap = Math.sin(phase);
  let inner = (playing ? .35 : .52) + (.20 - (playing ? .35 : .52)) * flight + flap * .23;
  let outer = (playing ? .40 : .55) + (.23 - (playing ? .40 : .55)) * flight + Math.sin(phase - .65) * .22;
  inner = inner + (1.05 - inner) * roll; outer = outer + (.68 - outer) * roll;
  const rotY = (a, p) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };                                 
  const rotZ = (a, p) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };                                       
  for (let i = 0; i < g.rest.length; i++) {
    const side = Math.sign(g.rest[i][0]) || 1; let p = [Math.abs(g.rest[i][0]), g.rest[i][1], g.rest[i][2]];
    const free = g.weights[i] * clamp01((1.5 - p[1]) / 3);
    p[2] += Math.sin(phase - .9 - p[0] * .28) * free * .20 * (1 - roll);
    p = lerp(p, add(ELBOW, rotY(-outer, sub(p, ELBOW))), g.weights[i]);
    const q = rotZ((flap * .14 + flight * .10 - side * bank * .045) * (1 - roll), sub(p, ROOT));
    p = add(ROOT, rotY(-inner + side * bank * .035, q));
    if (roll > .02) { p[1] = p[1] + ((-.6 + (p[1] + .6) * .48) - p[1]) * roll; p[2] = p[2] + ((1.8 + (p[2] - 1.8) * .25) - p[2]) * roll; }
    out[i * 3] = p[0] * side; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
  }
  return out;
}
