-- Matchs en plusieurs manches : le premier à 3 manches gagnées remporte le match
-- (Ranked 1v1, Ranked 2v2 et duels de cup).
--
-- Une ligne rs.matches = toute la série. Chaque manche a son propre identifiant (round_id) :
-- c'est lui que le site voit comme « id » du match (le jeu redémarre quand il change),
-- la série garde son identifiant dans « seriesId ». Les manches finies sont archivées dans
-- rs.match_rounds. L'Elo ne bouge qu'une fois, à la fin de la série.

alter table rs.matches add column if not exists round_number smallint not null default 1;
alter table rs.matches add column if not exists round_id uuid not null default gen_random_uuid();
alter table rs.matches add column if not exists wins_required smallint not null default 3;
create unique index if not exists matches_round_id_idx on rs.matches (round_id);
alter table rs.match_players add column if not exists round_wins smallint not null default 0;

create table if not exists rs.match_rounds (
  id uuid primary key,
  match_id uuid not null references rs.matches(id) on delete cascade,
  round_number smallint not null,
  winner uuid,
  winner_team smallint,
  reason text,
  meters jsonb not null default '{}'::jsonb,
  reasons jsonb not null default '{}'::jsonb,
  ended_at timestamptz not null default now()
);
create index if not exists match_rounds_match_idx on rs.match_rounds (match_id, round_number);
alter table rs.match_rounds enable row level security;

-- outil : remplace un morceau de texte dans une fonction existante (échoue si absent)
create or replace function rs._patch(p_fn regprocedure, p_old text, p_new text) returns void
language plpgsql set search_path = '' as $$
declare src text := pg_get_functiondef(p_fn);
begin
  if position(p_old in src) = 0 then raise exception 'patch introuvable dans % : %', p_fn, left(p_old, 80); end if;
  execute replace(src, p_old, p_new);
end $$;

-- ------------------------------------------------------- fin d'une manche ---
create or replace function rs.end_round(p_match uuid, p_winner uuid, p_team smallint, p_reason text) returns void
language plpgsql set search_path = '' as $$
declare
  m rs.matches; v_top int; v_lead uuid; v_lead_team smallint; n_top int;
