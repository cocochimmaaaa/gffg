-- Statut façon Discord sur le pseudo : en ligne, absent, ne pas déranger, invisible.
-- « presence » = ce que les autres voient : hors ligne si invisible ou pas vu depuis 90 s.
alter table rs.accounts add column if not exists status text not null default 'online';
alter table rs.accounts drop constraint if exists accounts_status_check;
alter table rs.accounts add constraint accounts_status_check check (status in ('online', 'idle', 'dnd', 'invisible'));

create or replace function rs.presence_of(p_status text, p_seen timestamptz) returns text
language sql stable set search_path = '' as $$
  select case when p_status = 'invisible' or p_seen is null or p_seen < now() - interval '90 seconds' then 'offline'
              else p_status end
$$;

create or replace function rs._patch(p_fn regprocedure, p_old text, p_new text) returns void
language plpgsql set search_path = '' as $$
declare src text := pg_get_functiondef(p_fn);
begin
  if position(p_old in src) = 0 then raise exception 'patch introuvable dans % : %', p_fn, left(p_old, 80); end if;
  execute replace(src, p_old, p_new);
end $$;

-- compte : son statut choisi + ce que les autres voient
select rs._patch('rs.account_json(uuid)', $x$'createdAt', rs.ms(a.created_at),$x$,
  $x$'createdAt', rs.ms(a.created_at), 'status', a.status, 'presence', rs.presence_of(a.status, a.last_seen_at),$x$);

-- action « status »
select rs._patch('public.rs_account(text,text,jsonb)', $x$  elsif p_action = 'skin' then$x$,
  $x$  elsif p_action = 'status' then
    if coalesce(d ->> 'status', '') not in ('online', 'idle', 'dnd', 'invisible') then return rs.err(400, 'Statut invalide'); end if;
    update rs.accounts set status = d ->> 'status', last_seen_at = now() where id = me;

  elsif p_action = 'skin' then$x$);

-- classements : pastille de présence à côté du pseudo
select rs._patch('public.rs_leaderboard(integer,integer)', $x$'rank', rs.rank_of(rating, placements), 'wins', wins, 'losses', losses)$x$,
  $x$'rank', rs.rank_of(rating, placements), 'wins', wins, 'losses', losses,
        'presence', (select rs.presence_of(x.status, x.last_seen_at) from rs.accounts x where x.id = r.id))$x$);
select rs._patch('public.rs_leaderboard2(integer,integer)', $x$'rank', rs.rank_of(rating2, placements2), 'wins', wins2, 'losses', losses2)$x$,
  $x$'rank', rs.rank_of(rating2, placements2), 'wins', wins2, 'losses', losses2,
        'presence', (select rs.presence_of(x.status, x.last_seen_at) from rs.accounts x where x.id = r.id))$x$);
revoke all on function rs.presence_of(text, timestamptz) from public, anon, authenticated;
drop function rs._patch(regprocedure, text, text);
