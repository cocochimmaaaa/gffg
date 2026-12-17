-- Mode 2v2 : file à 4 joueurs, équipes équilibrées, Elo 2v2 séparé.
-- L'équipe dont le meilleur joueur va le plus loin gagne ; la manche s'arrête dès que
-- le résultat ne peut plus changer (équipe entièrement morte et dépassée).

alter table rs.accounts
  add column if not exists rating2 integer not null default 1000 check (rating2 >= 0),
  add column if not exists placements2 integer not null default 0,
  add column if not exists wins2 integer not null default 0,
  add column if not exists losses2 integer not null default 0,
  add column if not exists draws2 integer not null default 0;
create index if not exists accounts_rating2_idx on rs.accounts (rating2 desc) where not hidden;

alter table rs.matches add column if not exists kind text not null default '1v1' check (kind in ('1v1', '2v2'));
alter table rs.match_players add column if not exists team smallint;

alter table rs.queue drop constraint if exists queue_mode_check;
alter table rs.queue add constraint queue_mode_check check (mode in ('any', 'normal', 'blitz', '2v2'));

-- ------------------------------------------------------------ compte -------
create or replace function rs.account_json(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'name', a.name, 'rating', a.rating, 'placements', a.placements,
    'rank', rs.rank_of(a.rating, a.placements), 'position', rs.position_of(a.id),
    'wins', a.wins, 'losses', a.losses, 'draws', a.draws, 'rounds', a.rounds,
    'bestDistance', a.best_distance, 'totalDistance', a.total_distance,
    'coins', a.coins, 'owned', to_jsonb(a.owned), 'equipped', a.equipped, 'aura', a.aura,
    'backpack', a.backpack, 'badges', a.badges, 'isAdmin', a.is_admin,
    'createdAt', rs.ms(a.created_at),
    'duo', jsonb_build_object('rating', a.rating2, 'placements', a.placements2,
      'rank', rs.rank_of(a.rating2, a.placements2), 'wins', a.wins2, 'losses', a.losses2, 'draws', a.draws2,
      'position', case when a.placements2 < 5 or a.hidden then null else
        (select count(*)::int + 1 from rs.accounts b where not b.hidden and b.placements2 >= 5
          and (b.rating2 > a.rating2 or (b.rating2 = a.rating2 and b.name_key < a.name_key))) end))
  from rs.accounts a where a.id = p_id
$$;

