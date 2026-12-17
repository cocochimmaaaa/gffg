-- Ranked Surfers : schéma relationnel (remplace l'ancienne table clé/valeur rs_store).
-- Toutes les tables vivent dans le schéma privé "rs" (non exposé par l'API REST).
-- Le serveur passe uniquement par les fonctions public.rs_* (SECURITY DEFINER),
-- chacune vérifie le jeton de session et applique les règles du jeu dans une transaction.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists rs;
revoke all on schema rs from public, anon, authenticated;

-- ------------------------------------------------------------------ tables --
create table rs.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  pass_hash text not null,
  rating integer not null default 1000 check (rating >= 0),
  placements integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  rounds integer not null default 0,
  best_distance integer not null default 0,
  total_distance bigint not null default 0,
  coins integer not null default 25 check (coins >= 0),
  owned text[] not null default '{}',
  equipped text not null default 'none',
  aura text not null default 'none',
  backpack text not null default 'none',
  badges jsonb not null default '{}'::jsonb,
  is_admin boolean not null default false,
  hidden boolean not null default false,
  failed_logins integer not null default 0,
  locked_until timestamptz,
  queue_cooldown_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index accounts_rating_idx on rs.accounts (rating desc) where not hidden;
create index accounts_seen_idx on rs.accounts (last_seen_at desc);

create table rs.sessions (
  token_hash text primary key,
  account_id uuid not null references rs.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index sessions_account_idx on rs.sessions (account_id);

create table rs.queue (
  account_id uuid primary key references rs.accounts(id) on delete cascade,
  mode text not null default 'any' check (mode in ('any', 'normal', 'blitz')),
  rating integer not null,
  joined_at timestamptz not null default now(),
  last_poll_at timestamptz not null default now()
);

create table rs.matches (
  id uuid primary key default gen_random_uuid(),
  status text not null check (status in ('ready', 'running', 'complete', 'void', 'cancelled')),
  mode text not null default 'ranked',
  seed integer not null,
  blitz boolean not null default false,
  mode_how text,
  created_at timestamptz not null default now(),
  ready_deadline timestamptz not null,
  started_at timestamptz,
  ended_at timestamptz,
  winner uuid,
  end_reason text,
  integ_id text not null default encode(extensions.gen_random_bytes(16), 'hex'),
  integ_key text not null default encode(extensions.gen_random_bytes(16), 'hex')
);
create index matches_active_idx on rs.matches (status) where status in ('ready', 'running');

create table rs.match_players (
  match_id uuid not null references rs.matches(id) on delete cascade,
  account_id uuid not null references rs.accounts(id) on delete cascade,
  slot smallint not null,
  name text not null,
  rating_before integer not null,
  placements_before integer not null,
  rating_after integer,
  delta integer,
  ready boolean not null default false,
  vote text,
  queue_mode text not null default 'any',
  claim_token text,
  live_meters integer not null default 0,
  live_seq integer not null default 0,
  last_progress_at timestamptz,
  finished boolean not null default false,
  final_meters integer,
  reason text,
  finished_at timestamptz,
  primary key (match_id, account_id)
);
create index match_players_account_idx on rs.match_players (account_id, match_id);

create table rs.match_chat (
  id uuid primary key,
  match_id uuid not null references rs.matches(id) on delete cascade,
  account_id uuid not null references rs.accounts(id) on delete cascade,
  name text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create index match_chat_match_idx on rs.match_chat (match_id, created_at);

alter table rs.accounts enable row level security;
alter table rs.sessions enable row level security;
alter table rs.queue enable row level security;
alter table rs.matches enable row level security;
alter table rs.match_players enable row level security;
alter table rs.match_chat enable row level security;

-- ----------------------------------------------------------------- helpers --
create or replace function rs.ms(t timestamptz) returns bigint
language sql immutable set search_path = '' as $$
  select (extract(epoch from t) * 1000)::bigint
$$;

create or replace function rs.slug(s text) returns text
language sql immutable set search_path = '' as $$
  select trim(both '-' from regexp_replace(lower(coalesce(s, '')), '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function rs.rank_of(rating integer, placements integer) returns text
language sql immutable set search_path = '' as $$
  select case
    when placements < 5 then 'Unranked'
    when rating >= 2600 then 'Emerald'
    when rating >= 2400 then 'Grand Pro'
    when rating >= 2200 then 'Pro'
    when rating >= 1800 then 'Crystal'
    when rating >= 1500 then 'Gold'
    when rating >= 1200 then 'Silver'
    when rating >= 900 then 'Bronze'
    else 'Unranked' end
$$;

create or replace function rs.position_of(p_id uuid) returns integer
language sql stable set search_path = '' as $$
  select case when a.placements < 5 or a.hidden then null else
    (select count(*)::int + 1 from rs.accounts b
      where not b.hidden and b.placements >= 5
        and (b.rating > a.rating or (b.rating = a.rating and b.name_key < a.name_key)))
  end
  from rs.accounts a where a.id = p_id
$$;

-- jeton de session -> compte (null si invalide). Met à jour la présence.
create or replace function rs.session_account(p_token text) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  if p_token is null or length(p_token) < 32 then return null; end if;
  select s.account_id into v_id from rs.sessions s
   where s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
     and s.expires_at > now();
  if v_id is not null then
    update rs.accounts set last_seen_at = now()
     where id = v_id and last_seen_at < now() - interval '20 seconds';
  end if;
  return v_id;
end $$;

create or replace function rs.account_json(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'name', a.name, 'rating', a.rating, 'placements', a.placements,
    'rank', rs.rank_of(a.rating, a.placements), 'position', rs.position_of(a.id),
    'wins', a.wins, 'losses', a.losses, 'draws', a.draws, 'rounds', a.rounds,
    'bestDistance', a.best_distance, 'totalDistance', a.total_distance,
    'coins', a.coins, 'owned', to_jsonb(a.owned), 'equipped', a.equipped, 'aura', a.aura,
    'backpack', a.backpack, 'badges', a.badges, 'isAdmin', a.is_admin,
    'createdAt', rs.ms(a.created_at))
  from rs.accounts a where a.id = p_id
$$;

-- --------------------------------------------------------------- vue match --
create or replace function rs.match_view(p_match uuid, p_viewer uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  m rs.matches;
  v jsonb;
  players jsonb; results jsonb; telemetry jsonb; deltas jsonb; ready jsonb;
  chat jsonb; round_wins jsonb; my_vote text; their_vote text; v_started bigint;
begin
  select * into m from rs.matches where id = p_match;
  if not found then return null; end if;

  select jsonb_agg(jsonb_build_object(
           'id', mp.account_id, 'name', mp.name,
           'rating', coalesce(mp.rating_after, a.rating, mp.rating_before),
           'rank', rs.rank_of(coalesce(mp.rating_after, a.rating, mp.rating_before),
                              greatest(mp.placements_before + case when mp.rating_after is not null and mp.placements_before < 5 then 1 else 0 end, 0)),
           'position', null)
         order by (mp.account_id = p_viewer) desc, mp.slot),
         coalesce(jsonb_object_agg(mp.account_id, jsonb_build_object(
           'playerId', mp.account_id, 'meters', mp.final_meters, 'reason', mp.reason, 'finished', true))
           filter (where mp.finished), '{}'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('id', mp.account_id, 'sequence', mp.live_seq, 'meters', mp.live_meters))
           filter (where not mp.finished), '[]'::jsonb),
         coalesce(jsonb_object_agg(mp.account_id, mp.delta) filter (where mp.delta is not null), '{}'::jsonb),
         coalesce(jsonb_agg(to_jsonb(mp.account_id)) filter (where mp.ready), '[]'::jsonb),
         jsonb_object_agg(mp.account_id, case when m.status = 'complete' and m.winner = mp.account_id then 1 else 0 end),
         max(mp.vote) filter (where mp.account_id = p_viewer),
         max(mp.vote) filter (where mp.account_id <> p_viewer)
    into players, results, telemetry, deltas, ready, round_wins, my_vote, their_vote
    from rs.match_players mp left join rs.accounts a on a.id = mp.account_id
   where mp.match_id = m.id;

  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'playerId', c.account_id, 'player_id', c.account_id,
           'name', c.name, 'text', c.text, 'created', rs.ms(c.created_at), 'at', rs.ms(c.created_at))
           order by c.created_at), '[]'::jsonb)
    into chat from (select * from rs.match_chat where match_id = m.id order by created_at desc limit 60) c;

  v_started := rs.ms(coalesce(m.started_at, m.ready_deadline + interval '10 seconds'));

  v := jsonb_build_object(
    'id', m.id, 'seriesId', m.id, 'mode', m.mode, 'status', m.status, 'seed', m.seed,
    'roundNumber', 1, 'winsRequired', 1, 'roundWins', round_wins,
    'players', players, 'results', results, 'telemetry', telemetry,
    'ready', ready, 'ready_deadline', rs.ms(m.ready_deadline), 'deadline', rs.ms(m.ready_deadline),
    'started', v_started, 'starts', v_started, 'created', rs.ms(m.created_at), 'createdAt', rs.ms(m.created_at),
    'serverNow', rs.ms(clock_timestamp()),
    'deltas', deltas, 'ratingDeltas', deltas, 'delta', coalesce((deltas ->> p_viewer::text)::int, 0),
    'chat', chat, 'blitz', m.blitz, 'modeHow', m.mode_how,
    'modeVote', jsonb_build_object('open', m.status = 'ready', 'mine', my_vote, 'theirs', their_vote),
    'skipVotes', '[]'::jsonb, 'skipAvailable', false, 'liveChat', false,
    'integrity6', jsonb_build_object('v', 1, 'id', m.integ_id, 'key', m.integ_key, 'matchId', m.id,
                                     'playerId', p_viewer, 'build', 'undertow-8cde6d3738bca3aad392'),
    'rounds', '[]'::jsonb);

  if m.status in ('complete', 'void', 'cancelled') then
    v := v || jsonb_build_object('winner', m.winner, 'finished', rs.ms(m.ended_at), 'endedAt', rs.ms(m.ended_at),
                                 'endReason', m.end_reason);
  end if;
  if m.status = 'complete' then
    v := v || jsonb_build_object('rounds', jsonb_build_array(jsonb_build_object(
      'id', m.id, 'roundNumber', 1, 'status', 'complete', 'winner', m.winner, 'results', results,
      'meters', (select jsonb_object_agg(account_id, final_meters) from rs.match_players where match_id = m.id))));
  end if;
  return v;
end $$;

-- ------------------------------------------------- résolution d'un match ---
-- Applique l'Elo des deux joueurs en une seule transaction (verrou sur les 2 comptes).
create or replace function rs.complete_match(p_match uuid, p_winner uuid, p_reason text) returns void
language plpgsql set search_path = '' as $$
declare
  p record; o record; a rs.accounts;
  score numeric; expected numeric; k integer; d integer;
begin
  update rs.matches set status = 'complete', winner = p_winner, end_reason = p_reason, ended_at = now()
   where id = p_match and status = 'running';
  if not found then return; end if;

  -- verrouille les comptes dans un ordre stable pour éviter les interblocages
  perform 1 from rs.accounts where id in (select account_id from rs.match_players where match_id = p_match)
    order by id for update;

  for p in select * from rs.match_players where match_id = p_match loop
    select * into o from rs.match_players where match_id = p_match and account_id <> p.account_id;
    select * into a from rs.accounts where id = p.account_id;
    score := case when p_winner is null then 0.5 when p_winner = p.account_id then 1 else 0 end;
    expected := 1 / (1 + power(10, (o.rating_before - p.rating_before)::numeric / 400));
    k := case when p.placements_before < 5 then 40 else 24 end;
    d := round(k * (score - expected));
    if a.rating + d < 0 then d := -a.rating; end if;
    update rs.accounts set
      rating = rating + d,
      placements = least(placements + 1, 1000000),
      wins = wins + (score = 1)::int,
      losses = losses + (score = 0)::int,
      draws = draws + (score = 0.5)::int,
      rounds = rounds + 1,
      best_distance = greatest(best_distance, coalesce(p.final_meters, 0)),
      total_distance = total_distance + coalesce(p.final_meters, 0),
      updated_at = now()
     where id = p.account_id;
    update rs.match_players set delta = d, rating_after = a.rating + d
     where match_id = p_match and account_id = p.account_id;
  end loop;
end $$;

-- Fait avancer un match selon l'horloge et les résultats. L'appelant DOIT tenir
-- le verrou "for update" sur la ligne du match.
create or replace function rs.advance(p_match uuid) returns void
language plpgsql set search_path = '' as $$
declare
  m rs.matches; a record; b record; n_ready int; votes text[]; v_blitz boolean; v_how text;
begin
  select * into m from rs.matches where id = p_match;
  if m.status = 'ready' then
    select count(*) filter (where ready), array_agg(vote) filter (where vote is not null)
      into n_ready, votes from rs.match_players where match_id = m.id;
    if n_ready >= 2 then
      if coalesce(array_length(votes, 1), 0) = 2 and votes[1] = votes[2] then
        v_blitz := votes[1] = 'blitz'; v_how := 'vote';
      elsif coalesce(array_length(votes, 1), 0) = 1 then
        v_blitz := votes[1] = 'blitz'; v_how := 'vote';
      else
        if (select bool_and(queue_mode = 'blitz') from rs.match_players where match_id = m.id) then
          v_blitz := true; v_how := 'queue';
        elsif (select bool_and(queue_mode = 'normal') from rs.match_players where match_id = m.id) then
          v_blitz := false; v_how := 'queue';
        else v_blitz := random() < 0.5; v_how := 'wheel';
        end if;
      end if;
      update rs.matches set status = 'running', blitz = v_blitz, mode_how = v_how,
             started_at = now() + interval '4 seconds' where id = m.id;
    elsif now() > m.ready_deadline then
      update rs.matches set status = 'cancelled', ended_at = now(), end_reason = 'not-ready' where id = m.id;
      -- celui qui n'a pas accepté attend 30 s ; celui qui avait accepté retourne en file
      update rs.accounts set queue_cooldown_until = now() + interval '30 seconds'
       where id in (select account_id from rs.match_players where match_id = m.id and not ready);
      insert into rs.queue (account_id, mode, rating, joined_at, last_poll_at)
        select mp.account_id, mp.queue_mode, mp.rating_before, now(), now()
          from rs.match_players mp where mp.match_id = m.id and mp.ready
        on conflict (account_id) do nothing;
    end if;
    return;
  end if;

  if m.status <> 'running' or now() < m.started_at then return; end if;

  -- joueur muet depuis 40 s : déconnecté, son run s'arrête à sa dernière distance
  update rs.match_players set finished = true, final_meters = live_meters, reason = 'disconnect', finished_at = now()
   where match_id = m.id and not finished
     and greatest(coalesce(last_progress_at, m.started_at), m.started_at) < now() - interval '40 seconds';
  -- sécurité : une manche ne dure jamais plus de 25 min
  if now() > m.started_at + interval '25 minutes' then
    update rs.match_players set finished = true, final_meters = live_meters, reason = 'timeout', finished_at = now()
     where match_id = m.id and not finished;
  end if;

  select * into a from rs.match_players where match_id = m.id order by slot limit 1;
  select * into b from rs.match_players where match_id = m.id order by slot desc limit 1;

  -- abandon (onglet fermé / bouton quitter) : l'autre gagne
  if a.finished and a.reason = 'quit' and not (b.finished and b.reason = 'quit') then
    if not b.finished then
      update rs.match_players set finished = true, final_meters = live_meters, reason = 'opponent-quit', finished_at = now()
       where match_id = m.id and account_id = b.account_id;
    end if;
    perform rs.complete_match(m.id, b.account_id, 'forfeit'); return;
  end if;
  if b.finished and b.reason = 'quit' and not (a.finished and a.reason = 'quit') then
    if not a.finished then
      update rs.match_players set finished = true, final_meters = live_meters, reason = 'opponent-quit', finished_at = now()
       where match_id = m.id and account_id = a.account_id;
    end if;
    perform rs.complete_match(m.id, a.account_id, 'forfeit'); return;
  end if;

  if a.finished and b.finished then
    perform rs.complete_match(m.id,
      case when a.final_meters > b.final_meters then a.account_id
           when b.final_meters > a.final_meters then b.account_id end, 'distance');
    return;
  end if;
  -- un seul a fini : l'autre gagne dès qu'il dépasse la distance cible
  if a.finished and not b.finished and b.live_meters > a.final_meters then
    update rs.match_players set finished = true, final_meters = live_meters, reason = 'passed', finished_at = now()
     where match_id = m.id and account_id = b.account_id;
    perform rs.complete_match(m.id, b.account_id, 'distance'); return;
  end if;
  if b.finished and not a.finished and a.live_meters > b.final_meters then
    update rs.match_players set finished = true, final_meters = live_meters, reason = 'passed', finished_at = now()
     where match_id = m.id and account_id = a.account_id;
    perform rs.complete_match(m.id, a.account_id, 'distance'); return;
  end if;
end $$;

-- match actif (ready/running) du joueur, verrouillé et avancé
create or replace function rs.active_match(p_account uuid) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  for v_id in
    select m.id from rs.matches m join rs.match_players mp on mp.match_id = m.id
     where mp.account_id = p_account and m.status in ('ready', 'running')
     order by m.created_at desc
  loop
    perform 1 from rs.matches where id = v_id for update;
    perform rs.advance(v_id);
    if exists (select 1 from rs.matches where id = v_id and status in ('ready', 'running')) then
      return v_id;
    end if;
  end loop;
  return null;
end $$;
