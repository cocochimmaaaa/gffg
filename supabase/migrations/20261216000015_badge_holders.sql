-- Liste publique des joueurs qui ont les badges dessinés par le site (pseudo -> badges).
create or replace function public.rs_badge_holders(p_keys text[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(a.name, b.v), '{}'::jsonb)
    from rs.accounts a
    cross join lateral (
      select jsonb_object_agg(k, true) v from unnest(p_keys) k where coalesce((a.badges ->> k)::boolean, false)
    ) b
   where not a.hidden and b.v is not null
$$;
revoke all on function public.rs_badge_holders(text[]) from public;
grant execute on function public.rs_badge_holders(text[]) to anon, authenticated, service_role;