-- ------------------------------------------------- vue d'un match 2v2 ------
-- Le site est conçu pour du 1v1 : on lui présente un duel « moi » contre « l'équipe
-- adverse » (meilleure distance des deux adversaires). Le détail des 4 joueurs est
-- dans "duo", affiché par /assets/rs-live.js.
create or replace function rs.match_view_2v2(p_match uuid, p_viewer uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  m rs.matches; me rs.match_players; my_team smallint; opp_id text;
  opp_name text; opp_rating int; opp_place int; opp_best int; opp_seq int; opp_dead boolean; opp_ready boolean;
  opp_delta int; my_rating int; my_won boolean; v_winner text; v jsonb; v_started bigint;
  results jsonb := '{}'::jsonb; telemetry jsonb; chat jsonb; duo jsonb; my_vote text; mate_vote text;
begin
  select * into m from rs.matches where id = p_match;
  if not found then return null; end if;
  select * into me from rs.match_players where match_id = m.id and account_id = p_viewer;
  my_team := coalesce(me.team, 1);
  opp_id := 'team-' || (3 - my_team)::text || '-' || m.id::text;

  select string_agg(mp.name, ' & ' order by mp.slot), round(avg(coalesce(mp.rating_after, mp.rating_before)))::int,
         min(mp.placements_before), max(coalesce(mp.final_meters, mp.live_meters)), sum(mp.live_seq)::int,
         bool_and(mp.finished), bool_and(mp.ready), round(avg(mp.delta))::int
    into opp_name, opp_rating, opp_place, opp_best, opp_seq, opp_dead, opp_ready, opp_delta
    from rs.match_players mp where mp.match_id = m.id and mp.team <> my_team;

  my_rating := coalesce(me.rating_after, me.rating_before, 1000);
  if me.finished then
    results := results || jsonb_build_object(p_viewer::text, jsonb_build_object(
      'playerId', p_viewer, 'meters', me.final_meters, 'reason', me.reason, 'finished', true));
  end if;
  if opp_dead then
    results := results || jsonb_build_object(opp_id, jsonb_build_object(
      'playerId', opp_id, 'meters', opp_best, 'reason', 'team-out', 'finished', true));
  end if;
  telemetry := '[]'::jsonb;
  if not coalesce(me.finished, true) then
    telemetry := telemetry || jsonb_build_array(jsonb_build_object('id', p_viewer, 'sequence', me.live_seq, 'meters', me.live_meters));
  end if;
  if not opp_dead then
    telemetry := telemetry || jsonb_build_array(jsonb_build_object('id', opp_id, 'sequence', opp_seq, 'meters', opp_best));
  end if;

  if m.status = 'complete' and m.winner is not null then
    my_won := exists (select 1 from rs.match_players where match_id = m.id and account_id = m.winner and team = my_team);
    v_winner := case when my_won then p_viewer::text else opp_id end;
  end if;

  select jsonb_agg(jsonb_build_object(
           'id', mp.account_id, 'name', mp.name, 'team', mp.team, 'mine', mp.team = my_team, 'me', mp.account_id = p_viewer,
           'meters', coalesce(mp.final_meters, mp.live_meters), 'finished', mp.finished, 'reason', mp.reason,
           'ready', mp.ready, 'rating', coalesce(mp.rating_after, mp.rating_before), 'delta', mp.delta)
           order by (mp.team = my_team) desc, (mp.account_id = p_viewer) desc, mp.slot)
    into duo from rs.match_players mp where mp.match_id = m.id;
  select max(vote) filter (where account_id = p_viewer), max(vote) filter (where account_id <> p_viewer and team = my_team)
    into my_vote, mate_vote from rs.match_players where match_id = m.id;

  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'playerId', case when mp.team = my_team then c.account_id::text else opp_id end,
           'player_id', case when mp.team = my_team then c.account_id::text else opp_id end,
           'name', c.name, 'text', c.text, 'created', rs.ms(c.created_at), 'at', rs.ms(c.created_at)) order by c.created_at), '[]'::jsonb)
    into chat
    from (select * from rs.match_chat where match_id = m.id order by created_at desc limit 60) c
    join rs.match_players mp on mp.match_id = m.id and mp.account_id = c.account_id;

  v_started := rs.ms(coalesce(m.started_at, m.ready_deadline + interval '10 seconds'));
  v := jsonb_build_object(
    'id', m.id, 'seriesId', m.id, 'mode', 'ranked', 'kind', '2v2', 'status', m.status, 'seed', m.seed,
    'roundNumber', 1, 'winsRequired', 1,
    'roundWins', jsonb_build_object(p_viewer::text, case when my_won then 1 else 0 end, opp_id, case when my_won = false then 1 else 0 end),
    'players', jsonb_build_array(
      jsonb_build_object('id', p_viewer, 'name', me.name, 'rating', my_rating,
        'rank', rs.rank_of(my_rating, me.placements_before + (me.rating_after is not null and me.placements_before < 5)::int), 'position', null),
      jsonb_build_object('id', opp_id, 'name', opp_name, 'rating', opp_rating, 'rank', rs.rank_of(opp_rating, opp_place),
        'position', null, 'anonymous', false)),
    'results', results, 'telemetry', telemetry,
    'ready', (case when me.ready then jsonb_build_array(p_viewer) else '[]'::jsonb end)
             || (case when opp_ready then jsonb_build_array(opp_id) else '[]'::jsonb end),
    'ready_deadline', rs.ms(m.ready_deadline), 'deadline', rs.ms(m.ready_deadline),
    'started', v_started, 'starts', v_started, 'created', rs.ms(m.created_at), 'createdAt', rs.ms(m.created_at),
    'serverNow', rs.ms(clock_timestamp()),
    'deltas', jsonb_strip_nulls(jsonb_build_object(p_viewer::text, me.delta, opp_id, opp_delta)),
    'ratingDeltas', jsonb_strip_nulls(jsonb_build_object(p_viewer::text, me.delta, opp_id, opp_delta)),
    'delta', coalesce(me.delta, 0),
    'chat', chat, 'blitz', m.blitz, 'modeHow', m.mode_how,
    'modeVote', jsonb_build_object('open', m.status = 'ready', 'mine', my_vote, 'theirs', mate_vote),
    'skipVotes', '[]'::jsonb, 'skipAvailable', false, 'liveChat', false,
    'integrity6', jsonb_build_object('v', 1, 'id', m.integ_id, 'key', m.integ_key, 'matchId', m.id,
                                     'playerId', p_viewer, 'build', 'undertow-8cde6d3738bca3aad392'),
    'duo', duo, 'rounds', '[]'::jsonb);
  if m.status in ('complete', 'void', 'cancelled') then
    v := v || jsonb_build_object('winner', v_winner, 'finished', rs.ms(m.ended_at), 'endedAt', rs.ms(m.ended_at),
                                 'endReason', m.end_reason);
  end if;
  if m.status = 'complete' then
    v := v || jsonb_build_object('rounds', jsonb_build_array(jsonb_build_object(
      'id', m.id, 'roundNumber', 1, 'status', 'complete', 'winner', v_winner, 'results', results,
      'meters', jsonb_build_object(p_viewer::text, me.final_meters, opp_id, opp_best))));
  end if;
  return v;