begin
  select * into m from rs.matches where id = p_match for update;
  if not found or m.status <> 'running' then return; end if;

  -- ceux encore en course s'arrêtent à leur distance actuelle
  update rs.match_players set finished = true, final_meters = live_meters, reason = 'decided', finished_at = now()
   where match_id = m.id and not finished;

  insert into rs.match_rounds (id, match_id, round_number, winner, winner_team, reason, meters, reasons)
    select m.round_id, m.id, m.round_number, p_winner, p_team, p_reason,
           jsonb_object_agg(account_id, coalesce(final_meters, live_meters, 0)),
           jsonb_object_agg(account_id, coalesce(reason, ''))
      from rs.match_players where match_id = m.id
    on conflict (id) do nothing;
  if not found then return; end if;  -- manche déjà enregistrée

  -- statistiques de distance : comptées à chaque manche
  update rs.accounts x set rounds = x.rounds + 1,
         best_distance = greatest(x.best_distance, coalesce(mp.final_meters, 0)),
         total_distance = x.total_distance + coalesce(mp.final_meters, 0),
         updated_at = now()
    from rs.match_players mp where mp.match_id = m.id and mp.account_id = x.id;

  if m.kind = '2v2' then
    if p_team is not null then
      update rs.match_players set round_wins = round_wins + 1 where match_id = m.id and team = p_team;
    end if;
  elsif p_winner is not null then
    update rs.match_players set round_wins = round_wins + 1 where match_id = m.id and account_id = p_winner;
  end if;

  -- personne n'a joué la manche (tous déconnectés) : on n'en rejoue pas d'autre
  if not exists (select 1 from rs.match_players where match_id = m.id and coalesce(reason, '') <> 'disconnect') then
    v_top := m.wins_required;  -- force la fin ci-dessous
    update rs.matches set round_number = 9 where id = m.id;
    m.round_number := 9;
  -- le perdant était absent deux manches de suite : il perd le match par forfait
  elsif m.round_number > 1 and (p_winner is not null or p_team is not null) and not exists (
      select 1 from rs.match_players mp
       where mp.match_id = m.id
         and (case when m.kind = '2v2' then mp.team <> p_team else mp.account_id <> p_winner end)
         and not (coalesce(mp.reason, '') = 'disconnect'
                  and coalesce((select r.reasons ->> mp.account_id::text from rs.match_rounds r
                                 where r.match_id = m.id and r.round_number = m.round_number - 1), '') = 'disconnect')) then
    p_reason := 'forfeit';
  end if;

  -- abandon : tout le match s'arrête
  if p_reason = 'forfeit' then
    if m.kind = '2v2' then perform rs.complete_match_2v2(m.id, p_team, 'forfeit');
    else perform rs.complete_match(m.id, p_winner, 'forfeit'); end if;
    return;
  end if;

  select max(round_wins) into v_top from rs.match_players where match_id = m.id;
  if v_top >= m.wins_required or m.round_number >= 9 then
    -- 9 manches au maximum (égalités en boucle) : celui qui mène gagne, sinon match nul
    if m.kind = '2v2' then
      select count(distinct team) into n_top from rs.match_players where match_id = m.id and round_wins = v_top;
      select team into v_lead_team from rs.match_players where match_id = m.id and round_wins = v_top limit 1;
      perform rs.complete_match_2v2(m.id, case when n_top = 1 then v_lead_team end, 'rounds');
    else
      select count(*) into n_top from rs.match_players where match_id = m.id and round_wins = v_top;
      select account_id into v_lead from rs.match_players where match_id = m.id and round_wins = v_top limit 1;
      perform rs.complete_match(m.id, case when n_top = 1 then v_lead end, 'rounds');
    end if;
    return;
  end if;

  -- manche suivante dans 8 s (écran « Round x won/lost », puis compte à rebours)
  update rs.matches set round_number = round_number + 1, round_id = gen_random_uuid(),
         seed = 1 + floor(random() * 1999999)::int, started_at = now() + interval '8 seconds'
   where id = m.id;
  update rs.match_players set finished = false, final_meters = null, reason = null, finished_at = null,
         live_meters = 0, live_seq = 0, last_progress_at = null, claim_token = null
   where match_id = m.id;
end $$;

create or replace function rs.end_round_1v1(p_match uuid, p_winner uuid, p_reason text) returns void
language sql set search_path = '' as $$ select rs.end_round(p_match, p_winner, null::smallint, p_reason) $$;
create or replace function rs.end_round_2v2(p_match uuid, p_team smallint, p_reason text) returns void
language sql set search_path = '' as $$ select rs.end_round(p_match, null::uuid, p_team, p_reason) $$;

