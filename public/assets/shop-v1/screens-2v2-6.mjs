import {avatarEquipment} from '/assets/shop-v1/cosmetic-slot-rs2.mjs';
                                                                                                                       
                                                                                                                    
                                                                                                                                   
import { r as React, j as jsx } from '/assets/client-Pp6hiLUC.js';
const mountAvatar = (...a) => import('/assets/shop-v1/products-rs2.mjs').then((m) => m.mountAvatar(...a));
const h = jsx.jsx, hs = jsx.jsxs, fmt = (n) => Math.round(n).toLocaleString('en-US');
const RANKS = [{ name: 'Unranked', min: 0 }, { name: 'Bronze', min: 900 }, { name: 'Silver', min: 1200 }, { name: 'Gold', min: 1500 }, { name: 'Crystal', min: 1800 }, { name: 'Pro', min: 2200 }, { name: 'Grand Pro', min: 2400 }, { name: 'Emerald', min: 2600 }];
const rankOf = (r) => { let i = 0; RANKS.forEach((x, k) => { if (r >= x.min) i = k; }); return { ...RANKS[i], next: RANKS[i + 1] }; };
export const badge = (rank) => '/ranks/' + String(rank).replace(/ /g, '') + '.png?v=3';
const bigBadge = (rank, top) => badge(rank, top);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function Character({ p, side, dim, mystery }) {
  const ref = React.useRef(null);
  React.useEffect(() => { let ctl, dead = false; const g = p.cosmetics || {}; if(!Number.isInteger(p.skin))return;
    mountAvatar(ref.current, { skin: p.skin, ...avatarEquipment(g),
      interactive: false, start: 0.35, zoom: 1.02, shadow: true }).then((c) => dead ? c.dispose() : (ctl = c)).catch(() => {});
    return () => { dead = true; ctl?.dispose(); }; }, [p.skin, side, p.cosmetics?.back, p.cosmetics?.cape, p.cosmetics?.wing, p.cosmetics?.aura]);
  if(!Number.isInteger(p.skin))return h('img',{className:'gx-rank-fallback',src:badge(p.rank),alt:p.rank+' rank'});
  return h('canvas', { ref, className: 'gx-char' + (dim ? ' dim' : '') + (mystery ? ' mystery' : ''), 'aria-hidden': true });
}
                                                                                                               