end $$;

-- la vue 1v1 renvoie vers la vue 2v2 quand il le faut
do $$
declare src text;
begin
  select pg_get_functiondef('rs.match_view(uuid,uuid)'::regprocedure) into src;
  if position('match_view_2v2' in src) = 0 then
    src := replace(src,
      E'  if not found then return null; end if;\n',
      E'  if not found then return null; end if;\n  if m.kind = ''2v2'' then return rs.match_view_2v2(p_match, p_viewer); end if;\n');
    execute src;
  end if;
end $$;

-- ------------------------------------------------- Elo 2v2 ------------------
create or replace function rs.complete_match_2v2(p_match uuid, p_winner_team smallint, p_reason text) returns void
language plpgsql set search_path = '' as $$
declare
  p record; a rs.accounts; my_avg numeric; opp_avg numeric; score numeric; expected numeric; k int; d int;
  v_winner uuid;
begin
  -- winner = le meilleur joueur de l'équipe gagnante (pour l'historique)
  select account_id into v_winner from rs.match_players
   where match_id = p_match and team = p_winner_team order by coalesce(final_meters, live_meters) desc limit 1;
  update rs.matches set status = 'complete', winner = v_winner, end_reason = p_reason, ended_at = now()
   where id = p_match and status = 'running';
  if not found then return; end if;
  -- ceux encore en course s'arrêtent : leur distance actuelle est gardée
  update rs.match_players set finished = true, final_meters = live_meters, reason = 'decided', finished_at = now()
   where match_id = p_match and not finished;

  perform 1 from rs.accounts where id in (select account_id from rs.match_players where match_id = p_match)
    order by id for update;

  for p in select * from rs.match_players where match_id = p_match loop
    select avg(rating_before) into my_avg from rs.match_players where match_id = p_match and team = p.team;
    select avg(rating_before) into opp_avg from rs.match_players where match_id = p_match and team <> p.team;
    select * into a from rs.accounts where id = p.account_id;
    score := case when p_winner_team is null then 0.5 when p_winner_team = p.team then 1 else 0 end;
    expected := 1 / (1 + power(10, (opp_avg - my_avg) / 400));
    k := case when p.placements_before < 5 then 40 else 24 end;
    d := round(k * (score - expected));
    if a.rating2 + d < 0 then d := -a.rating2; end if;
    update rs.accounts set
      rating2 = rating2 + d, placements2 = placements2 + 1,
      wins2 = wins2 + (score = 1)::int, losses2 = losses2 + (score = 0)::int, draws2 = draws2 + (score = 0.5)::int,
      best_distance = greatest(best_distance, coalesce(p.final_meters, 0)),
      total_distance = total_distance + coalesce(p.final_meters, 0),
      updated_at = now()
     where id = p.account_id;
    update rs.match_players set delta = d, rating_after = a.rating2 + d
     where match_id = p_match and account_id = p.account_id;
  end loop;
end $$;

