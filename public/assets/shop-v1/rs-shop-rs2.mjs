                                                                                                                 
                                                                                                                 
                                                      
import { r as React, j as jsx } from '/assets/client-Pp6hiLUC.js';
                                                                                
const mountItem = (...a) => import('/assets/shop-v1/products-rs2.mjs').then((m) => m.mountItem(...a));
                                                                     
const mountAvatarArt = (c, o) => import('/assets/shop-v1/products-rs2.mjs').then((m) => m.mountAvatar(c, { skin: 0, parts: [], aura: o.aura, interactive: !!o.big, start: 0.35, zoom: 1.0, shadow: true }));
const leftText = (ms) => { const m = Math.max(0, Math.ceil(ms / 60000)); if (m >= 1440) { const H = Math.ceil(m / 60); return Math.floor(H / 24) + 'd ' + H % 24 + 'h'; } const hh = Math.floor(m / 60), mm = m % 60; return hh ? hh + 'h ' + mm + 'm' : mm + 'm'; };                                           
export const PUMPKIN_SVG = "<svg viewBox=\"0 0 32 32\" aria-hidden=\"true\"><path d=\"M15.2 9.4c-.4-2.9.5-5.4 2.8-7 .6-.4 1.3.3.9.9-1.4 1.6-1.9 3.6-1.6 6z\" fill=\"#4caf50\"/><ellipse cx=\"8.6\" cy=\"19.4\" rx=\"7.2\" ry=\"9.4\" fill=\"#f57c00\"/><ellipse cx=\"23.4\" cy=\"19.4\" rx=\"7.2\" ry=\"9.4\" fill=\"#f57c00\"/><ellipse cx=\"12.4\" cy=\"19.4\" rx=\"6.6\" ry=\"10.2\" fill=\"#fb8c00\"/><ellipse cx=\"19.6\" cy=\"19.4\" rx=\"6.6\" ry=\"10.2\" fill=\"#fb8c00\"/><ellipse cx=\"16\" cy=\"19.4\" rx=\"4.6\" ry=\"10.5\" fill=\"#ff9800\"/></svg>";
const SAKURA_SVG = "<svg viewBox=\"0 0 48 48\" aria-hidden=\"true\"><g transform=\"translate(24 24)\"><path transform=\"rotate(0)\" d=\"M0 0C-7-6-8-14-3-19L0-16L3-19C8-14 7-6 0 0z\" fill=\"#ffa6c9\" stroke=\"#db5c8e\" stroke-width=\"1.2\"/><path transform=\"rotate(72)\" d=\"M0 0C-7-6-8-14-3-19L0-16L3-19C8-14 7-6 0 0z\" fill=\"#ffa6c9\" stroke=\"#db5c8e\" stroke-width=\"1.2\"/><path transform=\"rotate(144)\" d=\"M0 0C-7-6-8-14-3-19L0-16L3-19C8-14 7-6 0 0z\" fill=\"#ffa6c9\" stroke=\"#db5c8e\" stroke-width=\"1.2\"/><path transform=\"rotate(216)\" d=\"M0 0C-7-6-8-14-3-19L0-16L3-19C8-14 7-6 0 0z\" fill=\"#ffa6c9\" stroke=\"#db5c8e\" stroke-width=\"1.2\"/><path transform=\"rotate(288)\" d=\"M0 0C-7-6-8-14-3-19L0-16L3-19C8-14 7-6 0 0z\" fill=\"#ffa6c9\" stroke=\"#db5c8e\" stroke-width=\"1.2\"/><circle r=\"3\" fill=\"#ffe0ec\"/></g></svg>";
const BAT_SVG = "<svg viewBox=\"0 0 48 24\" aria-hidden=\"true\"><path d=\"M24 7c1.4 0 2.2 1 2.6 2.2L29 4c3 3 8 4 15 3-3 2-4 5-4 8-3-1-5 0-6 2-2-2-4-2-6 0-1-1.3-2.2-2-4-2s-3 .7-4 2c-2-2-4-2-6 0-1-2-3-3-6-2 0-3-1-6-4-8 7 1 12 0 15-3l2.4 5.2C21.8 8 22.6 7 24 7z\" fill=\"#15121c\" stroke=\"#9d93c4\" stroke-width=\".8\"/><circle cx=\"22.8\" cy=\"10.6\" r=\".9\" fill=\"#ff3b3b\"/><circle cx=\"25.2\" cy=\"10.6\" r=\".9\" fill=\"#ff3b3b\"/></svg>";
                                                                                                 
