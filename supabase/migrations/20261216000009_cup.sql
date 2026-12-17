-- Cup : tournoi à élimination directe géré par les admins.
-- L'admin inscrit 2, 4, 8 ou 16 joueurs, puis lance chaque tour : toutes les parties du tour
-- démarrent en même temps. Le plus loin gagne son duel et passe automatiquement au tour suivant.
-- Les parties de cup ne changent pas l'Elo.

create table if not exists rs.cups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'running', 'complete', 'cancelled')),
  size smallint not null check (size in (2, 4, 8, 16)),
  current_round smallint not null default 0,
  champion uuid references rs.accounts(id) on delete set null,
  created_by uuid references rs.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists rs.cup_matches (
  cup_id uuid not null references rs.cups(id) on delete cascade,
  round smallint not null,
  idx smallint not null,
  p1 uuid references rs.accounts(id) on delete set null,
  p2 uuid references rs.accounts(id) on delete set null,
  match_id uuid references rs.matches(id) on delete set null,
  winner uuid references rs.accounts(id) on delete set null,
  decided_by text,
  primary key (cup_id, round, idx)
);
create index if not exists cup_matches_match_idx on rs.cup_matches (match_id);
alter table rs.cups enable row level security;
alter table rs.cup_matches enable row level security;

alter table rs.matches add column if not exists cup_id uuid references rs.cups(id) on delete set null;
alter table rs.matches add column if not exists cup_round smallint;

-- partie de cup : pas d'Elo, pas de placement ; seule la meilleure distance est gardée
do $$
declare src text;
begin
  select pg_get_functiondef('rs.complete_match(uuid,uuid,text)'::regprocedure) into src;
  if position('cup_id is not null' in src) = 0 then
    src := replace(src, E'  if not found then return; end if;\n',
      E'  if not found then return; end if;\n'
      '  if exists (select 1 from rs.matches where id = p_match and cup_id is not null) then\n'
      '    update rs.match_players set delta = 0, rating_after = rating_before where match_id = p_match;\n'
      '    update rs.accounts x set best_distance = greatest(x.best_distance, coalesce(mp.final_meters, 0))\n'
      '      from rs.match_players mp where mp.match_id = p_match and mp.account_id = x.id;\n'
      '    return;\n'
      '  end if;\n');
    execute src;
  end if;
end $$;

-- nom lisible d'un tour selon le nombre de duels
create or replace function rs.cup_round_label(p_matches int) returns text
language sql immutable set search_path = '' as $$
  select case p_matches when 1 then 'Finale' when 2 then 'Demi-finales' when 4 then 'Quarts de finale'
                        when 8 then '8es de finale' else p_matches || ' duels' end
$$;

-- qualifie le gagnant d'un duel pour le tour suivant (ou sacre le champion)
create or replace function rs.cup_set_winner(p_cup uuid, p_round smallint, p_idx smallint, p_winner uuid, p_how text)
returns void language plpgsql set search_path = '' as $$
declare c rs.cups; n_rounds int;
begin
  select * into c from rs.cups where id = p_cup;
  n_rounds := round(log(2, c.size))::int;
  update rs.cup_matches set winner = p_winner, decided_by = p_how
   where cup_id = p_cup and round = p_round and idx = p_idx;
  if p_round >= n_rounds then
    update rs.cups set champion = p_winner, status = 'complete', ended_at = now() where id = p_cup;
  elsif p_idx % 2 = 0 then
    update rs.cup_matches set p1 = p_winner where cup_id = p_cup and round = p_round + 1 and idx = p_idx / 2;
  else
    update rs.cup_matches set p2 = p_winner where cup_id = p_cup and round = p_round + 1 and idx = p_idx / 2;
  end if;
end $$;