create or replace function rs.advance_2v2(p_match uuid) returns void
language plpgsql set search_path = '' as $$
declare
  m rs.matches; n_players int; n_ready int; n_blitz int; n_normal int;
  t1_best int; t2_best int; t1_dead boolean; t2_dead boolean; t1_quit boolean; t2_quit boolean;
begin
  select * into m from rs.matches where id = p_match;
  if m.status = 'ready' then
    select count(*), count(*) filter (where ready), count(*) filter (where vote = 'blitz'), count(*) filter (where vote = 'normal')
      into n_players, n_ready, n_blitz, n_normal from rs.match_players where match_id = m.id;
    if n_ready >= n_players then
      update rs.matches set status = 'running',
        blitz = case when n_blitz > n_normal then true when n_normal > n_blitz then false else random() < 0.5 end,
        mode_how = case when n_blitz <> n_normal then 'vote' else 'wheel' end,
        started_at = now() + interval '4 seconds' where id = m.id;
    elsif now() > m.ready_deadline then
      update rs.matches set status = 'cancelled', ended_at = now(), end_reason = 'not-ready' where id = m.id;
      update rs.accounts set queue_cooldown_until = now() + interval '30 seconds'
       where id in (select account_id from rs.match_players where match_id = m.id and not ready);
      insert into rs.queue (account_id, mode, rating, joined_at, last_poll_at)
        select mp.account_id, '2v2', mp.rating_before, now(), now()
          from rs.match_players mp where mp.match_id = m.id and mp.ready
        on conflict (account_id) do nothing;
    end if;
    return;
  end if;

  if m.status <> 'running' or now() < m.started_at then return; end if;

  update rs.match_players set finished = true, final_meters = live_meters, reason = 'disconnect', finished_at = now()
   where match_id = m.id and not finished
     and greatest(coalesce(last_progress_at, m.started_at), m.started_at) < now() - interval '40 seconds';
  if now() > m.started_at + interval '25 minutes' then
    update rs.match_players set finished = true, final_meters = live_meters, reason = 'timeout', finished_at = now()
     where match_id = m.id and not finished;
  end if;

  select max(coalesce(final_meters, live_meters)) filter (where team = 1),
         max(coalesce(final_meters, live_meters)) filter (where team = 2),
         bool_and(finished) filter (where team = 1), bool_and(finished) filter (where team = 2),
         bool_and(finished and reason = 'quit') filter (where team = 1),
         bool_and(finished and reason = 'quit') filter (where team = 2)
    into t1_best, t2_best, t1_dead, t2_dead, t1_quit, t2_quit
    from rs.match_players where match_id = m.id;

  -- une équipe qui a entièrement abandonné perd
  if t1_quit and not t2_quit then perform rs.complete_match_2v2(m.id, 2::smallint, 'forfeit'); return; end if;
  if t2_quit and not t1_quit then perform rs.complete_match_2v2(m.id, 1::smallint, 'forfeit'); return; end if;

  if t1_dead and t2_dead then
    perform rs.complete_match_2v2(m.id,
      case when t1_best > t2_best then 1::smallint when t2_best > t1_best then 2::smallint end, 'distance');
  elsif t1_dead and t2_best > t1_best then
    perform rs.complete_match_2v2(m.id, 2::smallint, 'distance');
  elsif t2_dead and t1_best > t2_best then
    perform rs.complete_match_2v2(m.id, 1::smallint, 'distance');
  end if;
end $$;

do $$
declare src text;
begin
  select pg_get_functiondef('rs.advance(uuid)'::regprocedure) into src;
  if position('advance_2v2' in src) = 0 then
    src := replace(src,
      E'  select * into m from rs.matches where id = p_match;\n',
      E'  select * into m from rs.matches where id = p_match;\n  if m.kind = ''2v2'' then perform rs.advance_2v2(p_match); return; end if;\n');
    execute src;
  end if;
end $$;

