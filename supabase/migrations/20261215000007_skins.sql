-- Skin choisi dans le jeu : enregistré sur le compte pour afficher le vrai personnage
-- de chaque joueur sur les écrans de match (1v1 et 2v2).
alter table rs.accounts add column if not exists skin smallint not null default 0 check (skin between 0 and 200);

do $$
declare src text;
begin
  -- account_json : + skin
  select pg_get_functiondef('rs.account_json(uuid)'::regprocedure) into src;
  if position('''skin'', a.skin' in src) = 0 then
    src := replace(src, $r$'createdAt', rs.ms(a.created_at),$r$, $r$'createdAt', rs.ms(a.created_at), 'skin', a.skin,$r$);
    execute src;
  end if;

  -- rs_account : action "skin"
  select pg_get_functiondef('public.rs_account(text,text,jsonb)'::regprocedure) into src;
  if position('p_action = ''skin''' in src) = 0 then
    src := replace(src, $r$  elsif p_action = 'pumpkin' then$r$,
      $r$  elsif p_action = 'skin' then
    if coalesce((d ->> 'skin')::int, -1) not between 0 and 200 then return rs.err(400, 'Skin invalide'); end if;
    update rs.accounts set skin = (d ->> 'skin')::int where id = me;

  elsif p_action = 'pumpkin' then$r$);
    execute src;
  end if;

  -- vue 2v2 : skin + cape + aura de chaque joueur
  select pg_get_functiondef('rs.match_view_2v2(uuid,uuid)'::regprocedure) into src;
  if position('''skin'', (select' in src) = 0 then
    src := replace(src,
      $r$mp.placements_before + (mp.rating_after is not null)::int))$r$,
      $r$mp.placements_before + (mp.rating_after is not null)::int),
           'skin', (select x.skin from rs.accounts x where x.id = mp.account_id),
           'back', (select x.equipped from rs.accounts x where x.id = mp.account_id),
           'aura', (select x.aura from rs.accounts x where x.id = mp.account_id))$r$);
    execute src;
  end if;
end $$;