function Bubble({ msg }) {
  const [shown, setShown] = React.useState(msg);
  React.useEffect(() => { setShown(msg); if (!msg) return; const t = setTimeout(() => setShown(null), 6000); return () => clearTimeout(t); }, [msg?.id]);
  return shown ? h('span', { className: 'gx-bubble', role: 'status', children: shown.text }, shown.id) : null;
}
const ICON = { chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z', off: 'M4 4l16 16M9.5 5.4A8 8 0 0 1 20.4 15M17.6 18.3A8 8 0 0 1 9.4 19.1L4 20l1-4.6A8 8 0 0 1 6 7.4', send: 'M5 12h14M13 6l6 6-6 6' };
const Svg = ({ d }) => h('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, children: h('path', { d }) });
                                                                  
export function useChatMute() {
  const [muted, set] = React.useState(() => { try { return localStorage.getItem('rs-chat-muted') === '1'; } catch { return false; } });
  const toggle = () => set((m) => { try { localStorage.setItem('rs-chat-muted', m ? '0' : '1'); } catch {} return !m; });
  return [muted, toggle];
}
export function ChatBar({ onSend, muted, onMute, disabled = false, error }) {
  const [text, setText] = React.useState('');
  const send = (t) => { t = t.trim(); if (!t || disabled) return; onSend(t); setText(''); };
  return hs('form', { className: 'gx-chatbar' + (muted ? ' is-muted' : ''), onSubmit: (e) => { e.preventDefault(); send(text); }, children: [
    h('button', { type: 'button', className: 'gx-mute', 'aria-pressed': muted, title: muted ? 'Chat muted: tap to turn chat back on' : 'Mute chat', 'aria-label': muted ? 'Unmute chat' : 'Mute chat', onClick: onMute, children: h(Svg, { d: muted ? ICON.off : ICON.chat }) }),
    h('input', { value: text, maxLength: 240, placeholder: muted ? 'Chat muted' : 'Say something…', disabled: muted, 'aria-label': 'Message your opponent', 'aria-invalid': !!error, title: error || undefined, onChange: (e) => setText(e.target.value), onKeyDown: (e) => e.stopPropagation(), onKeyUp: (e) => e.stopPropagation() }),
    text.trim() ? h('button', { type: 'submit', className: 'gx-send', 'aria-label': 'Send', disabled, children: h(Svg, { d: ICON.send }) })
      : !muted && h('div', { className: 'gx-quicks', children: ['gg', 'gr', 'gl', 'wp'].map((q) => h('button', { type: 'button', className: 'gx-quick', disabled, onClick: () => send(q), children: q }, q)) })] });
}
export function Player({ p, side, dim, say, hidden, renderName, children }) {
  return hs('div', { className: 'gx-player gx-' + side + (dim ? ' is-dim' : '') + (hidden ? ' is-hidden' : ''), children: [
    hs('div', { className: 'gx-stage', children: [hidden ? hs(React.Fragment, { children: [h(Character, { p: { skin: 0 }, side, mystery: true }), h('span', { className: 'gx-mystery', 'aria-label': 'Opponent hidden until you accept', children: '?' })] }) : h(Character, { p, side, dim }), !hidden && h(Bubble, { msg: say })] }),
    h('strong', { className: 'gx-name', children: hidden ? '???' : renderName ? renderName(p) : p.name }),
    hs('span', { className: 'gx-rank', children: hidden ? [h('img', { src: '/ranks/anonymous.png', alt: '' }), '??? · ???? Elo'] : [h('img', { src: badge(p.rank), alt: '' }), p.rank + ' · ' + fmt(p.rating) + ' Elo'] }),
    children] });
}
const Dots = ({ rounds, me }) => h('ol', { className: 'gx-dots', 'aria-label': 'Rounds', children: rounds.map((r, i) => h('li', { className: r.winner === me ? 'w' : r.winner ? 'l' : 'd', title: 'Round ' + (i + 1) + ' · ' + fmt(r.meters[me]) + ' m – ' + fmt(Object.entries(r.meters).find(([k]) => k !== me)[1]) + ' m' }, i)) });
const useClock = (on = true) => { const [now, set] = React.useState(Date.now()); React.useEffect(() => { if (!on) return; const t = setInterval(() => set(Date.now()), 100); return () => clearInterval(t); }, [on]); return now; };
// 2v2 : deux joueurs de chaque côté (match.duo vient du serveur)
const duoTeams = (match, you) => {
  if (!Array.isArray(match.duo) || match.duo.length !== 4) return null;
  const skinOf = (v) => (Number.isInteger(v) ? v : 0);
  const mk = (d) => ({ ...(d.me ? { ...you, skin: Number.isInteger(you.skin) ? you.skin : skinOf(d.skin) }
      : { id: d.id, name: d.name, rating: d.rating, rank: d.rank || rankOf(d.rating || 0).name, skin: skinOf(d.skin), cosmetics: { back: d.back || 'none', aura: d.aura || 'none' } }),
    duoReady: !!d.ready, meters: d.meters || 0, duoDelta: d.delta || 0, duoMe: !!d.me });
  return { mine: match.duo.filter((d) => d.mine).map(mk), opp: match.duo.filter((d) => !d.mine).map(mk) };
};
const subOf = (match, teams) => (match.cup ? 'Cup · ' + match.cup.round : teams ? 'Ranked 2v2' : match.mode === 'friendly' ? 'Friendly duel' : 'Ranked duel') + ' · first to ' + (match.winsRequired || 1);
const Pair = ({ side, children }) => h('div', { className: 'gx-pair gx-pair-' + side, children });
const Overlay = ({ tone, label, children }) => h('div', { className: 'gx-overlay ' + (tone || ''), role: 'dialog', 'aria-modal': true, 'aria-label': label, children: h('section', { className: 'gx-sheet', children }) });

                                         
                                                                                                                       
                                                                                                   
function RSModeVote({ match }) {
  const v = match?.modeVote, [mine, setMine] = React.useState(null), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState('');
  if (!v || !v.open) return null;
  const cur = mine || v.mine;
  const vote = async (x) => { setBusy(true); setErr(''); try { const r = await fetch('/api/matches/' + encodeURIComponent(match.id) + '/mode-vote', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ vote: x }) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'Vote failed'); setMine(x); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return hs('div', { className: 'rs-vote', role: 'group', 'aria-label': 'Vote for the match mode', children: [h('span', { className: 'rs-vote-k', children: 'Vote the mode' }),
    hs('div', { className: 'rs-vote-row', children: [['normal', 'Normal'], ['blitz', 'Blitz']].map(([x, l]) => h('button', { type: 'button', className: 'rs-vote-b' + (cur === x ? ' on ' + x : ''), disabled: busy, 'aria-pressed': cur === x, onClick: () => vote(x), children: l }, x)) }),
    err ? h('small', { children: err }) : null] });
}

export function MatchFound({ match, me, onAccept, onDone, onDecline = onDone, onSkip, showSkip = false, skipDisabled = false, chat = {}, chatBar, now: serverNow, busy = false, pendingAction, acceptDisabled = false, renderName }) {
  const clock = useClock(serverNow === undefined), now = serverNow ?? clock, you = match.players.find((p) => p.id === me), opp = match.players.find((p) => p.id !== me);
  const teams = duoTeams(match, you), accepted = match.ready.includes(me), both = teams ? [...teams.mine, ...teams.opp].every((p) => p.duoReady) : match.ready.length === 2, left = Math.max(0, Math.ceil((match.deadline - now) / 1000));
  const count = match.starts ? Math.ceil((match.starts - now) / 1000) : null;
  React.useEffect(() => { if (count !== null && count <= -1) onDone?.(); }, [count]);
  const chip = (p) => h('span', { className: 'gx-ready' + (match.ready.includes(p.id) ? ' on' : ''), children: match.ready.includes(p.id) ? 'Ready' : 'Accepting…' });
  return h(Overlay, { label: 'Match found', children: [
    hs('header', { className: 'gx-head', children: [h('span', { className: 'gx-sub', children: subOf(match, teams) }), h('h2', { className: 'gx-title', children: both ? 'Get ready' : 'Match found' })] }, 'h'),
    teams ? hs('div', { className: 'gx-duel gx-duel-2v2', children: [
      h(Pair, { side: 'left', children: teams.mine.map((p) => h(Player, { renderName, p, side: 'left', say: accepted ? chat[p.id] : null, children: h('span', { className: 'gx-ready' + (p.duoReady ? ' on' : ''), children: p.duoReady ? 'Ready' : 'Accepting…' }) }, p.id)) }),
      h('span', { className: 'gx-vs', 'aria-hidden': true, children: 'VS' }),
      h(Pair, { side: 'right', children: teams.opp.map((p, i) => h(Player, { renderName, p, side: 'right', hidden: !accepted, children: h('span', { className: 'gx-ready' + (p.duoReady ? ' on' : ''), children: p.duoReady ? 'Ready' : 'Accepting…' }) }, (accepted ? 'shown' : 'hidden') + i)) })] }, 'd') :
    hs('div', { className: 'gx-duel', children: [h(Player, { renderName, p: you, side: 'left', say: accepted ? chat[you.id] : null, children: chip(you) }), h('span', { className: 'gx-vs', 'aria-hidden': true, children: 'VS' }), h(Player, { renderName, p: opp, side: 'right', hidden: match.mode !== 'friendly' && !accepted, say: accepted ? chat[opp.id] : null, children: chip(opp) }, accepted ? 'shown' : 'hidden')] }, 'd'),
    !both && match.modeVote?.open ? h(RSModeVote, { match }, 'v') : null,
    h('footer', { className: 'gx-foot', children: both ? hs(React.Fragment, { children: [h('span', { className: 'gx-wait', children: 'Round 1 starts in' }), h('b', { className: 'gx-count' + (count <= 0 ? ' go' : ''), children: count > 0 ? count : 'Go' }, count), count > 0 && showSkip && h('button', { className: 'gx-btn gx-primary', onClick: onSkip, disabled: busy || skipDisabled, children: pendingAction === 'skip' ? 'Skipping…' : 'Skip' })] })
      : accepted ? h('span', { className: 'gx-wait', children: teams ? 'Waiting for the other players…' : 'Waiting for ' + opp.name + '…' })
      : hs(React.Fragment, { children: [
          hs('div', { className: 'gx-accept-time', children: [h('span', { children: 'Accept in ' + left + 's' }), h('i', { children: h('b', { style: { width: Math.max(0, Math.min(100, (match.deadline - now) / 150)) + '%' } }) })] }),
          h('button', { className: 'gx-btn gx-primary', onClick: onAccept, disabled: busy || acceptDisabled, children: pendingAction === 'accept' ? 'Accepting…' : 'Accept' }), h('button', { className: 'gx-btn gx-quiet', onClick: onDecline, disabled: busy, children: 'Decline' })] }) }, 'f'), accepted && chatBar] });
}

                           
export function RoundResult({ match, me, onSkip, onDone, chat = {}, chatBar, now: serverNow, busy = false, pendingAction, showSkip = true, skipDisabled = false, renderName }) {
  const clock = useClock(serverNow === undefined), now = serverNow ?? clock, you = match.players.find((p) => p.id === me), opp = match.players.find((p) => p.id !== me), last = match.rounds.at(-1);
  const teams = duoTeams(match, you);
  const replayed = last.winner == null && Object.values(last.results || {}).some((r) => r?.voided), drawn = last.winner === null && !replayed, won = last.winner === me, n = match.rounds.length, left = Math.max(0, Math.ceil((match.starts - now) / 1000)), wins = (id) => match.rounds.filter((r) => r.winner === id).length;
  React.useEffect(() => { if (match.starts - now <= 0) onDone?.(); }, [now]);
  const dist = (id, best) => h('b', { className: 'gx-dist' + (best ? ' best' : ''), children: fmt(last.meters[id] || 0) + ' m' });
  // 2v2 : distance de chaque joueur ; en doré celle qui compte pour l'équipe
  const one = (pid, side, sideWon) => { const v = last.byPlayer?.[pid]; if (v == null) return null; return h('b', { className: 'gx-dist' + (sideWon && v === last.meters[side] ? ' best' : ''), children: fmt(v) + ' m' }); };
  const title = 'Round ' + n + (replayed ? ' replayed' : drawn ? ' · Draw' : won ? ' won' : ' lost');
  const score = hs('div', { className: 'gx-score', children: [hs('b', { children: [wins(me), h('i', { children: '–' }), wins(opp.id)] }), h(Dots, { rounds: match.rounds, me })] });
  return h(Overlay, { tone: replayed || drawn ? '' : won ? 'is-win' : 'is-loss', label: title, children: [
    hs('header', { className: 'gx-head', children: [h('span', { className: 'gx-sub', children: subOf(match, teams) }), h('h2', { className: 'gx-title gx-outcome', children: title })] }, 'h'),
    teams ? hs('div', { className: 'gx-duel gx-duel-2v2', children: [
      h(Pair, { side: 'left', children: teams.mine.map((p) => h(Player, { renderName, p, side: 'left', say: chat[p.id], children: one(p.id, me, won) }, p.id)) }),
      score,
      h(Pair, { side: 'right', children: teams.opp.map((p) => h(Player, { renderName, p, side: 'right', children: one(p.id, opp.id, last.winner === opp.id) }, p.id)) })] }, 'd') :
    hs('div', { className: 'gx-duel', children: [h(Player, { renderName, p: you, side: 'left', say: chat[you.id], children: dist(you.id, won) }),
      score,
      h(Player, { renderName, p: opp, side: 'right', say: chat[opp.id], children: dist(opp.id, last.winner === opp.id) })] }, 'd'),
    hs('footer', { className: 'gx-foot', children: [h('span', { className: 'gx-wait', children: 'Round ' + (n + 1) + ' starts in' }), h('b', { className: 'gx-count small', children: left }, left), showSkip && h('button', { className: 'gx-btn gx-primary', onClick: onSkip, disabled: busy || skipDisabled, children: pendingAction === 'skip' ? 'Skipping…' : 'Skip' })] }, 'f'), chatBar] });
}

                         
function useCount(target, delay = 650, ms = 950) {
  const [v, set] = React.useState(reduced() ? target : 0);
  React.useEffect(() => { if (reduced()) return; let raf, t0; const id = setTimeout(() => { const step = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); set(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }, delay); return () => { clearTimeout(id); cancelAnimationFrame(raf); }; }, [target]);
  return v;
}
export function MatchResult({ match, me, rematchAction, onQueue, onReplay, onClose, onReport, chat = {}, chatBar, busy = false, renderName }) {
  const you = match.players.find((p) => p.id === me), opp = match.players.find((p) => p.id !== me), drawn = match.winner === null, won = match.winner === me;
  const delta = match.delta, shown = useCount(delta), wins = (id) => match.rounds.filter((r) => r.winner === id).length;
  const teams = duoTeams(match, you);
  const now = you.rating - delta + shown, after = rankOf(you.rating), span = after.next ? after.next.min - after.min : 1, fill = after.next ? Math.max(0, Math.min(100, (now - after.min) / span * 100)) : 100;
  return h(Overlay, { tone: drawn ? '' : won ? 'is-win' : 'is-loss', label: drawn ? 'Draw' : won ? 'Victory' : 'Defeat', children: [
    hs('header', { className: 'gx-head', children: [h('span', { className: 'gx-sub', children: subOf(match, teams) }), h('h2', { className: 'gx-title gx-outcome big', children: drawn ? 'Draw' : won ? 'Victory' : 'Defeat' })] }, 'h'),
    teams ? hs('div', { className: 'gx-duel gx-duel-2v2', children: [
      h(Pair, { side: 'left', children: teams.mine.map((p) => h(Player, { renderName, p, side: 'left', dim: !drawn && !won, say: chat[p.id], children: h('span', { className: 'gx-ready on', children: fmt(p.meters) + ' m · ' + (p.duoDelta >= 0 ? '+' : '−') + Math.abs(p.duoDelta) + ' Elo' }) }, p.id)) }),
      hs('div', { className: 'gx-score', children: [hs('b', { children: [wins(me), h('i', { children: '–' }), wins(opp.id)] }), h(Dots, { rounds: match.rounds, me })] }),
      h(Pair, { side: 'right', children: teams.opp.map((p) => h(Player, { renderName, p, side: 'right', dim: won, children: h('span', { className: 'gx-ready on', children: fmt(p.meters) + ' m · ' + (p.duoDelta >= 0 ? '+' : '−') + Math.abs(p.duoDelta) + ' Elo' }) }, p.id)) })] }, 'd') :
    hs('div', { className: 'gx-duel', children: [h(Player, { renderName, p: you, side: 'left', dim: !drawn && !won, say: chat[you.id] }),
      hs('div', { className: 'gx-score', children: [hs('b', { children: [wins(me), h('i', { children: '–' }), wins(opp.id)] }), h(Dots, { rounds: match.rounds, me })] }),
      h(Player, { renderName, p: opp, side: 'right', dim: won, say: chat[opp.id] })] }, 'd'),
    match.mode !== 'friendly' && hs('div', { className: 'gx-elo', children: [h('img', { src: badge(after.name), alt: '' }), hs('div', { className: 'gx-elo-main', children: [
      hs('div', { className: 'gx-elo-row', children: [h('strong', { children: after.name + ' · ' + fmt(now) }), h('span', { className: 'gx-delta ' + (delta >= 0 ? 'up' : 'down'), children: (delta >= 0 ? '+' : '−') + Math.abs(shown) + ' Elo' })] }),
      h('div', { className: 'gx-bar', children: h('i', { style: { width: fill + '%' } }) }),
      h('small', { children: after.next ? fmt(after.next.min - you.rating) + ' Elo to ' + after.next.name : 'Top rank' })] })] }, 'e'),
    hs('footer', { className: 'gx-foot', children: [match.mode === 'friendly' ? rematchAction : h('button', { className: 'gx-btn gx-primary', onClick: onQueue, disabled: busy || !onQueue, children: 'Find match' }), h('button', { className: 'gx-btn', onClick: onReplay, disabled: busy || !onReplay, children: 'Watch replay' }), h('button', { className: 'gx-btn', onClick: onClose, disabled: busy || !onClose, children: 'Back to lobby' }), onReport && match.status === 'complete' && h('button', { className: 'gx-btn gx-quiet', onClick: onReport, children: 'Report' })] }, 'f'), chatBar] });
}

                    
const TIER = {
  Pro: { tone: 'tier-champion', line: 'You reached Pro', from: 'Crystal' },
  'Grand Pro': { tone: 'tier-gp', line: 'You reached Grand Pro', from: 'Pro' },
  'Emerald': { tone: 'tier-emerald', line: 'Top 100 in the world', from: 'Grand Pro' },
};
export function RankUp({ rank, rating, onClose }) {
  const t = TIER[rank];
  React.useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return h('div', { className: 'gx-overlay gx-rankup ' + t.tone, role: 'dialog', 'aria-modal': true, 'aria-label': 'New rank: ' + rank, children: hs('section', { className: 'gx-rank-sheet', children: [
    hs('div', { className: 'gx-badge-wrap', children: [h('img', { className: 'gx-badge', src: bigBadge(rank === 'Grand Master' ? 'Grand Pro' : rank, t.top), alt: rank }), h('span', { className: 'gx-shine', style: { WebkitMaskImage: `url(${bigBadge(rank === 'Grand Master' ? 'Grand Pro' : rank, t.top)})`, maskImage: `url(${bigBadge(rank === 'Grand Master' ? 'Grand Pro' : rank, t.top)})` }, 'aria-hidden': true })] }),
    h('span', { className: 'gx-sub', children: 'New rank' }),
    h('h2', { className: 'gx-rank-name', children: rank }),
    h('p', { className: 'gx-rank-line', children: t.line + ' · ' + fmt(rating) + ' Elo' }),
    hs('div', { className: 'gx-climb', 'aria-label': t.from + ' to ' + rank, children: [h('img', { src: badge(t.from), alt: t.from }), h('span', { className: 'gx-climb-line', children: h('i', {}) }), h('img', { src: badge(rank === 'Grand Master' ? 'Grand Pro' : rank, t.top), alt: rank })] }),
    h('button', { className: 'gx-btn gx-primary', onClick: onClose, children: 'Continue' })] }) });
}
