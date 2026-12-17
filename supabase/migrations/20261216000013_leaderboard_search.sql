-- Recherche d'un joueur dans le classement (onglet Leaderboard), en 1v1 ou en 2v2.
create or replace function public.rs_leaderboard_search(p_name text, p_mode text default '1v1')
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by (x ->> 'position')::int nulls last, x ->> 'name'), '[]'::jsonb) from (
    select case when p_mode = '2v2' then jsonb_build_object(
             'id', a.id, 'name', a.name, 'rating', a.rating2, 'rank', rs.rank_of(a.rating2, a.placements2),
             'wins', a.wins2, 'losses', a.losses2, 'position', (rs.account_json(a.id) -> 'duo' ->> 'position')::int)
           else jsonb_build_object(
             'id', a.id, 'name', a.name, 'rating', a.rating, 'rank', rs.rank_of(a.rating, a.placements),
             'wins', a.wins, 'losses', a.losses, 'position', rs.position_of(a.id)) end x
      from rs.accounts a
     where not a.hidden and length(btrim(coalesce(p_name, ''))) >= 2
       and lower(a.name) like '%' || replace(replace(lower(btrim(p_name)), '%', ''), '_', '\_') || '%'
     order by a.name limit 20) t
$$;
revoke all on function public.rs_leaderboard_search(text, text) from public;
grant execute on function public.rs_leaderboard_search(text, text) to anon, authenticated, service_role;