-- les décisions de manche passent par end_round au lieu de finir le match directement
-- (remplace toutes les occurrences d'un coup)
select rs._patch('rs.advance(uuid)', 'rs.complete_match(m.id,', 'rs.end_round_1v1(m.id,');
select rs._patch('rs.advance_2v2(uuid)', 'rs.complete_match_2v2(m.id,', 'rs.end_round_2v2(m.id,');

-- les distances sont comptées par manche (end_round) : plus à la fin du match
select rs._patch('rs.complete_match(uuid,uuid,text)',
  E'    update rs.accounts x set best_distance = greatest(x.best_distance, coalesce(mp.final_meters, 0))\n      from rs.match_players mp where mp.match_id = p_match and mp.account_id = x.id;\n', '');
select rs._patch('rs.complete_match(uuid,uuid,text)',
  E'      rounds = rounds + 1,\n      best_distance = greatest(best_distance, coalesce(p.final_meters, 0)),\n      total_distance = total_distance + coalesce(p.final_meters, 0),\n', '');
select rs._patch('rs.complete_match_2v2(uuid,smallint,text)',
  E'      best_distance = greatest(best_distance, coalesce(p.final_meters, 0)),\n      total_distance = total_distance + coalesce(p.final_meters, 0),\n', '');

-- ------------------------------------------------- manches finies (affichage) --
create or replace function rs.rounds_json(p_match uuid, p_viewer uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare m rs.matches; my_team smallint; opp_id text;
begin
  select * into m from rs.matches where id = p_match;
  if m.kind = '2v2' then
    select coalesce(team, 1) into my_team from rs.match_players where match_id = m.id and account_id = p_viewer;
    my_team := coalesce(my_team, 1);
    opp_id := 'team-' || (3 - my_team)::text || '-' || m.id::text;
    return coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'roundNumber', r.round_number, 'status', 'complete',
        'winner', case when r.winner_team is null then null when r.winner_team = my_team then p_viewer::text else opp_id end,
        'meters', jsonb_build_object(p_viewer::text, t.mine, opp_id, t.theirs),
        'byPlayer', r.meters,
        'results', jsonb_build_object(
          p_viewer::text, jsonb_build_object('playerId', p_viewer, 'meters', t.mine, 'finished', true),
          opp_id, jsonb_build_object('playerId', opp_id, 'meters', t.theirs, 'finished', true)))
        order by r.round_number)
      from rs.match_rounds r
      cross join lateral (
        select max((e.value)::int) filter (where mp.team = my_team) mine,
               max((e.value)::int) filter (where mp.team <> my_team) theirs
          from jsonb_each_text(r.meters) e
          join rs.match_players mp on mp.match_id = m.id and mp.account_id::text = e.key) t
     where r.match_id = m.id), '[]'::jsonb);
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'roundNumber', r.round_number, 'status', 'complete', 'winner', r.winner,
      'meters', r.meters,
      'results', (select jsonb_object_agg(e.key, jsonb_build_object('playerId', e.key, 'meters', (e.value)::int,
                    'reason', nullif(r.reasons ->> e.key, ''), 'finished', true)) from jsonb_each_text(r.meters) e))
      order by r.round_number)
    from rs.match_rounds r where r.match_id = m.id), '[]'::jsonb);
end $$;

-- vue 1v1
select rs._patch('rs.match_view(uuid,uuid)', $x$'id', m.id, 'seriesId', m.id$x$, $x$'id', m.round_id, 'seriesId', m.id$x$);
select rs._patch('rs.match_view(uuid,uuid)', $x$'roundNumber', 1, 'winsRequired', 1,$x$, $x$'roundNumber', m.round_number, 'winsRequired', m.wins_required,$x$);
select rs._patch('rs.match_view(uuid,uuid)',
  $x$jsonb_object_agg(mp.account_id, case when m.status = 'complete' and m.winner = mp.account_id then 1 else 0 end)$x$,
  $x$jsonb_object_agg(mp.account_id, mp.round_wins)$x$);
