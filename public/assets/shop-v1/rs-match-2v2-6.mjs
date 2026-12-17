                                                                                                                  
                                                                                                       
import { r as React, j as jsx } from '/assets/client-Pp6hiLUC.js';
import { MatchExperience } from '/assets/shop-v1/match-live-2v2-6.mjs';
import { RankUp } from '/assets/shop-v1/screens-2v2-6.mjs';
import {withMatchBadges, createBadgeLoader} from '/assets/shop-v1/match-badges-c60a95c55712aabd8852.mjs';
export const loadBadges = createBadgeLoader();
const h = jsx.jsx;
const looks = new Map();
const look = (key, id) => {
  if (!looks.has(key)) {
    if (looks.size >= 64) looks.delete(looks.keys().next().value);
    looks.set(key, fetch('/api/shop/look/' + encodeURIComponent(id)).then((r) => r.ok ? r.json() : null).catch(() => null).then((v) => { if (!v) looks.delete(key); return v; }));
  }
  return looks.get(key);
};

export function RSMatch(props) {
  const m = props.match, me = props.me, [found, setFound] = React.useState({});
                                                                       
  const identities = JSON.stringify((m.players || []).filter((p) => p.id !== 'opponent' && !p.anonymous).map((p) => p.id));
  React.useEffect(() => {
    let alive = true;
    Promise.all(JSON.parse(identities).map((id) => look(m.id + ':' + id, id).then((v) => [id, v]))).then((e) => alive && setFound(Object.fromEntries(e.filter(([, v]) => v))));
    return () => { alive = false; };
  }, [m.id, identities]);
  const [profiles, setProfiles] = React.useState({});
  const badgeMatchId = m.seriesId || m.id;
  React.useEffect(() => {
    let alive = true;
    setProfiles({});
                                                                                       
    for (const id of JSON.parse(identities).filter(id => id !== me?.id)) {
      loadBadges(badgeMatchId, id).then(profile => {
        if (alive && profile) setProfiles(before => ({ ...before, [id]: profile }));
      });
    }
    return () => { alive = false; };
  }, [badgeMatchId, identities, me?.id]);
  const players = (m.players || []).map(p => withMatchBadges(p, me, profiles[p.id]))
    .map((p) => found[p.id] ? { ...p, skin: found[p.id].skin, cosmetics: { back: found[p.id].back, aura: found[p.id].aura } } : p)
    .sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : 0));
  return h(MatchExperience, { ...props, match: { ...m, players } });
}

                                                                                                                 
const ORDER = ['Unranked', 'Bronze', 'Silver', 'Gold', 'Crystal', 'Pro', 'Grand Pro', 'Emerald'];
export function RSRankWatch({ player }) {
  const [show, setShow] = React.useState(null);
  const label = player?.id ? (player.rank) : null;
  React.useEffect(() => {
    if (!label || !ORDER.includes(label)) return;
    const key = 'rs-rank-seen:' + player.id;
    let before = null; try { before = localStorage.getItem(key); localStorage.setItem(key, label); } catch {}
    if (before && ORDER.indexOf(label) > ORDER.indexOf(before) && ['Crystal', 'Pro', 'Grand Pro', 'Emerald'].includes(label)) setShow({ rank: label, rating: player.rating });
  }, [player?.id, label]);
  return show ? h(RankUp, { rank: show.rank, rating: show.rating, onClose: () => setShow(null) }) : null;
}
