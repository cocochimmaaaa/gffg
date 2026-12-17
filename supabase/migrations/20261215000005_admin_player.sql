-- Panneau admin : gérer n'importe quel joueur par son pseudo (badges, objets, pièces, Elo 1v1/2v2).
create or replace function public.rs_admin(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  v_target uuid;
  v_add text[]; v_remove text[];
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  if not exists (select 1 from rs.accounts where id = me and is_admin) then
    return rs.err(403, 'Réservé aux admins');
  end if;
  v_add := coalesce((select array_agg(x) from jsonb_array_elements_text(d -> 'add') x), '{}');
  v_remove := coalesce((select array_agg(x) from jsonb_array_elements_text(d -> 'remove') x), '{}');

  if d ? 'name' and p_action in ('grant-user', 'leaderboard', 'delete-account', 'lookup', 'player') then
    select id into v_target from rs.accounts where name_key = rs.slug(d ->> 'name');
    if v_target is null then return rs.err(404, 'Compte inconnu'); end if;
  else
    v_target := me;
  end if;

  if p_action = 'rating' then
    update rs.accounts set rating = greatest(0, least(5000, (d ->> 'rating')::int)),
           placements = greatest(5, placements) where id = me;

  elsif p_action in ('grant', 'grant-user', 'player') then
    if coalesce((d ->> 'reset')::boolean, false) then
      update rs.accounts set owned = '{}', equipped = 'none', aura = 'none' where id = v_target;
    end if;
    update rs.accounts set
      owned = array(select distinct x from unnest(owned || v_add) x where not (x = any(v_remove))),
      equipped = case when equipped = any(v_remove) then 'none' else equipped end,
      aura = case when aura = any(v_remove) then 'none' else aura end,
      coins = case when d ? 'coins' then greatest(0, (d ->> 'coins')::int) else coins end,
      badges = case when d ? 'badge' then badges || jsonb_build_object(d ->> 'badge', coalesce((d ->> 'on')::boolean, true))
                    else badges end,
      updated_at = now()
     where id = v_target;
    -- Elo 1v1 / 2v2 d'un joueur (le placer au moins aux 5 matchs de placement pour afficher le rang)
    if p_action = 'player' and d ? 'rating' then
      update rs.accounts set rating = greatest(0, least(5000, (d ->> 'rating')::int)), placements = greatest(5, placements)
       where id = v_target;
    end if;
    if p_action = 'player' and d ? 'rating2' then
      update rs.accounts set rating2 = greatest(0, least(5000, (d ->> 'rating2')::int)), placements2 = greatest(5, placements2)
       where id = v_target;
    end if;

  elsif p_action = 'badge' then
    update rs.accounts set badges = badges || jsonb_build_object(d ->> 'badge', coalesce((d ->> 'on')::boolean, true))
     where id = me;

  elsif p_action = 'leaderboard' then
    if d ->> 'action' = 'remove' then
      update rs.accounts set hidden = true where id = v_target;
    elsif d ->> 'action' = 'unrank' then
      update rs.accounts set rating = 1000, placements = 0, badges = badges || '{"topTen": false}'::jsonb where id = v_target;
    elsif d ->> 'action' = 'add' then
      update rs.accounts set hidden = false,
             rating = greatest(0, least(5000, coalesce((d ->> 'rating')::int, rating))) where id = v_target;
    else
      return rs.err(400, 'action requise');
    end if;

  elsif p_action = 'delete-account' then
    if v_target = me then return rs.err(400, 'Impossible de supprimer ton propre compte ici'); end if;
    delete from rs.accounts where id = v_target;

  elsif p_action = 'reset-accounts' then
    if not rs.check_admin_code(d ->> 'code') then return rs.err(403, 'Code requis'); end if;
    delete from rs.matches;
    delete from rs.queue;
    delete from rs.accounts where id <> me;
    update rs.accounts set rating = 1000, placements = 0, wins = 0, losses = 0, draws = 0, rounds = 0,
           best_distance = 0, total_distance = 0 where id = me;

  elsif p_action in ('state', 'lookup') then
    null;
  else
    return rs.err(404, 'Action inconnue');
  end if;

  return jsonb_build_object('ok', true, 'account', rs.account_json(me),
    'target', case when v_target is not null and exists (select 1 from rs.accounts where id = v_target) then rs.account_json(v_target) end,
    'leaderboard', (public.rs_leaderboard(0, 100)) -> 'players');
end $$;
