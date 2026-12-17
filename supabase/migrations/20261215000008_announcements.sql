-- Annonces admin : un message affiché à tous les joueurs connectés, signé du pseudo de l'admin.
create table if not exists rs.announcements (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references rs.accounts(id) on delete set null,
  name text not null,
  text text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes'
);
create index if not exists announcements_active_idx on rs.announcements (expires_at desc);
alter table rs.announcements enable row level security;

create or replace function public.rs_announcements() returns jsonb
language sql security definer stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'text', text,
           'created', rs.ms(created_at), 'expires', rs.ms(expires_at)) order by created_at), '[]'::jsonb)
    from (select * from rs.announcements where expires_at > now() order by created_at desc limit 5) a
$$;

create or replace function public.rs_announce(p_token text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := rs.session_account(p_token);
  acc rs.accounts;
  d jsonb := coalesce(p_data, '{}'::jsonb);
  v_text text; v_minutes int; v_id uuid;
begin
  if me is null then return rs.err(401, 'Connexion requise'); end if;
  select * into acc from rs.accounts where id = me;
  if not acc.is_admin then return rs.err(403, 'Réservé aux admins'); end if;

  if p_action = 'send' then
    v_text := left(btrim(coalesce(d ->> 'text', '')), 300);
    if v_text = '' then return rs.err(400, 'Message vide'); end if;
    v_minutes := greatest(1, least(1440, coalesce((d ->> 'minutes')::int, 10)));
    if exists (select 1 from rs.announcements where account_id = me and created_at > now() - interval '3 seconds') then
      return rs.err(429, 'Attends quelques secondes avant la prochaine annonce');
    end if;
    insert into rs.announcements (account_id, name, text, expires_at)
      values (me, acc.name, v_text, now() + make_interval(mins => v_minutes));
  elsif p_action = 'delete' then
    begin v_id := (d ->> 'id')::uuid; exception when others then return rs.err(400, 'Annonce inconnue'); end;
    update rs.announcements set expires_at = now() where id = v_id;
  elsif p_action = 'clear' then
    update rs.announcements set expires_at = now() where expires_at > now();
  else
    return rs.err(404, 'Action inconnue');
  end if;
  delete from rs.announcements where expires_at < now() - interval '7 days';
  return jsonb_build_object('ok', true, 'announcements', public.rs_announcements());
end $$;

revoke all on function public.rs_announcements(), public.rs_announce(text, text, jsonb) from public;
grant execute on function public.rs_announcements(), public.rs_announce(text, text, jsonb) to anon, authenticated, service_role;
