                                                                                
                                                                              
export function withMatchBadges(player, me, profile) {
  if (!player || player.anonymous || player.id === 'opponent') return player;
  const source = profile?.id === player.id ? profile : me?.id === player.id ? me : null;
  if (!source) return player;
  const result = { ...player };
  for (const key of ['isCreator', 'isSupporter']) if (typeof source[key] === 'boolean') result[key] = source[key];
  if (typeof source.isModerator === 'boolean') result.isModerator = source.isModerator;
  else if (source.role) result.isModerator = ['moderator', 'admin'].includes(source.role);
  if (Array.isArray(source.seasonBadges)) result.seasonBadges = source.seasonBadges;
  return result;
}

export function createBadgeLoader(fetcher = fetch) {
  const cache = new Map();
  return (matchId, id) => {
    if (!id || id === 'opponent') return Promise.resolve(null);
    const key = matchId + ':' + id;
    if (!cache.has(key)) {
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      const request = Promise.resolve().then(() => fetcher('/api/players/' + encodeURIComponent(id) + '/profile', { signal: AbortSignal.timeout(5000) }))
        .then(r => r.ok ? r.json() : null).then(v => v?.player?.id === id ? v.player : null).catch(() => null)
        .then(v => { if (!v) cache.delete(key); return v; });
      cache.set(key, request);
    }
    return cache.get(key);
  };
}
