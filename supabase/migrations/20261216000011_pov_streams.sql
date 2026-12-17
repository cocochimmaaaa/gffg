-- POV en direct : l'écran de jeu d'un joueur est envoyé directement (WebRTC) à des spectateurs.
-- La base ne fait que mettre en relation et décider qui a le droit de regarder :
--   * cup : tout joueur connecté, seulement pendant la course du joueur regardé ;
--   * 2v2 : un coéquipier déjà mort regarde son coéquipier encore en course.
-- 5 spectateurs maximum par joueur (la vidéo part de sa connexion).

create table if not exists rs.stream_sessions (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references rs.matches(id) on delete cascade,
  streamer uuid not null references rs.accounts(id) on delete cascade,
  viewer uuid not null references rs.accounts(id) on delete cascade,
  offer text not null,
  answer text,
  status text not null default 'pending' check (status in ('pending', 'answered', 'closed')),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create index if not exists stream_sessions_streamer_idx on rs.stream_sessions (streamer, status);
alter table rs.stream_sessions enable row level security;

-- le spectateur a-t-il le droit de regarder ce joueur maintenant ?
create or replace function rs.can_watch(p_viewer uuid, p_match uuid, p_target uuid) returns text
language plpgsql stable set search_path = '' as $$
declare m rs.matches; t rs.match_players; v rs.match_players;
begin
  if p_viewer = p_target then return 'Tu ne peux pas te regarder toi-même'; end if;
  select * into m from rs.matches where id = p_match;
  if not found or m.status <> 'running' then return 'La course est terminée'; end if;
  select * into t from rs.match_players where match_id = p_match and account_id = p_target;
  if not found then return 'Joueur introuvable'; end if;
  if t.finished then return 'Sa course est terminée'; end if;
  if now() < m.started_at - interval '5 seconds' then return 'La course n''a pas encore commencé'; end if;
  if m.cup_id is not null then return null; end if;
  if m.kind = '2v2' then
    select * into v from rs.match_players where match_id = p_match and account_id = p_viewer;
    if not found or v.team is distinct from t.team then return 'Réservé à son coéquipier'; end if;
    if not v.finished then return 'Tu pourras le regarder quand ta course sera finie'; end if;
    return null;
  end if;
  return 'Ce match ne peut pas être regardé';
end $$;

create or replace function public.rs_stream(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  s rs.stream_sessions;
  v_match uuid; v_target uuid; v_why text; v_id uuid; n int;
begin
  if me is null then return rs.err(401, 'Connecte-toi pour regarder'); end if;
  delete from rs.stream_sessions where created_at < now() - interval '2 hours';

  if p_action = 'watch' then
    begin v_match := (d ->> 'match')::uuid; v_target := (d ->> 'target')::uuid;
    exception when others then return rs.err(400, 'Demande invalide'); end;
    v_why := rs.can_watch(me, v_match, v_target);
    if v_why is not null then return rs.err(403, v_why); end if;
    if length(coalesce(d ->> 'offer', '')) not between 20 and 20000 then return rs.err(400, 'Demande invalide'); end if;
    -- une seule session par spectateur et par joueur regardé
    update rs.stream_sessions set status = 'closed'
     where viewer = me and streamer = v_target and status <> 'closed';
    select count(*) into n from rs.stream_sessions
     where streamer = v_target and status <> 'closed' and seen_at > now() - interval '15 seconds';
    if n >= 5 then return rs.err(429, 'Trop de spectateurs sur ce joueur (5 max). Réessaie plus tard.'); end if;
    insert into rs.stream_sessions (match_id, streamer, viewer, offer)
      values (v_match, v_target, me, d ->> 'offer') returning id into v_id;
    return jsonb_build_object('ok', true, 'id', v_id);

  elsif p_action = 'poll' then
    begin v_id := (d ->> 'id')::uuid; exception when others then return rs.err(400, 'Session invalide'); end;
    select * into s from rs.stream_sessions where id = v_id and viewer = me;
    if not found then return rs.err(404, 'Session inconnue'); end if;
    v_why := rs.can_watch(me, s.match_id, s.streamer);
    if v_why is not null and s.status <> 'closed' then
      update rs.stream_sessions set status = 'closed' where id = v_id;
      s.status := 'closed';
    end if;
    update rs.stream_sessions set seen_at = now() where id = v_id and status <> 'closed';
    return jsonb_build_object('ok', true, 'status', s.status, 'answer', s.answer, 'reason', v_why);

  elsif p_action = 'inbox' then
    -- côté joueur : nouvelles demandes + sessions à couper (course finie, spectateur parti)
    update rs.stream_sessions ss set status = 'closed'
     where ss.streamer = me and ss.status <> 'closed'
       and (rs.can_watch(ss.viewer, ss.match_id, me) is not null or ss.seen_at < now() - interval '20 seconds');
    return jsonb_build_object('ok', true,
      'pending', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'offer', offer) order by created_at)
                             from rs.stream_sessions where streamer = me and status = 'pending'), '[]'::jsonb),
      'live', coalesce((select jsonb_agg(id) from rs.stream_sessions where streamer = me and status = 'answered'), '[]'::jsonb));

  elsif p_action = 'answer' then
    begin v_id := (d ->> 'id')::uuid; exception when others then return rs.err(400, 'Session invalide'); end;
    if length(coalesce(d ->> 'answer', '')) not between 20 and 20000 then return rs.err(400, 'Réponse invalide'); end if;
    update rs.stream_sessions set answer = d ->> 'answer', status = 'answered'
     where id = v_id and streamer = me and status = 'pending';
    if not found then return rs.err(404, 'Session inconnue'); end if;
    return jsonb_build_object('ok', true);

  elsif p_action = 'close' then
    begin v_id := (d ->> 'id')::uuid; exception when others then return rs.err(400, 'Session invalide'); end;
    update rs.stream_sessions set status = 'closed' where id = v_id and (viewer = me or streamer = me);
    return jsonb_build_object('ok', true);
  end if;
  return rs.err(404, 'Action inconnue');
end $$;

revoke all on function public.rs_stream(text, text, jsonb) from public;
grant execute on function public.rs_stream(text, text, jsonb) to anon, authenticated, service_role;
revoke all on function rs.can_watch(uuid, uuid, uuid) from public, anon, authenticated;
