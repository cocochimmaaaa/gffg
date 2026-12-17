-- 1) Une manche ne compte rien avant son vrai départ : les distances / « finish » qui arrivent
--    pendant le compte à rebours (restes de la course d'avant) sont ignorés.
-- 2) Plafond anti-triche plus serré au départ (plus de « 100 m » dès la première seconde).
-- 3) Fenêtre de vote Normal / Blitz : quand tout le monde a accepté, on attend les votes
--    (jusqu'à 6 s) au lieu de lancer tout de suite.
alter table rs.matches add column if not exists all_ready_at timestamptz;

create or replace function rs._patch(p_fn regprocedure, p_old text, p_new text) returns void
language plpgsql set search_path = '' as $$
declare src text := pg_get_functiondef(p_fn);
begin
  if position(p_old in src) = 0 then raise exception 'patch introuvable dans % : %', p_fn, left(p_old, 80); end if;
  execute replace(src, p_old, p_new);
end $$;

create or replace function rs.vote_window() returns interval
language sql stable set search_path = '' as $$
  select make_interval(secs => coalesce((select value::numeric from rs.settings where key = 'vote_window_s'), 6))
$$;

select rs._patch('public.rs_match(text,text,text,jsonb)',
  $x$if m.status = 'running' and not mp.finished then
      v_meters$x$,
  $x$if m.status = 'running' and not mp.finished
       and (p_action = 'forfeit' or coalesce(d ->> 'reason', '') in ('quit', 'forfeit', 'leave')
            or now() >= m.started_at + case when p_action = 'finish' then interval '2 seconds' else interval '0 seconds' end) then
      v_meters$x$);
select rs._patch('public.rs_match(text,text,text,jsonb)', 'v_cap := 60 + ', 'v_cap := 15 + ');
select rs._patch('public.rs_match(text,text,text,jsonb)',
  $x$update rs.match_players set vote = d ->> 'vote' where match_id = v_id and account_id = me;$x$,
  $x$update rs.match_players set vote = d ->> 'vote' where match_id = v_id and account_id = me;
    perform rs.advance(v_id);$x$);

select rs._patch('rs.advance(uuid)', 'if n_ready >= 2 then',
  $x$if n_ready >= 2 and coalesce(array_length(votes, 1), 0) < 2
       and now() < coalesce(m.all_ready_at, now()) + rs.vote_window() then
      update rs.matches set all_ready_at = coalesce(all_ready_at, now()) where id = m.id;
    elsif n_ready >= 2 then$x$);
select rs._patch('rs.advance_2v2(uuid)', 'if n_ready >= n_players then',
  $x$if n_ready >= n_players and n_blitz + n_normal < n_players
       and now() < coalesce(m.all_ready_at, now()) + rs.vote_window() then
      update rs.matches set all_ready_at = coalesce(all_ready_at, now()) where id = m.id;
    elsif n_ready >= n_players then$x$);

drop function rs._patch(regprocedure, text, text);
