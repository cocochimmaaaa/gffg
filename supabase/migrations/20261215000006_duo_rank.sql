-- Le rang de chaque joueur dans la liste 2v2 (écrans « Match found » et fin de match).
do $$
declare src text;
begin
  select pg_get_functiondef('rs.match_view_2v2(uuid,uuid)'::regprocedure) into src;
  if position('''rank'', rs.rank_of(coalesce(mp.rating_after, mp.rating_before), mp.placements_before' in src) = 0 then
    src := replace(src,
      $r$'ready', mp.ready, 'rating', coalesce(mp.rating_after, mp.rating_before), 'delta', mp.delta)$r$,
      $r$'ready', mp.ready, 'rating', coalesce(mp.rating_after, mp.rating_before), 'delta', mp.delta,
           'rank', rs.rank_of(coalesce(mp.rating_after, mp.rating_before), mp.placements_before + (mp.rating_after is not null)::int))$r$);
    execute src;
  end if;
end $$;
