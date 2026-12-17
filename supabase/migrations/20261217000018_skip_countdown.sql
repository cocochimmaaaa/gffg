-- Bouton « Skip » du compte à rebours (avant la 1re manche et entre les manches) :
-- quand tous les joueurs ont cliqué, la manche part 1,5 s plus tard.
alter table rs.matches add column if not exists skip_votes uuid[] not null default '{}';

create or replace function rs._patch(p_fn regprocedure, p_old text, p_new text) returns void
language plpgsql set search_path = '' as $$
declare src text := pg_get_functiondef(p_fn);
begin
  if position(p_old in src) = 0 then raise exception 'patch introuvable dans % : %', p_fn, left(p_old, 80); end if;
  execute replace(src, p_old, p_new);
end $$;

select rs._patch('rs.match_view(uuid,uuid)',
  $x$'skipVotes', '[]'::jsonb, 'skipAvailable', false,$x$,
  $x$'skipVotes', to_jsonb(coalesce(m.skip_votes, '{}')),
    'skipAvailable', m.status = 'running' and clock_timestamp() < m.started_at - interval '1.5 seconds',$x$);
select rs._patch('rs.match_view_2v2(uuid,uuid)',
  $x$'skipVotes', '[]'::jsonb, 'skipAvailable', false,$x$,
  $x$'skipVotes', to_jsonb(coalesce(m.skip_votes, '{}')),
    'skipAvailable', m.status = 'running' and clock_timestamp() < m.started_at - interval '1.5 seconds',$x$);

select rs._patch('public.rs_match(text,text,text,jsonb)',
  $x$elsif p_action in ('skip', 'start', 'diagnostics', 'events') then
    null;$x$,
  $x$elsif p_action = 'skip' then
    if m.status = 'running' and clock_timestamp() < m.started_at - interval '1.5 seconds' then
      update rs.matches set skip_votes = array(select distinct x from unnest(coalesce(skip_votes, '{}') || me) x)
        where id = v_id returning * into m;
      if (select count(*) from rs.match_players p where p.match_id = v_id and not (p.account_id = any(m.skip_votes))) = 0 then
        update rs.matches set started_at = clock_timestamp() + interval '1.5 seconds', skip_votes = '{}' where id = v_id;
      end if;
    end if;
  elsif p_action in ('start', 'diagnostics', 'events') then
    null;$x$);

-- chaque nouvelle manche repart sans votes
select rs._patch('rs.end_round(uuid,uuid,smallint,text)', 'started_at = now() + interval', 'skip_votes = ''{}'', started_at = now() + interval');

drop function rs._patch(regprocedure, text, text);