-- fin d'une partie de cup -> qualification automatique (égalité : tirage au sort)
create or replace function rs.cup_on_match_end() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cm rs.cup_matches; v_winner uuid; v_how text;
begin
  select * into cm from rs.cup_matches where match_id = new.id and winner is null for update;
  if not found then return new; end if;
  if new.status = 'complete' then
    v_winner := new.winner;
    v_how := 'distance';
    if v_winner is null then
      v_winner := case when random() < 0.5 then cm.p1 else cm.p2 end;
      v_how := 'tirage';
    end if;
    perform rs.cup_set_winner(cm.cup_id, cm.round, cm.idx, v_winner, v_how);
  end if;
  return new;
end $$;
drop trigger if exists cup_match_end on rs.matches;
create trigger cup_match_end after update of status on rs.matches
  for each row when (new.cup_id is not null and new.status is distinct from old.status)
  execute function rs.cup_on_match_end();

-- vue complète d'une cup (arbre)
create or replace function rs.cup_json(p_cup uuid) returns jsonb
language sql stable set search_path = '' as $$
  with c as (select * from rs.cups where id = p_cup),
  m as (
    select cm.*, a1.name n1, a2.name n2, aw.name nw, mt.status mstatus,
           (select coalesce(mp.final_meters, mp.live_meters) from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p1) m1,
           (select coalesce(mp.final_meters, mp.live_meters) from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p2) m2,
           (select mp.finished from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p1) f1,
           (select mp.finished from rs.match_players mp where mp.match_id = cm.match_id and mp.account_id = cm.p2) f2,
           rs.ms(mt.started_at) started
      from rs.cup_matches cm
      left join rs.accounts a1 on a1.id = cm.p1
      left join rs.accounts a2 on a2.id = cm.p2
      left join rs.accounts aw on aw.id = cm.winner
      left join rs.matches mt on mt.id = cm.match_id
     where cm.cup_id = p_cup
  )
  select jsonb_build_object(
    'id', c.id, 'name', c.name, 'status', c.status, 'size', c.size, 'currentRound', c.current_round,
    'roundsTotal', round(log(2, c.size))::int,
    'champion', (select jsonb_build_object('id', a.id, 'name', a.name) from rs.accounts a where a.id = c.champion),
    'createdAt', rs.ms(c.created_at), 'serverNow', rs.ms(clock_timestamp()),
    'rounds', (select jsonb_agg(jsonb_build_object(
        'round', r.round, 'label', rs.cup_round_label(r.n),
        'launched', r.round <= c.current_round,
        'done', r.done,
        'ready', r.ready,
        'matches', (select jsonb_agg(jsonb_build_object(
            'idx', mm.idx,
            'p1', case when mm.p1 is null then null else jsonb_build_object('id', mm.p1, 'name', mm.n1, 'meters', mm.m1, 'finished', mm.f1) end,
            'p2', case when mm.p2 is null then null else jsonb_build_object('id', mm.p2, 'name', mm.n2, 'meters', mm.m2, 'finished', mm.f2) end,
            'matchId', mm.match_id, 'matchStatus', mm.mstatus, 'started', mm.started,
            'winner', mm.winner, 'winnerName', mm.nw, 'decidedBy', mm.decided_by) order by mm.idx)
          from m mm where mm.round = r.round)) order by r.round)
      from (select round, count(*)::int n, bool_and(winner is not null) done,
                   bool_and(p1 is not null and p2 is not null) ready from m group by round) r))
  from c
$$;

