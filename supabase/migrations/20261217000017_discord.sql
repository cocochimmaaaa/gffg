-- Discord : lier son compte du jeu à son compte Discord + bot /donate /retirer.
-- Tout passe par public.rs_discord, protégé par une clé connue seulement du serveur du site
-- (son empreinte sha256 est rangée dans rs.settings, clé 'discord_key_sha256').
alter table rs.accounts add column if not exists discord_id text;
alter table rs.accounts add column if not exists discord_name text;
alter table rs.accounts add column if not exists discord_avatar text;
alter table rs.accounts add column if not exists discord_linked_at timestamptz;
create unique index if not exists accounts_discord_id_key on rs.accounts (discord_id) where discord_id is not null;

create table if not exists rs.discord_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  by_id text, by_name text,
  target uuid,
  action text, detail jsonb
);
alter table rs.discord_log enable row level security;

create or replace function rs.discord_player(a rs.accounts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'name', a.name, 'owned', to_jsonb(a.owned), 'badges', a.badges,
    'equipped', a.equipped, 'aura', a.aura, 'rating', a.rating, 'rating2', a.rating2,
    'discordId', a.discord_id, 'discordName', a.discord_name)
$$;

create or replace function public.rs_discord(p_key text, p_action text, p_data jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d jsonb := coalesce(p_data, '{}'::jsonb);
  v_hash text := (select value from rs.settings where key = 'discord_key_sha256');
  me uuid;
  t rs.accounts;
  v_add text[]; v_remove text[];
  v_q text;
begin
  if v_hash is null or p_key is null or length(p_key) < 24
     or encode(extensions.digest(p_key, 'sha256'), 'hex') <> v_hash then
    return rs.err(403, 'Clé Discord invalide');
  end if;

  -- site : lier / délier / voir son lien (avec le jeton de session du joueur)
  if p_action in ('link', 'unlink', 'me') then
    me := rs.session_account(d ->> 'token');
    if me is null then return rs.err(401, 'Connexion requise'); end if;
    if p_action = 'link' then
      if coalesce(d ->> 'id', '') !~ '^[0-9]{5,25}$' then return rs.err(400, 'Compte Discord invalide'); end if;
      -- un Discord = un seul compte du jeu : l'ancien lien est retiré
      update rs.accounts set discord_id = null, discord_name = null, discord_avatar = null, discord_linked_at = null
        where discord_id = d ->> 'id' and id <> me;
      update rs.accounts set discord_id = d ->> 'id', discord_name = left(d ->> 'name', 64),
             discord_avatar = left(d ->> 'avatar', 200), discord_linked_at = now(),
             badges = case when coalesce((d ->> 'booster')::boolean, false) then badges || '{"booster": true}' else badges end
        where id = me;
    elsif p_action = 'unlink' then
      update rs.accounts set discord_id = null, discord_name = null, discord_avatar = null, discord_linked_at = null where id = me;
    end if;
    select * into t from rs.accounts where id = me;
    return jsonb_build_object('ok', true, 'discord',
      case when t.discord_id is null then null
           else jsonb_build_object('id', t.discord_id, 'name', t.discord_name, 'avatar', t.discord_avatar) end);
  end if;

  -- bot : recherche de joueurs (autocomplétion)
  if p_action = 'search' then
    v_q := lower(coalesce(d ->> 'q', ''));
    return jsonb_build_object('ok', true, 'players', coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'discordName', x.discord_name))
      from (select a.name, a.discord_name from rs.accounts a
            where v_q = '' or lower(a.name) like '%' || v_q || '%' or lower(coalesce(a.discord_name, '')) like '%' || v_q || '%'
            order by (lower(a.name) like v_q || '%') desc, (a.discord_id is not null) desc, a.last_seen_at desc nulls last
            limit 25) x), '[]'::jsonb));
  end if;

  -- bot : trouver le joueur (pseudo du jeu, ou compte Discord lié)
  if d ? 'discordUser' then
    select * into t from rs.accounts where discord_id = d ->> 'discordUser';
  end if;
  if t.id is null and d ? 'name' then
    select * into t from rs.accounts where name_key = rs.slug(d ->> 'name');
    if t.id is null then
      select * into t from rs.accounts where lower(discord_name) = lower(d ->> 'name') limit 1;
    end if;
  end if;
  if t.id is null then return rs.err(404, 'Joueur introuvable'); end if;

  if p_action = 'player' then
    return jsonb_build_object('ok', true, 'player', rs.discord_player(t));
  end if;

  if p_action = 'give' then
    v_add := coalesce((select array_agg(x) from jsonb_array_elements_text(d -> 'add') x), '{}');
    v_remove := coalesce((select array_agg(x) from jsonb_array_elements_text(d -> 'remove') x), '{}');
    update rs.accounts set
      owned = array(select distinct x from unnest(owned || v_add) x where not (x = any(v_remove))),
      equipped = case when equipped = any(v_remove) then 'none' else equipped end,
      aura = case when aura = any(v_remove) then 'none' else aura end,
      badges = case when d ? 'badge' then badges || jsonb_build_object(d ->> 'badge', coalesce((d ->> 'on')::boolean, true)) else badges end,
      updated_at = now()
    where id = t.id
    returning * into t;
    insert into rs.discord_log (by_id, by_name, target, action, detail)
      values (d ->> 'byId', d ->> 'byName', t.id, p_action, d - 'byId' - 'byName');
    return jsonb_build_object('ok', true, 'player', rs.discord_player(t));
  end if;

  return rs.err(400, 'Action inconnue');
end $$;

revoke all on function public.rs_discord(text, text, jsonb) from public;
grant execute on function public.rs_discord(text, text, jsonb) to anon, authenticated;
