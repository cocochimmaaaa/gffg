-- La séquence live avance côté serveur à chaque nouvelle distance.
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