export const pumpkin = { ids: new Set(), from: 0, until: 0, skew: 0, loaded: false, listeners: new Set() };
const pumpkinChanged = () => pumpkin.listeners.forEach((f) => f());
async function loadPumpkin() { try { const d = await api('/badges/pumpkin'); pumpkin.ids = new Set(d.ids || []); pumpkin.from = d.from || 0; pumpkin.until = d.until || 0; pumpkin.skew = (d.now || Date.now()) - Date.now(); pumpkin.loaded = true; pumpkinChanged(); } catch {} }
export const pumpkinLive = () => pumpkin.loaded && Date.now() + pumpkin.skew < pumpkin.until;
export function usePumpkin() { const [, set] = React.useState(0); React.useEffect(() => { const f = () => set((x) => x + 1); pumpkin.listeners.add(f); return () => { pumpkin.listeners.delete(f); }; }, []); return pumpkin; }
async function claimPumpkin(me) { await api('/badges/pumpkin/claim', {}); pumpkin.ids.add(me); pumpkinChanged(); }
setTimeout(loadPumpkin, 0); setInterval(() => { if (!document.hidden && (!pumpkin.loaded || pumpkinLive())) loadPumpkin(); }, 180000);
const PUMPKIN_ITEM = { id: 'pumpkin', name: 'Pumpkin badge', cents: 0, grants: [] };
const h = jsx.jsx, hs = jsx.jsxs;
const RELEASE = 'site-ranked-20261107-rotation2';
async function api(path, body) {
  const r = await fetch('/api' + path, { method: body ? 'POST' : 'GET', credentials: 'same-origin',
    headers: { 'X-Ranked-Release': RELEASE, 'X-Ranked-Shop': 'clover-20261108', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let d = {}; try { d = await r.json(); } catch {}
  if (!r.ok) throw Object.assign(Error(d.error || 'Something went wrong. Try again.'), { status: r.status });
  return d;
}
const money = (c) => '$' + (c / 100).toFixed(2);
try { const st = document.createElement('style'); st.textContent = '.rs-art-night canvas,.rs-look-tile[data-id^="night-"] canvas,.rs-look-tile[data-id="tinso-gold"] canvas,.rs-look-tile[data-id="japan-neon"] canvas,.rs-look-tile[data-id="godsave"] canvas,.rs-look-tile[data-id="clover"] canvas,.rs-look-tile[data-id="podium-gold"] canvas,.rs-look-tile[data-id="podium-silver"] canvas{filter:drop-shadow(0 3px 5px rgba(15,23,42,.28)) drop-shadow(0 0 1.5px rgba(15,23,42,.35))}'
  + '.rs-tile-timer{display:block;width:max-content;margin:2px 0 0;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:800;color:#c2410c;background:rgba(249,115,22,.14)}'
  + '.rs-modal-side .rs-leaves{color:#c2410c;font-weight:700}'
  + '.rs-pumpkin-art{display:grid;place-items:center}.rs-pumpkin-art svg{width:52%;height:auto;max-height:78%;filter:drop-shadow(0 8px 12px rgba(234,88,12,.35))}'
  + '.rs-look-aura .rs-look-art svg:not(.rs-look-none){width:70%;height:auto}.rs-look-grid[hidden]{display:none!important}'
  + '.rs-look .rs-look-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.rs-look .rs-look-tile b{font-size:12px;line-height:1.2}'
  + '.rs-look-tabs{display:flex;gap:4px;padding:4px;margin:0 0 10px;border-radius:999px;background:rgba(100,116,139,.15)}.rs-look-tabs button{flex:1;border:0;border-radius:999px;padding:7px 0;font:700 13px/1 inherit;background:transparent;color:inherit;cursor:pointer;opacity:.7}.rs-look-tabs button[aria-selected="true"]{opacity:1;background:#fff;color:#0f172a;box-shadow:0 1px 4px rgba(15,23,42,.18)}'
  + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .rs-look-tabs button[aria-selected="true"]{background:rgba(255,255,255,.16);color:#fff}}:root[data-theme="dark"] .rs-look-tabs button[aria-selected="true"]{background:rgba(255,255,255,.16);color:#fff}'
  + '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .rs-tile-timer{color:#fff;background:#ea580c}:root:not([data-theme="light"]) .rs-modal-side .rs-leaves{color:#fdba74}}:root[data-theme="dark"] .rs-tile-timer{color:#fff;background:#ea580c}:root[data-theme="dark"] .rs-modal-side .rs-leaves{color:#fdba74}'; document.head.append(st); } catch {}
const ART = { portal: [['cape', { cape: 'portal' }]], cape: [['cape', {}]], eclipse: [['cape', { cape: 'podium-silver' }]], bundle: [['cape', {}], ['cape', { cape: 'podium-silver' }]],
  'piroxx-black': [['cape', { cape: 'night-black' }]], 'piroxx-white': [['cape', { cape: 'night-white' }]], 'aby-cape': [['cape', { cape: 'name-aby' }]], 'chima-cape': [['cape', { cape: 'name-chima' }]], 'ryd-cape': [['cape', { cape: 'name-ryd' }]], 'hix-cape': [['cape', { cape: 'name-hix' }]], 'piroxx-bundle': [['cape', { cape: 'night-black' }], ['cape', { cape: 'night-white' }]], 'tinso-gold': [['cape', { cape: 'tinso-gold' }]], 'podium-gold': [['cape', { cape: 'podium-gold' }]], 'podium-silver': [['cape', { cape: 'podium-silver' }]], 'bat-aura': [['avatar', { aura: 'bat-black' }]],
  'japan-cape': [['cape', { cape: 'japan-neon' }]], 'sakura-aura': [['avatar', { aura: 'sakura' }]], 'toxic-aura': [['avatar', { aura: 'toxic' }]], 'japan-bundle': [['cape', { cape: 'japan-neon' }], ['avatar', { aura: 'sakura' }]],
  'godsave-cape': [['cape', { cape: 'godsave' }]],
  'clover-cape': [['cape', { cape: 'clover' }]] };

                                                                                                              
const store = { inv: null, listeners: new Set() };
let equipmentRevision=0, inventoryRequest=0, equipmentPending=false, verifyTimer=null;
function scheduleVerification() { clearTimeout(verifyTimer); if(store.inv)verifyTimer=setTimeout(verifyLook,4000); }
function commitInventory(inv) { store.inv=inv;realOwned=null;keyForged=0;equipMismatch=0;store.listeners.forEach(f=>f(inv));sendLook();attachLook();scheduleVerification(); }

                                                                                                                  
                                                                                                                    
                                                                                                                      
const LOOK_TOOL = /rs look unlock|look unlock|tout est poss[ée]d[ée]/i;
const signalled = new Set();
let pristine = null, pristineWin = null, equipMismatch = 0, keyForged = 0, realOwned = null;
function pristineFetch() {
  if (pristine !== null) return pristine;
  try { const f = document.createElement('iframe'); f.style.display = 'none'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; document.documentElement.appendChild(f); pristineWin = f.contentWindow; pristine = f.contentWindow.fetch.bind(f.contentWindow); } catch { pristine = false; }
  return pristine;
}
                                                                                                                 
                                                                                                                 
const LOOK_KEY = 'rs-owner-equipment-v1';
const lookItem = (a) => a === 'wings' ? 'eclipse' : a;
function checkLookKey() {
  if (!realOwned || !pristineWin) return;
  try {
    const raw = pristineWin.localStorage.getItem(LOOK_KEY); if (!raw) return;
    const a = JSON.parse(raw)?.accessory;
    if (!a || a === 'none' || realOwned.includes(lookItem(a))) { keyForged = 0; return; }
    if (++keyForged >= 2) lookSignal('look-key-forged', a);
    sendLook();
  } catch {}
}
setInterval(() => { if (!document.hidden) checkLookKey(); }, 15000);
                                                                                                                    
function checkFetch() {
  try { const nat = pristineWin?.Function?.prototype?.toString; if (nat && !/\[native code\]/.test(nat.call(window.fetch))) lookSignal('fetch-hooked', ''); } catch {}
}
function lookSignal(name, detail) {
  if (signalled.has(name) || !store.inv) return; signalled.add(name);
  const f = pristineFetch() || fetch;
  try { f('/api/client-signals', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Ranked-Release': RELEASE }, body: JSON.stringify({ signals: [{ signal: name, detail: String(detail || '').slice(0, 80) }] }) }).catch(() => {}); } catch {}
}
async function verifyLook() {
  const f = pristineFetch(), shown = store.inv, revision=equipmentRevision, request=inventoryRequest;
  if (!f || !shown || equipmentPending) return;
  try {
    const r = await f('/api/shop/inventory', { credentials: 'same-origin', headers: { 'X-Ranked-Release': RELEASE } });
    if (!r.ok) return; const real = await r.json();
    if(equipmentPending || revision!==equipmentRevision || request!==inventoryRequest || shown!==store.inv) return;
    if(!Array.isArray(real.owned) || typeof real.equipped!=='string')return;
    realOwned = real.owned; checkFetch(); checkLookKey();
    const extra = (store.inv?.owned || []).filter((i) => !(real.owned || []).includes(i));
    if (extra.length) lookSignal('inventory-forged', extra.join(','));
                                                                                                             
    if ((store.inv?.equipped || 'none') !== (real.equipped || 'none')) { if (++equipMismatch >= 2) lookSignal('equipped-forged', store.inv?.equipped); } else equipMismatch = 0;
  } catch {}
}
function scanForTool(node) {
  try { const t = (node?.textContent || '').slice(0, 4000), hit = t.match(LOOK_TOOL); if (hit) lookSignal('look-unlock-panel', hit[0]); } catch {}
}
try { new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) scanForTool(n); }).observe(document.documentElement, { childList: true, subtree: true }); } catch {}
setTimeout(() => scanForTool(document.body), 5000);
export async function refreshInventory() {
  if(equipmentPending)return store.inv;
  const revision=equipmentRevision, request=++inventoryRequest;
  let next;
  try { next=await api('/shop/inventory'); }
  catch(e) { if(e.status!==401)return store.inv;next=null; }
  if(equipmentPending || revision!==equipmentRevision || request!==inventoryRequest)return store.inv;
  commitInventory(next);return store.inv;
}
function useInventory() {
  const [inv, set] = React.useState(store.inv);
  React.useEffect(() => { store.listeners.add(set); return () => store.listeners.delete(set); }, []);
  return inv;
}
async function equip(item, slot) {
  if(equipmentPending)throw Error('Please wait for your previous selection.');
  equipmentPending=true;equipmentRevision++;realOwned=null;keyForged=0;clearTimeout(verifyTimer);
  try { commitInventory(await api('/shop/equip',slot?{item,slot}:{item})); }
  finally { equipmentRevision++;equipmentPending=false;scheduleVerification(); }
}

                                                                                                                
const gameFrame = () => document.querySelector('iframe[title="Ranked Surfers game"]');
function sendLook() {
  const back = store.inv?.equipped || 'none';
                                                                                
                                                                              
  try {
    const key = 'rs-owner-equipment-v1';
    if (store.inv && (localStorage.getItem(key) || keyForged)) localStorage.setItem(key, JSON.stringify({ accessory: (back === 'portal' || back === 'cape' || back === 'night-black' || back === 'night-white' || back === 'name-aby' || back === 'name-chima' || back === 'name-ryd' || back === 'name-hix' || back === 'tinso-gold' || back === 'japan-neon' || back === 'godsave' || back === 'clover' || back === 'podium-gold' || back === 'podium-silver' ? back : back === 'eclipse' ? 'wings' : 'none'), wingDesign: back === 'eclipse' ? 'eclipse' : 'classic' }));
  } catch {}
  const w = gameFrame()?.contentWindow; if (!w) return;
  w.postMessage({ source: 'ranked-site', type: 'wing-style', style: 6 }, location.origin);
  w.postMessage({ source: 'ranked-site', type: 'accessory-preview', scope: 'self', aura: store.inv?.aura || 'none', accessory: (back === 'portal' || back === 'cape' || back === 'night-black' || back === 'night-white' || back === 'name-aby' || back === 'name-chima' || back === 'name-ryd' || back === 'name-hix' || back === 'tinso-gold' || back === 'japan-neon' || back === 'godsave' || back === 'clover' || back === 'podium-gold' || back === 'podium-silver' ? back : back === 'eclipse' ? 'wings' : 'none') }, location.origin);
}
let lastSkin = null;
                                                                                 
export const readEquipment = () => ({ back: store.inv?.equipped || 'none', aura: store.inv?.aura || 'none' });
addEventListener('message', (e) => {
  if (e.source !== gameFrame()?.contentWindow || e.origin !== location.origin || e.data?.source !== 'ranked-game') return;
  const ev = e.data.event || {};
  if (ev.type === 'loaded' || ev.type === 'lobby' || ev.type === 'skin-selected') sendLook();
  if (ev.type === 'skin-selected' && Number.isInteger(ev.skin) && ev.skin >= 0 && ev.skin <= 15 && ev.skin !== lastSkin && store.inv) { lastSkin = ev.skin; api('/shop/skin', { skin: ev.skin }).catch(() => {}); }
});

                                                                                                                
                                                                                                                       
                                                                                                                     
const PHONE_TILES = matchMedia('(pointer: coarse)').matches;
const picKey = (part, o) => part === 'avatar' ? o.aura : part === 'wings' ? 'eclipse' : (o.cape || 'cape');
if (PHONE_TILES) { const st = document.createElement('style'); st.textContent = '.rs-pic-box{display:flex;justify-content:center;align-items:center;overflow:hidden}.rs-pic-box>img{height:100%;max-width:100%;object-fit:contain;display:block}.rs-pic-box>.rs-pic-anim{height:100%;aspect-ratio:1;max-width:100%;overflow:hidden;display:flex;align-items:center}.rs-pic-anim>img{width:1200%;height:auto;max-width:none;flex:none;display:block;animation:rsShopPlay 1.2s steps(12) infinite}@keyframes rsShopPlay{to{transform:translateX(-100%)}}'; document.head.appendChild(st); }
function PicArt({ k }) {
  const [pic, setPic] = React.useState(null);
  React.useEffect(() => { let live = true; window.rsItemAnim(k).then((r) => { if (live) setPic(r); }); return () => { live = false; }; }, [k]);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return h('div', { className: 'rs-render rs-pic-box', 'aria-hidden': true, children: !pic ? null : pic.sheet && !still
    ? h('div', { className: 'rs-pic-anim', children: h('img', { src: pic.sheet, alt: '' }) }) : h('img', { src: pic.still, alt: '' }) });
}
function Art(props) { return PHONE_TILES && !props.big && window.rsItemAnim ? h(PicArt, { k: picKey(props.part, props.opts) }) : h(LiveArt, props); }
function LiveArt({ part, opts, big }) {
  const ref = React.useRef(null);
  React.useEffect(() => { let stopped = false, ctl = null; (part === 'avatar' ? mountAvatarArt(ref.current, { ...opts, big }) : mountItem(ref.current, part, { ...opts, sway: false })).then((c) => { if (stopped) c.dispose(); else ctl = c; }).catch(() => {}); return () => { stopped = true; ctl?.dispose(); }; }, [part, opts.wingStyle, opts.cape, opts.aura]);
  return h('canvas', { ref, className: 'rs-render', 'aria-hidden': true });
}
const Arts = ({ id, className }) => h('div', { className: className + (ART[id].length > 1 ? ' duo' : '') + (String(id).startsWith('piroxx-') || id === 'tinso-gold' || id === 'japan-cape' || id === 'japan-bundle' || id === 'godsave-cape' || id === 'clover-cape' || id === 'podium-gold' || id === 'podium-silver' ? ' rs-art-night' : ''), 'aria-hidden': true, children: ART[id].map(([p, o]) => h(Art, { part: p, opts: o, big: className === 'rs-modal-art' }, p)) });

                                                                                                                
function PayChoice({ item, config, setError, onPaid }) {
  const [step, setStep] = React.useState('choose'), [busy, setBusy] = React.useState(false), [crypto, setCrypto] = React.useState(null), [note, setNote] = React.useState(''), [copied, setCopied] = React.useState(false);
  const requestIds = React.useRef({}); const requestId = (p) => (requestIds.current[p] ??= globalThis.crypto.randomUUID());
  async function stripe() { setError(''); setBusy(true); try { const o = await api('/shop/orders', { item: item.id, provider: 'stripe', requestId: requestId('stripe') }); const u = new URL(o.url); if (u.origin !== 'https://checkout.stripe.com') throw Error('Invalid checkout address.'); location.assign(u.href); } catch (e) { setError(e.message); setBusy(false); } }
  async function sol() { setError(''); setStep('crypto'); try { setCrypto(await api('/shop/orders', { item: item.id, provider: 'crypto', requestId: requestId('crypto') })); } catch (e) { setError(e.message); setStep('choose'); } }
  async function check() { setError(''); setBusy(true); try { const v = await api('/shop/orders/' + crypto.id + '/check', {}); if (v.status === 'paid') { setNote('Payment confirmed.'); onPaid(v); } else setNote(v.status === 'confirming' ? 'Payment seen. Waiting for confirmation…' : 'Not received yet. It can take a minute after you send it.'); } catch (e) { setError(e.message); } finally { setBusy(false); } }
  if (step === 'crypto') return hs('div', { className: 'rs-pay rs-pay-crypto', children: [
    h('b', { children: 'Pay with Solana' }),
    crypto ? hs(React.Fragment, { children: [
      hs('p', { className: 'rs-pay-amount', children: ['Send exactly ', h('strong', { children: crypto.cryptoAmount + ' SOL' })] }),
      hs('div', { className: 'rs-pay-address', children: [h('code', { children: crypto.recipient }), h('button', { type: 'button', className: 'text-button', onClick: () => { navigator.clipboard?.writeText(crypto.recipient); setCopied(true); }, children: copied ? 'Copied' : 'Copy' })] }),
      hs('div', { className: 'rs-pay-row', children: [h('a', { className: 'button light', href: crypto.paymentUri, children: 'Open wallet' }), h('button', { type: 'button', className: 'button yellow', disabled: busy, onClick: check, children: 'Check payment' })] }),
      h('p', { className: 'rs-modal-note', children: 'Send the exact amount: it identifies your order. Quote valid for 60 minutes.' })] }) : h('p', { className: 'rs-modal-note', children: 'Getting a quote…' }),
    note && h('p', { className: 'rs-modal-note', role: 'status', children: note }),
    h('button', { type: 'button', className: 'text-button', onClick: () => { setStep('choose'); setNote(''); }, children: 'Other payment methods' })] });
  return hs('div', { className: 'rs-pay', children: [
    config?.stripe?.enabled && h('button', { type: 'button', className: 'button yellow', disabled: busy, onClick: stripe, children: busy ? 'Opening checkout…' : 'Card · Apple Pay · Google Pay' }),
    config?.paypal?.enabled && h('a', { className: 'button light rs-pay-link', href: '/shop-checkout.html?item=' + encodeURIComponent(item.id), children: 'PayPal' }),
    config?.crypto?.enabled && h('button', { type: 'button', className: 'button light', onClick: sol, children: 'Crypto (Solana)' }),
    !config?.stripe?.enabled && !config?.paypal?.enabled && !config?.crypto?.enabled && h('p', { className: 'rs-modal-note', children: 'Indisponible' })] });
}

                                                                                                                 
function PumpkinClaim({ player, signIn, setError, now }) {
  const pk = usePumpkin(), [busy, setBusy] = React.useState(false), mine = !!player?.id && pk.ids.has(player.id);
  return hs('div', { style: { display: 'grid', gap: '8px' }, children: [
    h('div', { className: 'rs-modal-price' + (mine ? ' owned' : ''), children: mine ? 'Claimed' : 'Free' }),
    h('p', { className: 'rs-modal-note', children: 'A pumpkin next to your name, everywhere on the site. Halloween only: claim it today, it leaves every name in ' + leftText(pk.until - now) + '.' }),
    !player?.id ? h('button', { className: 'button yellow', onClick: signIn, children: 'Sign in to claim' })
      : h('button', { className: 'button yellow', disabled: busy || mine, onClick: async () => { setError(''); setBusy(true); try { await claimPumpkin(player.id); } catch (e) { setError(e.message); } finally { setBusy(false); } }, children: mine ? 'On your name' : busy ? 'Claiming…' : 'Claim for free' })] });
}
export default function Shop({ player, signIn }) {
  const inv = useInventory(), [config, setConfig] = React.useState(null), [item, setItem] = React.useState(null), [error, setError] = React.useState(''), [status, setStatus] = React.useState('');
  const modal = React.useRef(null), trigger = React.useRef(null);
  React.useEffect(() => { api('/shop/config').then((c) => setConfig({ ...c, at: Date.now() })).catch(() => setConfig({ items: [] })); }, [player?.id]);
  const pk = usePumpkin(), [, tick] = React.useState(0);
  React.useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  const now = Date.now() + (config?.now ? config.now - config.at : 0);
  const isAura = (it) => it.grants.length === 1 && ['bat-black', 'sakura'].includes(it.grants[0]);
  React.useEffect(() => { if (player?.id) refreshInventory(); }, [player?.id]);
                                                                                                
  React.useEffect(() => {
    const q = new URLSearchParams(location.search), id = q.get('shop_order');
    if (q.get('checkout') === 'cancelled') setStatus('Checkout cancelled. No payment was made.');
    if (!id || !player?.id) return;
    let tries = 0, alive = true; setStatus('Confirming your payment…');
    const tick = async () => { if (!alive) return; try { const v = await api('/shop/orders/' + encodeURIComponent(id) + '/check', {}); if (v.status === 'paid') { setStatus('Payment confirmed. Your item is ready in Look.'); refreshInventory(); history.replaceState(null, '', '/?view=shop'); return; } } catch {} if (++tries < 15) setTimeout(tick, 2000); else setStatus('Payment not confirmed yet. If you paid, it will appear shortly; reopen the Shop to check.'); };
    tick(); return () => { alive = false; };
  }, [player?.id]);
  const owns = (it) => !!inv && it.grants.every((g) => inv.owned.includes(g));
                                                                                                                  
  const copies = (it) => inv?.copies ? Math.max(0, Math.min(...it.grants.map((g) => inv.copies[g] || 0))) : 0, copiesLabel = (it) => copies(it) > 1 ? ' ×' + copies(it) : '';
  const close = () => { setItem(null); setError(''); requestAnimationFrame(() => trigger.current?.focus()); };
  React.useEffect(() => { if (!item) return; modal.current?.querySelector('button,a')?.focus(); const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }; document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key); }, [item]);
  const items = (config?.items || []).filter((x) => !(x.until <= now));
  const full = (it) => it.grants.length > 1 ? items.filter((x) => x.grants.length === 1 && it.grants.includes(x.grants[0])).reduce((a, x) => a + x.cents, 0) : 0;
  const wearable = (it) => it.grants[0];
  return hs('section', { className: 'page-surface rs-shop', children: [
    h('h1', { className: 'rs-shop-title', children: 'Shop' }),
    status && h('p', { className: 'rs-shop-status', role: 'status', children: status }),
    h('div', { className: 'rs-grid', children: [pumpkinLive() && hs('button', { className: 'rs-tile rs-tile-pumpkin', onClick: (e) => { trigger.current = e.currentTarget; setItem(PUMPKIN_ITEM); setError(''); }, children: [
      h('div', { className: 'rs-tile-art rs-pumpkin-art', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: PUMPKIN_SVG } }),
      h('span', { className: 'rs-tile-name', children: 'Pumpkin badge' }),
      h('span', { className: 'rs-tile-timer', children: 'Today only · ' + leftText(pk.until - now) }),
      h('span', { className: 'rs-tile-price' + (pk.ids.has(player?.id) ? ' owned' : ''), children: pk.ids.has(player?.id) ? 'Claimed' : 'Free' })] }, 'pumpkin'), ...items.map((p) => hs('button', { className: 'rs-tile', onClick: (e) => { trigger.current = e.currentTarget; setItem(p); setError(''); }, children: [
      h(Arts, { id: p.id, className: 'rs-tile-art' }),
      h('span', { className: 'rs-tile-name', children: p.name }),
      p.until && h('span', { className: 'rs-tile-timer', children: 'Leaves in ' + leftText(p.until - now) }),
      owns(p) ? h('span', { className: 'rs-tile-price owned', children: 'Owned' + copiesLabel(p) }) : p.available === false ? h('span', { className: 'rs-tile-price', children: 'Indisponible' }) : hs('span', { className: 'rs-tile-price', children: [money(p.cents), full(p) > p.cents && h('s', { children: money(full(p)) })] })] }, p.id))] }),
    item && h('div', { className: 'rs-modal-backdrop', onClick: close, children: hs('section', { ref: modal, className: 'rs-modal', role: 'dialog', 'aria-modal': true, 'aria-label': item.name, onClick: (e) => e.stopPropagation(), children: [
      h('button', { className: 'rs-modal-close', 'aria-label': 'Close', onClick: close, children: '×' }),
      item.id === 'pumpkin' ? h('div', { className: 'rs-modal-art rs-pumpkin-art', 'aria-hidden': true, dangerouslySetInnerHTML: { __html: PUMPKIN_SVG } }) : h(Arts, { id: item.id, className: 'rs-modal-art' }),
      hs('div', { className: 'rs-modal-side', children: [
        h('h2', { children: item.name }),
        item.until && h('p', { className: 'rs-modal-note rs-leaves', children: 'Leaves the Shop in ' + leftText(item.until - now) }),
        isAura(item) && h('p', { className: 'rs-modal-note', children: (item.grants[0] === 'sakura' ? 'Cherry blossoms swirl around your runner.' : 'Bats fly around your runner.') + ' Worn together with your cape or wings.' }),
        item.id === 'pumpkin' ? h(PumpkinClaim, { player, signIn, setError, now }) : owns(item) ? hs('div', { className: 'rs-modal-price owned', children: ['Owned' + copiesLabel(item), item.available !== false && h('span', { style: { opacity: .75, fontWeight: 500 }, children: ' · another for ' + money(item.cents) })] }) : item.available === false ? h('div', { className: 'rs-modal-price', children: 'Indisponible' }) : hs('div', { className: 'rs-modal-price', children: [money(item.cents), full(item) > item.cents && h('s', { children: money(full(item)) })] }),
        item.grants.length > 1 && h('p', { className: 'rs-modal-note', children: 'Both items. Wear one at a time.' }),
        item.id === 'pumpkin' ? null : item.available === false && !owns(item) ? h('button', { className: 'button yellow', disabled: true, children: 'Indisponible' }) : !player?.id ? h('button', { className: 'button yellow', onClick: signIn, children: 'Sign in to buy' })
          : owns(item) ? hs('div', { style: { display: 'grid', gap: '8px' }, children: [
              isAura(item) ? h('button', { className: 'button yellow', onClick: () => equip(inv?.aura === wearable(item) ? 'none' : wearable(item), 'aura').catch((e) => setError(e.message)), children: inv?.aura === wearable(item) ? 'Take it off' : 'Wear it' })
                : h('button', { className: 'button yellow', disabled: inv?.equipped === wearable(item), onClick: () => equip(wearable(item)).catch((e) => setError(e.message)), children: inv?.equipped === wearable(item) ? 'Wearing' : 'Wear it' }),
              item.available === false ? h('button', { className: 'button light', disabled: true, children: 'Indisponible' }) : h(PayChoice, { item, config, setError, onPaid: () => refreshInventory() }, item.id)] })
          : h(PayChoice, { item, config, setError, onPaid: () => refreshInventory() }, item.id),
        error && h('p', { className: 'rs-modal-note', role: 'alert', children: error })] })] }) })] });
}

                                                                                                                 
const LOOK = [{ id: 'none', name: 'None' }, { id: 'cape', name: 'Superman Cape' }, { id: 'podium-silver', name: 'Dr Strange Cape' }, { id: 'portal', name: 'Portal Cape' }, { id: 'night-black', name: "Batman Cape" }, { id: 'night-white', name: "Piroxx's cape (white)" }, { id: 'name-aby', name: "Cape Aby" }, { id: 'name-chima', name: "Cape Chima" }, { id: 'name-ryd', name: "Cape Ryd" }, { id: 'name-hix', name: "Cape Hix" }, { id: 'tinso-gold', name: "Tinso's cape (black & gold)" }, { id: 'japan-neon', name: 'Neon Tokyo cape' }, { id: 'godsave', name: 'RZN Cape' }, { id: 'clover', name: 'Exclusive RyzenCape' }, { id: 'podium-gold', name: "Tournament cape (gold)" }];
let panel = null, thumbs = [], lookTab = 'back';
function renderLook() {
  if (!panel) return;
  for (const t of panel.querySelectorAll('.rs-look-aura')) { const on = t.dataset.aura === (store.inv?.aura || 'none'); t.setAttribute('aria-pressed', String(on)); t.querySelector('.rs-look-state').textContent = on ? 'Wearing' : ''; }
  for (const t of panel.querySelectorAll('.rs-look-tile:not(.rs-look-aura)')) { const on = t.dataset.id === (store.inv?.equipped || 'none'); t.setAttribute('aria-pressed', String(on)); t.querySelector('.rs-look-state').textContent = on ? 'Wearing' : ''; }
}
function closeLook() { if (!panel) return; thumbs.forEach((t) => t.dispose()); thumbs = []; panel.remove(); panel = null; document.querySelector('.rs-look-btn')?.setAttribute('aria-expanded', 'false'); }
function openLook() {
  if (panel) return closeLook();
  const owned = new Set(['none', ...(store.inv?.owned || [])]);
  panel = document.createElement('section'); panel.className = 'rs-look'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Your look');
  panel.innerHTML = `<header><h2>Your look</h2><button type="button" class="rs-look-x" aria-label="Close">×</button></header>${owned.has('bat-black') || owned.has('sakura') || owned.has('toxic') ? '<div class="rs-look-tabs" role="tablist"><button type="button" role="tab" data-tab="back">Capes &amp; wings</button><button type="button" role="tab" data-tab="aura">Aura</button></div>' : ''}<div class="rs-look-grid" role="radiogroup" aria-label="Back accessory" data-pane="back">${LOOK.filter((i) => owned.has(i.id)).map((i) => `<button type="button" class="rs-look-tile" role="radio" data-id="${i.id}"><span class="rs-look-art">${i.id === 'none' ? '<svg class="rs-look-none" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path d="M10 38 38 10"/></svg>' : '<canvas aria-hidden="true"></canvas>'}</span><b>${i.name}</b><span class="rs-look-state"></span></button>`).join('')}</div>${owned.has('bat-black') || owned.has('sakura') || owned.has('toxic') ? '<div class="rs-look-grid" role="radiogroup" aria-label="Aura" data-pane="aura" hidden>' + [['none', 'None'], ['bat-black', 'Bat aura'], ['sakura', 'Sakura aura'], ['toxic', 'Toxic aura']].filter(([id]) => id === 'none' || owned.has(id)).map(([id, name]) => '<button type="button" class="rs-look-tile rs-look-aura" role="radio" data-aura="' + id + '"><span class="rs-look-art">' + (id === 'none' ? '<svg class="rs-look-none" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path d="M10 38 38 10"/></svg>' : id === 'sakura' ? SAKURA_SVG : BAT_SVG) + '</span><b>' + name + '</b><span class="rs-look-state"></span></button>').join('') + '</div>' : ''}`;
  document.body.append(panel); document.querySelector('.rs-look-btn')?.setAttribute('aria-expanded', 'true');
  panel.querySelector('.rs-look-x').onclick = closeLook;
  const showTab = (tab) => { lookTab = tab; for (const b of panel.querySelectorAll('.rs-look-tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === tab)); for (const g of panel.querySelectorAll('[data-pane]')) g.hidden = g.dataset.pane !== tab; };
  for (const b of panel.querySelectorAll('.rs-look-tabs button')) b.onclick = () => showTab(b.dataset.tab);
  showTab(panel.querySelector('.rs-look-tabs') ? lookTab : 'back');
  for (const t of panel.querySelectorAll('.rs-look-aura')) t.onclick = () => equip(t.dataset.aura, 'aura').then(renderLook).catch(() => {});
  for (const t of panel.querySelectorAll('.rs-look-tile:not(.rs-look-aura)')) {
    t.onclick = () => equip(t.dataset.id).then(() => { renderLook(); panel?.querySelector('.rs-look-error')?.remove(); }).catch(e => {
      if(!panel)return;let note=panel.querySelector('.rs-look-error');if(!note){note=document.createElement('p');note.className='rs-look-error';note.setAttribute('role','alert');panel.append(note);}note.textContent=e.message;
    });
    const c = t.querySelector('canvas'); if (c) mountItem(c, ['cape','eclipse','portal','night-black','night-white','name-aby','name-chima','name-ryd','name-hix','tinso-gold','japan-neon','godsave','clover','podium-gold','podium-silver'].includes(t.dataset.id) ? 'cape' : 'wings', t.dataset.id === 'eclipse' ? { cape: 'podium-silver', sway: false, cloth: false } : { cape: ['portal','night-black','night-white','name-aby','name-chima','name-ryd','name-hix','tinso-gold','japan-neon','godsave','clover','podium-gold','podium-silver'].includes(t.dataset.id) ? t.dataset.id : 'classic', sway: false, cloth: false }).then((x) => { if (panel) thumbs.push(x); else x.dispose(); }).catch(() => {});
  }
  renderLook(); panel.querySelector('[aria-pressed="true"]')?.focus();
}
store.listeners.add(renderLook);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel) closeLook(); });
addEventListener('pointerdown', (e) => {
  if (!panel) return;
  const t = e.target;
  // Ne pas fermer l'inventaire quand on clique dans le shop ou dans sa modale
  // (« Wear it ») : sinon le panneau et toutes les capes disparaissent.
  if (panel.contains(t) || t.closest('.rs-look-btn') || t.closest('.rs-shop') || t.closest('.rs-modal')) return;
  closeLook();
});
function attachLook() {
  const row = document.querySelector('.play-actions'); if (!row) return;
  const has = row.querySelector('.rs-look-btn');
  if (!store.inv || store.inv.owned.length === 0) { has?.remove(); return; }
  if (has) return;
  const skins = [...row.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Skins'); if (!skins) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'button light rs-look-btn'; b.textContent = 'Inventory';
  b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.onclick = openLook; skins.after(b);
}
new MutationObserver(attachLook).observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
refreshInventory();
setInterval(() => { if (!document.hidden) refreshInventory(); }, 120000);