select rs._patch('rs.match_view(uuid,uuid)', $x$'matchId', m.id,$x$, $x$'matchId', m.round_id,$x$);
select rs._patch('rs.match_view(uuid,uuid)', $x$'rounds', '[]'::jsonb);$x$, $x$'rounds', rs.rounds_json(m.id, p_viewer));$x$);
select rs._patch('rs.match_view(uuid,uuid)', $x$if m.status = 'complete' then
    v := v || jsonb_build_object('rounds'$x$, $x$if false then
    v := v || jsonb_build_object('rounds'$x$);

-- vue 2v2
select rs._patch('rs.match_view_2v2(uuid,uuid)', $x$'id', m.id, 'seriesId', m.id$x$, $x$'id', m.round_id, 'seriesId', m.id$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)', $x$'roundNumber', 1, 'winsRequired', 1,$x$, $x$'roundNumber', m.round_number, 'winsRequired', m.wins_required,$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)',
  $x$'roundWins', jsonb_build_object(p_viewer::text, case when my_won then 1 else 0 end, opp_id, case when my_won = false then 1 else 0 end),$x$,
  $x$'roundWins', jsonb_build_object(p_viewer::text, coalesce(me.round_wins, 0), opp_id,
      (select coalesce(max(x.round_wins), 0) from rs.match_players x where x.match_id = m.id and x.team <> my_team)),$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)', $x$'matchId', m.id,$x$, $x$'matchId', m.round_id,$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)', $x$'duo', duo, 'rounds', '[]'::jsonb);$x$, $x$'duo', duo, 'rounds', rs.rounds_json(m.id, p_viewer));$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)', $x$if m.status = 'complete' then
    v := v || jsonb_build_object('rounds'$x$, $x$if false then
    v := v || jsonb_build_object('rounds'$x$);

-- le site envoie l'identifiant de la manche : on retrouve la série ;
-- une ancienne manche (message en retard) ne change plus rien
select rs._patch('public.rs_match(text,text,text,jsonb)', E'  v_id uuid;\n', E'  v_id uuid; v_old uuid;\n');
select rs._patch('public.rs_match(text,text,text,jsonb)',
  $x$  select * into m from rs.matches where id = v_id for update;
  if not found then return rs.err(404, 'Unknown match'); end if;$x$,
  $x$  select * into m from rs.matches where id = v_id or round_id = v_id for update;
  if not found then
    select r.match_id into v_old from rs.match_rounds r where r.id = v_id;
    if v_old is null then return rs.err(404, 'Unknown match'); end if;
    perform 1 from rs.matches where id = v_old for update;
    perform rs.advance(v_old);
    return jsonb_build_object('match', rs.match_view(v_old, me), 'stale', true);
  end if;
  v_id := m.id;$x$);

-- POV : le site peut donner l'identifiant de la manche
select rs._patch('public.rs_stream(text,text,jsonb)',
  $x$    exception when others then return rs.err(400, 'Demande invalide'); end;
    v_why := rs.can_watch(me, v_match, v_target);$x$,
  $x$    exception when others then return rs.err(400, 'Demande invalide'); end;
    select coalesce((select id from rs.matches where id = v_match or round_id = v_match limit 1), v_match) into v_match;
    v_why := rs.can_watch(me, v_match, v_target);$x$);

-- cup : score en manches dans l'arbre
select rs._patch('rs.cup_json(uuid)',
  $x$(select mp.finished from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p2) f2,$x$,
  $x$(select mp.finished from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p2) f2,
           (select mp.round_wins from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p1) w1,
           (select mp.round_wins from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p2) w2,
           mt.round_number rnum,$x$);
select rs._patch('rs.cup_json(uuid)',
  $x$'meters', mm.m1, 'finished', mm.f1)$x$, $x$'meters', mm.m1, 'finished', mm.f1, 'wins', coalesce(mm.w1, 0))$x$);
select rs._patch('rs.cup_json(uuid)',
  $x$'meters', mm.m2, 'finished', mm.f2)$x$, $x$'meters', mm.m2, 'finished', mm.f2, 'wins', coalesce(mm.w2, 0))$x$);
select rs._patch('rs.cup_json(uuid)', $x$'started', mm.started,$x$, $x$'started', mm.started, 'roundNumber', mm.rnum,$x$);

drop function rs._patch(regprocedure, text, text);
revoke all on function rs.end_round(uuid, uuid, smallint, text) from public, anon, authenticated;
revoke all on function rs.end_round_1v1(uuid, uuid, text) from public, anon, authenticated;
revoke all on function rs.end_round_2v2(uuid, smallint, text) from public, anon, authenticated;
revoke all on function rs.rounds_json(uuid, uuid) from public, anon, authenticated;