-- API admin
create or replace function public.rs_cup(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  c rs.cups;
  v_cup uuid;
  v_names text[]; v_ids uuid[]; v_missing text[]; v_busy text[];
  n int; i int; r int; n_rounds int; v_round smallint; v_match uuid; v_seed int; v_start timestamptz;
  cm rs.cup_matches; v_winner uuid;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  if not exists (select 1 from rs.accounts where id = me and is_admin) then
    return rs.err(403, 'Réservé aux admins');
  end if;
  perform pg_advisory_xact_lock(727002);

  -- cup en cours (ou la dernière terminée)
  select * into c from rs.cups where status in ('draft', 'running') order by created_at desc limit 1;
  if not found then
    select * into c from rs.cups where status = 'complete' order by created_at desc limit 1;
  end if;

  -- fait avancer les duels en cours (déconnexions, dépassements) même si personne d'autre ne joue
  if c.id is not null and c.status = 'running' then
    for v_match in select mt.id from rs.cup_matches cmx join rs.matches mt on mt.id = cmx.match_id
                    where cmx.cup_id = c.id and mt.status = 'running' loop
      perform 1 from rs.matches where id = v_match for update;
      perform rs.advance(v_match);
    end loop;
  end if;

  if p_action = 'get' then
    null;

  elsif p_action = 'create' then
    if c.id is not null and c.status in ('draft', 'running') then
      if c.status = 'running' then return rs.err(409, 'Une cup est déjà lancée. Termine-la ou annule-la d''abord.'); end if;
      delete from rs.cups where id = c.id;
    end if;
    select array_agg(btrim(x) order by o) into v_names
      from jsonb_array_elements_text(coalesce(d -> 'players', '[]'::jsonb)) with ordinality t(x, o)
     where btrim(x) <> '';
    n := coalesce(array_length(v_names, 1), 0);
    if n not in (2, 4, 8, 16) then
      return rs.err(400, 'Il faut 2, 4, 8 ou 16 joueurs (là : ' || n || ').');
    end if;
    select array_agg(nm) into v_missing from unnest(v_names) nm
     where not exists (select 1 from rs.accounts a where a.name_key = rs.slug(nm));
    if v_missing is not null then
      return rs.err(404, 'Pseudo introuvable : ' || array_to_string(v_missing, ', '));
    end if;
    select array_agg(a.id order by t.o) into v_ids
      from unnest(v_names) with ordinality t(nm, o) join rs.accounts a on a.name_key = rs.slug(t.nm);
    if (select count(distinct x) from unnest(v_ids) x) <> n then
      return rs.err(400, 'Un joueur est inscrit deux fois.');
    end if;
    insert into rs.cups (name, size, created_by)
      values (left(coalesce(nullif(btrim(d ->> 'name'), ''), 'Cup'), 60), n, me) returning * into c;
    n_rounds := round(log(2, n))::int;
    for r in 1..n_rounds loop
      for i in 0..(n / (2 ^ r))::int - 1 loop
        insert into rs.cup_matches (cup_id, round, idx, p1, p2)
          values (c.id, r, i,
                  case when r = 1 then v_ids[2 * i + 1] end,
                  case when r = 1 then v_ids[2 * i + 2] end);
      end loop;
    end loop;

  elsif p_action = 'launch' then
    if c.id is null or c.status not in ('draft', 'running') then return rs.err(409, 'Aucune cup à lancer.'); end if;
    select * into c from rs.cups where id = c.id for update;
    v_round := c.current_round + 1;
    if v_round > round(log(2, c.size))::int then return rs.err(409, 'La cup est terminée.'); end if;
    if exists (select 1 from rs.cup_matches where cup_id = c.id and round = v_round and (p1 is null or p2 is null)) then
      return rs.err(409, 'Le tour précédent n''est pas encore fini.');
    end if;
    -- personne ne doit être déjà en partie
    select array_agg(distinct a.name) into v_busy
      from rs.cup_matches cmx
      join rs.match_players mp on mp.account_id in (cmx.p1, cmx.p2)
      join rs.matches mt on mt.id = mp.match_id and mt.status in ('ready', 'running')
      join rs.accounts a on a.id = mp.account_id
     where cmx.cup_id = c.id and cmx.round = v_round;
    if v_busy is not null then
      return rs.err(409, 'Déjà en partie : ' || array_to_string(v_busy, ', ') || '. Attends la fin de leur match.');
    end if;
    -- même départ et même parcours pour tout le tour
    v_start := now() + interval '20 seconds';
    v_seed := 1 + floor(random() * 1999999)::int;
    for cm in select * from rs.cup_matches where cup_id = c.id and round = v_round order by idx loop
      delete from rs.queue where account_id in (cm.p1, cm.p2);
      insert into rs.matches (status, seed, ready_deadline, started_at, blitz, mode_how, cup_id, cup_round)
        values ('running', v_seed, now(), v_start, false, 'cup', c.id, v_round) returning id into v_match;
      insert into rs.match_players (match_id, account_id, slot, name, rating_before, placements_before, ready, queue_mode)
        select v_match, a.id, case when a.id = cm.p1 then 1 else 2 end, a.name, a.rating, a.placements, true, 'any'
          from rs.accounts a where a.id in (cm.p1, cm.p2);
      update rs.cup_matches set match_id = v_match where cup_id = c.id and round = v_round and idx = cm.idx;
    end loop;
    update rs.cups set current_round = v_round, status = 'running' where id = c.id;

  elsif p_action = 'winner' then
    -- l'admin désigne le gagnant d'un duel (absent, bug, litige)
    if c.id is null or c.status <> 'running' then return rs.err(409, 'Aucune cup en cours.'); end if;
    select * into cm from rs.cup_matches
     where cup_id = c.id and round = (d ->> 'round')::smallint and idx = (d ->> 'idx')::smallint for update;
    if not found then return rs.err(404, 'Duel introuvable'); end if;
    begin v_winner := (d ->> 'winner')::uuid; exception when others then return rs.err(400, 'Gagnant invalide'); end;
    if v_winner is distinct from cm.p1 and v_winner is distinct from cm.p2 then return rs.err(400, 'Ce joueur n''est pas dans ce duel'); end if;
    if cm.winner is not null then return rs.err(409, 'Ce duel a déjà un gagnant.'); end if;
    if cm.match_id is not null then
      update rs.matches set status = 'void', ended_at = now(), end_reason = 'admin'
       where id = cm.match_id and status in ('ready', 'running');
    end if;
    perform rs.cup_set_winner(c.id, cm.round, cm.idx, v_winner, 'admin');

  elsif p_action = 'cancel' then
    if c.id is null or c.status not in ('draft', 'running') then return rs.err(409, 'Aucune cup en cours.'); end if;
    update rs.matches set status = 'void', ended_at = now(), end_reason = 'cup-cancelled'
     where cup_id = c.id and status in ('ready', 'running');
    update rs.cups set status = 'cancelled', ended_at = now() where id = c.id;
    return jsonb_build_object('ok', true, 'cup', null);

  else
    return rs.err(404, 'Action inconnue');
  end if;

  select * into c from rs.cups where status in ('draft', 'running') order by created_at desc limit 1;
  if not found then select * into c from rs.cups where status = 'complete' order by created_at desc limit 1; end if;
  return jsonb_build_object('ok', true, 'cup', case when c.id is null then null else rs.cup_json(c.id) end);
end $$;

-- les joueurs voient « Cup · 8es de finale » sur leur écran de match
do $$
declare src text;
begin
  select pg_get_functiondef('rs.match_view(uuid,uuid)'::regprocedure) into src;
  if position('''cup'', (select' in src) = 0 then
    src := replace(src, E'  return v;\nend',
      E'  if m.cup_id is not null then\n'
      '    v := v || jsonb_build_object(''cup'', (select jsonb_build_object(''name'', cu.name, ''round'', rs.cup_round_label((select count(*)::int from rs.cup_matches x where x.cup_id = cu.id and x.round = m.cup_round))) from rs.cups cu where cu.id = m.cup_id));\n'
      '  end if;\n'
      '  return v;\nend');
    execute src;
  end if;
end $$;

revoke all on function public.rs_cup(text, text, jsonb) from public;
grant execute on function public.rs_cup(text, text, jsonb) to anon, authenticated, service_role;
revoke all on function rs.cup_json(uuid), rs.cup_set_winner(uuid, smallint, smallint, uuid, text), rs.cup_on_match_end(), rs.cup_round_label(int)
  from public, anon, authenticated;
