-- Cup visible par tout le monde (lecture seule) : arbre + distances en direct.
-- Montre la cup prévue ou en cours, sinon la dernière terminée depuis moins de 24 h.
create or replace function public.rs_cup_public() returns jsonb
language sql security definer stable set search_path = '' as $$
  select coalesce((
    select rs.cup_json(c.id) from rs.cups c
     where c.status in ('draft', 'running')
        or (c.status = 'complete' and c.ended_at > now() - interval '24 hours')
     order by (c.status in ('draft', 'running')) desc, c.created_at desc
     limit 1), 'null'::jsonb)
$$;
revoke all on function public.rs_cup_public() from public;
grant execute on function public.rs_cup_public() to anon, authenticated, service_role;