-- ------------------------------------------------------------ file ---------
create or replace function public.rs_queue(p_token text, p_action text, p_mode text default 'any')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  acc rs.accounts;
  v_match uuid;
  e rs.queue;
  c rs.queue;
  v_mode text := case when p_mode in ('normal', 'blitz', '2v2') then p_mode else 'any' end;
  v_ids uuid[];
  v_waiting int;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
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
    insert into rs.queue (account_id, mode, rating)
      values (me, v_mode, case when v_mode = '2v2' then acc.rating2 else acc.rating end)
      on conflict (account_id) do update set mode = excluded.mode, rating = excluded.rating, last_poll_at = now(),
        joined_at = case when rs.queue.mode = excluded.mode then rs.queue.joined_at else now() end;
  else
    update rs.queue set last_poll_at = now() where account_id = me;
  end if;

  select * into e from rs.queue where account_id = me;
  if not found then
    return jsonb_build_object('queued', false, 'match', null, 'cooldownUntil',
      case when acc.queue_cooldown_until > now() then rs.ms(acc.queue_cooldown_until) else 0 end);
  end if;

  if e.mode = '2v2' then
    -- 4 joueurs : moi + les 3 plus anciens de la file 2v2
    select array_agg(account_id) into v_ids from (
      select account_id from rs.queue where mode = '2v2' and account_id <> me order by joined_at limit 3) x;
    if coalesce(array_length(v_ids, 1), 0) = 3 then
      v_ids := v_ids || me;
      delete from rs.queue where account_id = any(v_ids);
      insert into rs.matches (status, kind, seed, ready_deadline)
        values ('ready', '2v2', 1 + floor(random() * 1999999)::int, now() + interval '20 seconds')
        returning id into v_match;
      -- équipes équilibrées : 1er + 4e contre 2e + 3e (par Elo 2v2)
      insert into rs.match_players (match_id, account_id, slot, team, name, rating_before, placements_before, queue_mode)
        select v_match, id, rn, case when rn in (1, 4) then 1 else 2 end, name, rating2, placements2, '2v2'
          from (select a.*, row_number() over (order by a.rating2 desc, a.id)::smallint rn
                  from rs.accounts a where a.id = any(v_ids)) r;
      return jsonb_build_object('queued', false, 'wait', 0, 'match', rs.match_view(v_match, me));
    end if;
    select count(*) into v_waiting from rs.queue where mode = '2v2';
    return jsonb_build_object('queued', true, 'match', null, 'mode', '2v2', 'teamMode', '2v2',
      'waiting', v_waiting, 'needed', 4, 'joined', rs.ms(e.joined_at), 'since', rs.ms(e.joined_at),
      'wait', floor(extract(epoch from now() - e.joined_at))::int, 'botIn', 0);
  end if;

  select q.* into c from rs.queue q
   where q.account_id <> me and q.mode <> '2v2'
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

-- refus d'un match 2v2 : les autres retournent en file 2v2
do $$
declare src text;
begin
  select pg_get_functiondef('public.rs_match(text,text,text,jsonb)'::regprocedure) into src;
  if position('''2v2'' else queue_mode' in src) = 0 then
    src := replace(src,
      E'select account_id, queue_mode, rating_before from rs.match_players\n         where match_id = v_id and account_id <> me',
      E'select account_id, case when m.kind = ''2v2'' then ''2v2'' else queue_mode end, rating_before from rs.match_players\n         where match_id = v_id and account_id <> me');
    execute src;
  end if;
end $$;

-- --------------------------------------------------- classement 2v2 --------
create or replace function public.rs_leaderboard2(p_offset integer, p_limit integer) returns jsonb
language sql security definer stable set search_path = '' as $$
  with rows as (
    select a.id, a.name, a.rating2, a.placements2, a.wins2, a.losses2,
           row_number() over (order by a.rating2 desc, a.name_key) as position
      from rs.accounts a where not a.hidden and a.placements2 >= 5
  )
  select jsonb_build_object(
    'total', (select count(*) from rows),
    'players', coalesce((select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'rating', rating2, 'position', position,
        'rank', rs.rank_of(rating2, placements2), 'wins', wins2, 'losses', losses2) order by position)
      from (select * from rows order by position offset greatest(coalesce(p_offset, 0), 0)
             limit least(greatest(coalesce(p_limit, 25), 1), 100)) r), '[]'::jsonb))
$$;
revoke all on function public.rs_leaderboard2(integer, integer) from public;
grant execute on function public.rs_leaderboard2(integer, integer) to anon, authenticated, service_role;
revoke all on function rs.match_view_2v2(uuid, uuid), rs.complete_match_2v2(uuid, smallint, text), rs.advance_2v2(uuid)
  from public, anon, authenticated;
