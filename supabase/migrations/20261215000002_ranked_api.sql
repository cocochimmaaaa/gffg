-- Ranked Surfers : API appelée par le serveur (/api/*) via supabase.rpc().
-- Chaque fonction est SECURITY DEFINER et vérifie elle-même le jeton de session :
-- même appelée directement avec la clé publique, elle n'accorde rien de plus que le site.

create table if not exists rs.settings (key text primary key, value text not null);
alter table rs.settings enable row level security;

create or replace function rs.err(p_status int, p_message text, p_extra jsonb default '{}'::jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('error', p_message, 'status', p_status) || p_extra
$$;

create or replace function rs.check_admin_code(p_code text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from rs.settings where key = 'admin_code_hash'
                  and value = extensions.crypt(lower(trim(coalesce(p_code, ''))), value))
$$;

-- --------------------------------------------------------------- comptes ---
create or replace function public.rs_auth(p_name text, p_password text, p_register boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(btrim(coalesce(p_name, '')), 24);
  v_key text := rs.slug(left(btrim(coalesce(p_name, '')), 24));
  v_pass text := coalesce(p_password, '');
  acc rs.accounts;
  v_token text;
  v_created boolean := false;
begin
  if length(v_name) < 2 or length(v_key) < 2 then
    return rs.err(400, 'Pseudo : 2 caractères minimum (lettres ou chiffres).');
  end if;
  if length(v_pass) < 6 or length(v_pass) > 128 then
    return rs.err(400, 'Mot de passe : 6 caractères minimum.');
  end if;

  select * into acc from rs.accounts where name_key = v_key for update;
  if p_register then
    if found then
      return rs.err(409, 'Ce pseudo est déjà pris. Connecte-toi avec « Se connecter ».', '{"code":"taken"}');
    end if;
    insert into rs.accounts (name, name_key, pass_hash)
      values (v_name, v_key, extensions.crypt(v_pass, extensions.gen_salt('bf', 10)))
      returning * into acc;
    v_created := true;
  else
    if not found then
      return rs.err(404, 'Compte introuvable. Crée un compte avec « Créer un compte ».', '{"code":"unknown"}');
    end if;
    if acc.locked_until is not null and acc.locked_until > now() then
      return rs.err(429, 'Trop d''essais. Réessaie dans quelques minutes.');
    end if;
    if acc.pass_hash <> extensions.crypt(v_pass, acc.pass_hash) then
      update rs.accounts set failed_logins = failed_logins + 1,
        locked_until = case when failed_logins + 1 >= 8 then now() + interval '10 minutes' else locked_until end
       where id = acc.id;
      return rs.err(401, 'Mot de passe incorrect.');
    end if;
    update rs.accounts set failed_logins = 0, locked_until = null, last_seen_at = now() where id = acc.id;
  end if;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into rs.sessions (token_hash, account_id)
    values (encode(extensions.digest(v_token, 'sha256'), 'hex'), acc.id);
  delete from rs.sessions where account_id = acc.id and expires_at < now();
  return jsonb_build_object('ok', true, 'token', v_token, 'created', v_created, 'account', rs.account_json(acc.id));
end $$;

create or replace function public.rs_logout(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from rs.sessions where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
  return jsonb_build_object('ok', true);
end $$;

-- compte de la session (null si déconnecté)
create or replace function public.rs_session(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := rs.session_account(p_token);
begin
  if v_id is null then return null; end if;
  return rs.account_json(v_id);
end $$;

create or replace function public.rs_profile(p_id text) returns jsonb
language plpgsql security definer stable set search_path = '' as $$
declare v_id uuid; j jsonb;
begin
  begin v_id := p_id::uuid; exception when others then
    select id into v_id from rs.accounts where name_key = rs.slug(p_id);
  end;
  if v_id is null then return null; end if;
  j := rs.account_json(v_id);
  if j is null then return null; end if;
  return j - 'coins' - 'isAdmin';
end $$;

create or replace function public.rs_online() returns integer
language sql security definer stable set search_path = '' as $$
  select greatest(1, count(*)::int) from rs.accounts where last_seen_at > now() - interval '90 seconds'
$$;

create or replace function public.rs_leaderboard(p_offset integer, p_limit integer) returns jsonb
language sql security definer stable set search_path = '' as $$
  with rows as (
    select a.id, a.name, a.rating, a.placements, a.wins, a.losses,
           row_number() over (order by a.rating desc, a.name_key) as position
      from rs.accounts a
     where not a.hidden and a.placements >= 5
  )
  select jsonb_build_object(
    'total', (select count(*) from rows),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'rating', rating, 'position', position,
        'rank', rs.rank_of(rating, placements), 'wins', wins, 'losses', losses) order by position)
      from (select * from rows order by position offset greatest(coalesce(p_offset, 0), 0)
             limit least(greatest(coalesce(p_limit, 25), 1), 100)) r), '[]'::jsonb))
$$;

-- -------------------------------------------------------- matchmaking ------
create or replace function public.rs_queue(p_token text, p_action text, p_mode text default 'any')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  acc rs.accounts;
  v_match uuid;
  e rs.queue;
  c rs.queue;
  v_mode text := case when p_mode in ('normal', 'blitz') then p_mode else 'any' end;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  -- un seul appariement à la fois dans toute la base : aucun joueur ne peut être pris deux fois
  perform pg_advisory_xact_lock(727001);

  v_match := rs.active_match(me);
  if p_action = 'leave' then
    delete from rs.queue where account_id = me;
    return jsonb_build_object('queued', false, 'match', case when v_match is null then null else rs.match_view(v_match, me) end);
  end if;
  if v_match is not null then
    delete from rs.queue where account_id = me;
    return jsonb_build_object('queued', false, 'wait', 0, 'match', rs.match_view(v_match, me));
  end if;

  delete from rs.queue where last_poll_at < now() - interval '25 seconds';
  delete from rs.sessions where expires_at < now() and random() < 0.05;
  select * into acc from rs.accounts where id = me;

  if p_action = 'join' then
    if acc.queue_cooldown_until > now() then
      return rs.err(429, 'Queue cooldown', jsonb_build_object('queued', false, 'match', null,
        'cooldownUntil', rs.ms(acc.queue_cooldown_until)));
    end if;
    insert into rs.queue (account_id, mode, rating) values (me, v_mode, acc.rating)
      on conflict (account_id) do update set mode = excluded.mode, rating = excluded.rating, last_poll_at = now();
  else
    update rs.queue set last_poll_at = now() where account_id = me;
  end if;

  select * into e from rs.queue where account_id = me;
  if not found then
    return jsonb_build_object('queued', false, 'match', null, 'cooldownUntil',
      case when acc.queue_cooldown_until > now() then rs.ms(acc.queue_cooldown_until) else 0 end);
  end if;

  -- adversaire : modes compatibles, écart d'Elo qui s'élargit avec l'attente
  select q.* into c from rs.queue q
   where q.account_id <> me
     and (e.mode = 'any' or q.mode = 'any' or q.mode = e.mode)
     and abs(q.rating - e.rating) <= 150 + 20 * extract(epoch from now() - least(q.joined_at, e.joined_at))
   order by abs(q.rating - e.rating), q.joined_at
   limit 1;

  if found then
    delete from rs.queue where account_id in (me, c.account_id);
    insert into rs.matches (status, seed, ready_deadline)
      values ('ready', 1 + floor(random() * 1999999)::int, now() + interval '15 seconds')
      returning id into v_match;
    insert into rs.match_players (match_id, account_id, slot, name, rating_before, placements_before, queue_mode)
      select v_match, a.id, case when a.id = c.account_id then 1 else 2 end, a.name, a.rating, a.placements,
             case when a.id = me then e.mode else c.mode end
        from rs.accounts a where a.id in (me, c.account_id);
    return jsonb_build_object('queued', false, 'wait', 0, 'match', rs.match_view(v_match, me));
  end if;

  return jsonb_build_object('queued', true, 'match', null, 'mode', e.mode, 'oneQueue', e.mode = 'any',
    'joined', rs.ms(e.joined_at), 'since', rs.ms(e.joined_at),
    'wait', floor(extract(epoch from now() - e.joined_at))::int, 'botIn', 0,
    'ratingRange', 150 + 20 * floor(extract(epoch from now() - e.joined_at))::int);
end $$;

-- --------------------------------------------------------------- matchs ----
create or replace function public.rs_match(p_token text, p_match text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  v_id uuid;
  m rs.matches;
  mp rs.match_players;
  d jsonb := coalesce(p_data, '{}'::jsonb);
  v_meters integer; v_seq integer; v_cap integer; v_reason text; v_text text; v_msg jsonb; v_chat_id uuid;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  begin v_id := p_match::uuid; exception when others then return rs.err(404, 'Unknown match'); end;

  select * into m from rs.matches where id = v_id for update;
  if not found then return rs.err(404, 'Unknown match'); end if;
  perform rs.advance(v_id);
  select * into m from rs.matches where id = v_id;
  select * into mp from rs.match_players where match_id = v_id and account_id = me;

  if coalesce(p_action, '') in ('', 'get', 'results', 'replays') then
    return jsonb_build_object('match', rs.match_view(v_id, me));
  end if;
  if mp.account_id is null then return rs.err(403, 'Tu ne joues pas ce match'); end if;

  if p_action in ('ready', 'accept') then
    if m.status = 'ready' then
      update rs.match_players set ready = true where match_id = v_id and account_id = me;
      perform rs.advance(v_id);
    end if;

  elsif p_action = 'decline' or (p_action = 'forfeit' and m.status = 'ready') then
    if m.status = 'ready' then
      update rs.matches set status = 'cancelled', ended_at = now(), end_reason = 'declined' where id = v_id;
      update rs.accounts set queue_cooldown_until = now() + interval '30 seconds' where id = me;
      insert into rs.queue (account_id, mode, rating)
        select account_id, queue_mode, rating_before from rs.match_players
         where match_id = v_id and account_id <> me
        on conflict (account_id) do nothing;
    end if;

  elsif p_action = 'mode-vote' then
    if m.status <> 'ready' then return rs.err(409, 'Le vote est fermé'); end if;
    if d ->> 'vote' not in ('normal', 'blitz') then return rs.err(400, 'Vote invalide'); end if;
    update rs.match_players set vote = d ->> 'vote' where match_id = v_id and account_id = me;

  elsif p_action = 'claim' then
    if m.status = 'running' and not mp.finished then
      if mp.claim_token is not null and mp.claim_token <> coalesce(d ->> 'token', '') and mp.live_seq > 0
         and mp.last_progress_at > now() - interval '15 seconds' then
        return rs.err(409, 'This run is open in another tab.');
      end if;
      update rs.match_players set claim_token = d ->> 'token',
             last_progress_at = greatest(coalesce(last_progress_at, now()), now())
       where match_id = v_id and account_id = me;
    end if;

  elsif p_action in ('progress', 'telemetry', 'finish', 'forfeit') then
    if m.status = 'running' and not mp.finished then
      v_meters := greatest(0, least(coalesce(floor((d ->> 'meters')::numeric)::int, 0), 2000000000));
      v_seq := greatest(0, least(coalesce((d ->> 'seq')::numeric::int, 0), 2000000000));
      -- plafond anti-triche : distance impossible pour le temps écoulé
      v_cap := 60 + greatest(0, floor(extract(epoch from now() - m.started_at) * 90))::int;
      -- la séquence avance à chaque nouvelle distance : le client adverse l'utilise pour trier
      update rs.match_players set
        live_seq = live_seq + (least(v_meters, v_cap) > live_meters)::int,
        live_meters = greatest(live_meters, least(v_meters, v_cap)),
        last_progress_at = now()
       where match_id = v_id and account_id = me;
      if p_action in ('finish', 'forfeit') then
        v_reason := case when p_action = 'forfeit' or d ->> 'reason' in ('quit', 'forfeit', 'leave') then 'quit'
                         else left(coalesce(nullif(d ->> 'reason', ''), 'complete'), 24) end;
        update rs.match_players set finished = true, final_meters = live_meters, reason = v_reason, finished_at = now()
         where match_id = v_id and account_id = me;
      end if;
      perform rs.advance(v_id);
    end if;

  elsif p_action = 'chat' then
    v_text := left(btrim(coalesce(d ->> 'text', '')), 240);
    if v_text = '' then return rs.err(400, 'Message vide'); end if;
    if exists (select 1 from rs.match_chat where match_id = v_id and account_id = me
                and created_at > now() - interval '800 milliseconds') then
      return rs.err(429, 'Doucement !');
    end if;
    begin v_chat_id := (d ->> 'id')::uuid; exception when others then v_chat_id := null; end;
    insert into rs.match_chat (id, match_id, account_id, name, text)
      values (coalesce(v_chat_id, gen_random_uuid()), v_id, me, mp.name, v_text)
      on conflict (id) do nothing
      returning jsonb_build_object('id', id, 'playerId', account_id, 'player_id', account_id, 'name', name,
                                   'text', text, 'created', rs.ms(created_at), 'at', rs.ms(created_at)) into v_msg;
    return jsonb_build_object('message', v_msg, 'match', rs.match_view(v_id, me));

  elsif p_action in ('skip', 'start', 'diagnostics', 'events') then
    null;
  else
    return rs.err(404, 'Action inconnue');
  end if;

  return jsonb_build_object('match', rs.match_view(v_id, me));
end $$;

create or replace function public.rs_history(p_token text, p_limit integer default 30) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := rs.session_account(p_token);
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  return coalesce((select jsonb_agg(rs.match_view(x.id, me) order by x.created_at desc)
    from (select m.id, m.created_at from rs.matches m join rs.match_players mp on mp.match_id = m.id
           where mp.account_id = me and m.status in ('running', 'complete', 'void')
           order by m.created_at desc limit least(greatest(coalesce(p_limit, 30), 1), 50)) x), '[]'::jsonb);
end $$;

-- ------------------------------------------------- compte / boutique -------
create or replace function public.rs_account(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  acc rs.accounts;
  v_name text; v_key text; v_eq text; v_aura text;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  select * into acc from rs.accounts where id = me for update;

  if p_action = 'rename' then
    v_name := left(btrim(coalesce(d ->> 'name', '')), 24);
    v_key := rs.slug(v_name);
    if length(v_name) < 2 or length(v_key) < 2 then return rs.err(400, 'Pseudo invalide'); end if;
    if exists (select 1 from rs.accounts where name_key = v_key and id <> me) then
      return rs.err(409, 'Ce pseudo est déjà pris');
    end if;
    if exists (select 1 from rs.match_players mp join rs.matches m on m.id = mp.match_id
                where mp.account_id = me and m.status in ('ready', 'running')) then
      return rs.err(409, 'Termine ton match avant de changer de pseudo');
    end if;
    update rs.accounts set name = v_name, name_key = v_key, updated_at = now() where id = me;

  elsif p_action = 'equip' then
    v_eq := coalesce(d ->> 'equipped', acc.equipped);
    v_aura := coalesce(d ->> 'aura', acc.aura);
    if v_eq <> 'none' and not (v_eq = any(acc.owned)) then return rs.err(400, 'You do not own that item'); end if;
    if v_aura <> 'none' and not (v_aura = any(acc.owned)) then return rs.err(400, 'You do not own that item'); end if;
    update rs.accounts set equipped = v_eq, aura = v_aura, updated_at = now() where id = me;

  elsif p_action = 'pumpkin' then
    update rs.accounts set badges = badges || '{"pumpkin": true}'::jsonb where id = me;

  elsif p_action = 'password' then
    if acc.pass_hash <> extensions.crypt(coalesce(d ->> 'current', ''), acc.pass_hash) then
      return rs.err(401, 'Mot de passe actuel incorrect');
    end if;
    if length(coalesce(d ->> 'password', '')) < 6 then return rs.err(400, 'Mot de passe : 6 caractères minimum.'); end if;
    update rs.accounts set pass_hash = extensions.crypt(d ->> 'password', extensions.gen_salt('bf', 10)) where id = me;
    delete from rs.sessions where account_id = me
      and token_hash <> encode(extensions.digest(p_token, 'sha256'), 'hex');

  elsif p_action = 'redeem' then
    if rs.check_admin_code(d ->> 'code') then
      update rs.accounts set is_admin = true where id = me;
      return jsonb_build_object('ok', true, 'admin', true);
    end if;
    return jsonb_build_object('ok', false, 'admin', false);

  else
    return rs.err(404, 'Action inconnue');
  end if;
  return jsonb_build_object('ok', true, 'account', rs.account_json(me));
end $$;

-- ----------------------------------------------------------------- admin ---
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

  if d ? 'name' and p_action in ('grant-user', 'leaderboard', 'delete-account') then
    select id into v_target from rs.accounts where name_key = rs.slug(d ->> 'name');
    if v_target is null then return rs.err(404, 'Compte inconnu'); end if;
  else
    v_target := me;
  end if;

  if p_action = 'rating' then
    update rs.accounts set rating = greatest(0, least(5000, (d ->> 'rating')::int)),
           placements = greatest(5, placements) where id = me;

  elsif p_action in ('grant', 'grant-user') then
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

  elsif p_action = 'state' then
    null;
  else
    return rs.err(404, 'Action inconnue');
  end if;

  return jsonb_build_object('ok', true, 'account', rs.account_json(me),
    'leaderboard', (public.rs_leaderboard(0, 100)) -> 'players');
end $$;

-- ------------------------------------------------------------- droits ------
revoke all on all functions in schema rs from public, anon, authenticated;
revoke all on all tables in schema rs from public, anon, authenticated;
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'rs\_%'
  loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated, service_role', f);
  end loop;
end $$;
