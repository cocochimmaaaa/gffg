// Discord pour Ranked Surfers :
//  - « Lier mon Discord » sur le site (OAuth2, portée identify)
//  - le bot : /donate, /retirer, /profil (Discord appelle directement le site, pas de serveur 24h/24)
//
// Variables d'environnement (Netlify / Lovable) :
//   DISCORD_APP_ID          ID de l'application (= client ID)            public
//   DISCORD_PUBLIC_KEY      clé publique de l'application                public
//   DISCORD_CLIENT_SECRET   secret OAuth2                                 SECRET
//   DISCORD_BOT_TOKEN       token du bot                                  SECRET
//   DISCORD_GUILD_ID        ID de ton serveur Discord                     public
//   DISCORD_ADMIN_ROLES     (facultatif) IDs de rôles autorisés, séparés par des virgules
//   RS_DISCORD_KEY          clé entre le site et la base                  SECRET
import { rpc } from "./rs-db";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
export type DiscordCatalog = {
  items: { id: string; name: string; kind: string; grants: string[] }[];
  badges: Record<string, string>;
};

const API = "https://discord.com/api/v10";
const STATE_COOKIE = "rs_dst";
const RED = 0xe11d48;
const KINDS: Record<string, string> = { badge: "Badge", cape: "Cape", aura: "Aura", bundle: "Pack" };

export function env(name: string): string {
  try {
    return (typeof process !== "undefined" && process.env?.[name]) || "";
  } catch {
    return "";
  }
}

const out = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

async function db(action: string, data: Json = {}): Promise<Json> {
  return rpc<Json>("rs_discord", { p_key: env("RS_DISCORD_KEY"), p_action: action, p_data: data });
}

/* ---------- signature des requêtes Discord (Ed25519) ---------- */
// WebCrypto : marche sur Node, Netlify, Vercel et Cloudflare (Lovable)
const hex = (h: string) => new Uint8Array((h.match(/../g) || []).map((x) => parseInt(x, 16)));
export async function verifyDiscord(publicKeyHex: string, signature: string, timestamp: string, raw: string): Promise<boolean> {
  try {
    if (!/^[0-9a-f]{64}$/i.test(publicKeyHex) || !/^[0-9a-f]{128}$/i.test(signature)) return false;
    const key = await crypto.subtle.importKey("raw", hex(publicKeyHex), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, hex(signature), new TextEncoder().encode(timestamp + raw));
  } catch {
    return false;
  }
}

/* ---------- commandes du bot ---------- */
const TYPE_CHOICES = Object.entries(KINDS).map(([value, name]) => ({ name, value }));
export const COMMANDS = [
  {
    name: "donate",
    description: "Donner un badge, une cape, une aura ou un pack à un joueur du jeu",
    default_member_permissions: "8",
    dm_permission: false,
    options: [
      { type: 3, name: "joueur", description: "Pseudo dans le jeu (ou son Discord lié)", required: true, autocomplete: true },
      { type: 3, name: "type", description: "Badge, cape, aura ou pack", required: true, choices: TYPE_CHOICES },
      { type: 3, name: "objet", description: "Ce que tu donnes", required: true, autocomplete: true },
    ],
  },
  {
    name: "retirer",
    description: "Retirer un badge, une cape, une aura ou un pack à un joueur du jeu",
    default_member_permissions: "8",
    dm_permission: false,
    options: [
      { type: 3, name: "joueur", description: "Pseudo dans le jeu (ou son Discord lié)", required: true, autocomplete: true },
      { type: 3, name: "type", description: "Badge, cape, aura ou pack", required: true, choices: TYPE_CHOICES },
      { type: 3, name: "objet", description: "Ce que tu retires", required: true, autocomplete: true },
    ],
  },
  {
    name: "profil",
    description: "Voir le profil d'un joueur du jeu (Elo, badges, capes)",
    dm_permission: false,
    options: [{ type: 3, name: "joueur", description: "Pseudo dans le jeu", required: true, autocomplete: true }],
  },
];

function opts(data: Json): Json {
  const o: Json = {};
  for (const x of data?.options || []) o[x.name] = x;
  return o;
}

function isStaff(i: Json): boolean {
  const perms = BigInt(i?.member?.permissions || "0");
  if ((perms & 8n) === 8n || (perms & 32n) === 32n) return true; // administrateur / gérer le serveur
  const roles = env("DISCORD_ADMIN_ROLES").split(",").map((s) => s.trim()).filter(Boolean);
  return (i?.member?.roles || []).some((r: string) => roles.includes(r));
}

function objects(cat: DiscordCatalog, kind: string) {
  if (kind === "badge") return Object.entries(cat.badges).map(([id, name]) => ({ id, name, grants: [] as string[] }));
  return cat.items.filter((i) => i.kind === kind);
}

function has(player: Json, kind: string, o: { id: string; grants: string[] }): boolean {
  if (kind === "badge") return !!player?.badges?.[o.id];
  const owned: string[] = player?.owned || [];
  return o.grants.length > 0 && o.grants.every((g) => owned.includes(g));
}

const msg = (text: string, ephemeral = true) => ({
  type: 4,
  data: { embeds: [{ description: text, color: RED }], flags: ephemeral ? 64 : 0, allowed_mentions: { parse: [] } },
});

async function autocomplete(i: Json, cat: DiscordCatalog) {
  const o = opts(i.data);
  const focused = Object.values(o).find((x: Json) => x.focused) as Json;
  const q = String(focused?.value || "").toLowerCase();
  let choices: { name: string; value: string }[] = [];
  if (focused?.name === "joueur") {
    const r = await db("search", { q });
    choices = (r.players || []).map((p: Json) => ({
      name: (p.discordName ? `${p.name} · @${p.discordName}` : p.name).slice(0, 100),
      value: String(p.name).slice(0, 100),
    }));
  } else if (focused?.name === "objet") {
    const kind = String(o.type?.value || "");
    const removing = i.data.name === "retirer";
    let player: Json = null;
    if (o.joueur?.value) {
      try {
        player = (await db("player", { name: o.joueur.value })).player;
      } catch {
        player = null;
      }
    }
    if (!kind) choices = [{ name: "Choisis d'abord le type (badge, cape, aura, pack)", value: "_" }];
    else
      choices = objects(cat, kind)
        .filter((x) => !q || x.name.toLowerCase().includes(q) || x.id.includes(q))
        .filter((x) => !removing || !player || has(player, kind, x))
        .map((x) => ({
          name: (x.name + (player && !removing && has(player, kind, x) ? " (déjà à lui)" : "")).slice(0, 100),
          value: x.id,
        }));
    if (removing && player && kind && !choices.length) choices = [{ name: "Il n'a rien de ce type", value: "_" }];
  }
  return { type: 8, data: { choices: choices.slice(0, 25) } };
}

async function command(i: Json, cat: DiscordCatalog) {
  const name = i.data?.name;
  const o = opts(i.data);
  const guild = env("DISCORD_GUILD_ID");
  if (guild && i.guild_id !== guild) return msg("Ce bot ne marche que sur le serveur Ranked Surfers.");
  const who = String(o.joueur?.value || "").trim();

  if (name === "profil") {
    let r: Json;
    try {
      r = await db("player", { name: who });
    } catch {
      return msg("Serveur du jeu injoignable, réessaie.");
    }
    if (r.error) return msg(`Joueur **${who}** introuvable.`);
    const p = r.player;
    const badges = Object.entries(cat.badges).filter(([k]) => p.badges?.[k]).map(([, v]) => v);
    const capes = cat.items.filter((x) => x.kind !== "bundle" && has(p, x.kind, x)).map((x) => x.name);
    return {
      type: 4,
      data: {
        allowed_mentions: { parse: [] },
        embeds: [{
          title: p.name,
          color: RED,
          fields: [
            { name: "Elo 1v1", value: String(p.rating ?? "—"), inline: true },
            { name: "Elo 2v2", value: String(p.rating2 ?? "—"), inline: true },
            { name: "Discord", value: p.discordId ? `<@${p.discordId}>` : "pas lié", inline: true },
            { name: "Badges", value: badges.join(", ").slice(0, 1000) || "aucun" },
            { name: "Capes et auras", value: capes.join(", ").slice(0, 1000) || "aucune" },
          ],
        }],
      },
    };
  }

  if (name !== "donate" && name !== "retirer") return msg("Commande inconnue.");
  if (!isStaff(i)) return msg("Seuls les admins du serveur peuvent faire ça.");
  const kind = String(o.type?.value || "");
  const id = String(o.objet?.value || "");
  const obj = objects(cat, kind).find((x) => x.id === id || x.name.toLowerCase() === id.toLowerCase());
  if (!obj) return msg("Objet inconnu : choisis-le dans la liste proposée.");
  const give = name === "donate";
  const by = i.member?.user || i.user || {};
  const data: Json = { name: who, byId: by.id, byName: by.global_name || by.username, kind, item: obj.id };
  if (kind === "badge") Object.assign(data, { badge: obj.id, on: give });
  else data[give ? "add" : "remove"] = obj.grants;
  let r: Json;
  try {
    r = await db("give", data);
  } catch {
    return msg("Serveur du jeu injoignable, réessaie.");
  }
  if (r.error) return msg(r.status === 404 ? `Joueur **${who}** introuvable.` : `Erreur : ${r.error}`);
  const p = r.player;
  const tag = p.discordId ? ` (<@${p.discordId}>)` : "";
  return {
    type: 4,
    data: {
      allowed_mentions: { users: p.discordId ? [p.discordId] : [] },
      embeds: [{
        title: give ? "🎁 Objet donné" : "Objet retiré",
        description: give
          ? `**${p.name}**${tag} a reçu : **${obj.name}** (${KINDS[kind]})`
          : `**${obj.name}** (${KINDS[kind]}) retiré à **${p.name}**${tag}`,
        color: give ? RED : 0x6b7280,
        footer: { text: `par ${data.byName || "un admin"}` },
      }],
    },
  };
}

export async function handleInteraction(req: Request, cat: DiscordCatalog): Promise<Response> {
  const raw = await req.text();
  const ok = await verifyDiscord(
    env("DISCORD_PUBLIC_KEY"),
    req.headers.get("x-signature-ed25519") || "",
    req.headers.get("x-signature-timestamp") || "",
    raw,
  );
  if (!ok) return new Response("invalid request signature", { status: 401 });
  const i = JSON.parse(raw);
  if (i.type === 1) return out({ type: 1 }); // PING de Discord
  if (i.type === 4) return out(await autocomplete(i, cat));
  if (i.type === 2) return out(await command(i, cat));
  return out(msg("Interaction inconnue."));
}

/* ---------- liaison du compte (OAuth2) ---------- */
function cookieOf(req: Request, name: string): string | null {
  const hit = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return hit ? decodeURIComponent(hit[1]!) : null;
}

const back = (url: URL, status: string, extra: Record<string, string> = {}) =>
  new Response(null, { status: 302, headers: { Location: `${url.origin}/?discord=${status}`, "Cache-Control": "no-store", ...extra } });

export const discordReady = () =>
  !!(env("DISCORD_APP_ID") && env("DISCORD_CLIENT_SECRET") && env("RS_DISCORD_KEY"));

export async function discordRoute(
  req: Request,
  url: URL,
  sub: string,
  token: string | null,
  cat: DiscordCatalog,
  isAdmin: () => Promise<boolean>,
): Promise<Response> {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  const redirect = `${url.origin}/api/discord/callback`;

  if (sub === "interactions" && req.method === "POST") return handleInteraction(req, cat);

  if (sub === "me") {
    if (!token || !env("RS_DISCORD_KEY")) return out({ configured: discordReady(), discord: null });
    const r = await db("me", { token });
    return out({ configured: discordReady(), discord: r.discord ?? null });
  }

  if (sub === "unlink" && req.method === "POST") {
    if (!token) return out({ error: "Connexion requise" }, 401);
    const r = await db("unlink", { token });
    return out(r.error ? { error: r.error } : { ok: true, discord: null }, r.error ? r.status : 200);
  }

  if (sub === "login") {
    if (!discordReady()) return back(url, "off");
    if (!token) return back(url, "login");
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    const q = new URLSearchParams({
      client_id: env("DISCORD_APP_ID"),
      response_type: "code",
      redirect_uri: redirect,
      scope: "identify",
      state,
    });
    return new Response(null, {
      status: 302,
      headers: {
        Location: `https://discord.com/oauth2/authorize?${q}`,
        "Set-Cookie": `${STATE_COOKIE}=${state}; Path=/api/discord; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (sub === "callback") {
    const clear = { "Set-Cookie": `${STATE_COOKIE}=; Path=/api/discord; Max-Age=0; HttpOnly; SameSite=Lax${secure}` };
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    if (!code || !state || state !== cookieOf(req, STATE_COOKIE)) return back(url, "error", clear);
    if (!token) return back(url, "login", clear);
    const tr = await fetch(`${API}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env("DISCORD_APP_ID"),
        client_secret: env("DISCORD_CLIENT_SECRET"),
        grant_type: "authorization_code",
        code,
        redirect_uri: redirect,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tr.ok) return back(url, "error", clear);
    const tok = await tr.json();
    const ur = await fetch(`${API}/users/@me`, {
      headers: { Authorization: `Bearer ${tok.access_token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!ur.ok) return back(url, "error", clear);
    const u = await ur.json();
    // badge Boost automatique si la personne booste le serveur
    let booster = false;
    if (env("DISCORD_GUILD_ID") && env("DISCORD_BOT_TOKEN")) {
      try {
        const mr = await fetch(`${API}/guilds/${env("DISCORD_GUILD_ID")}/members/${u.id}`, {
          headers: { Authorization: `Bot ${env("DISCORD_BOT_TOKEN")}` },
          signal: AbortSignal.timeout(5000),
        });
        if (mr.ok) booster = !!(await mr.json()).premium_since;
      } catch {
        /* pas grave */
      }
    }
    const r = await db("link", {
      token,
      id: String(u.id),
      name: u.global_name || u.username,
      avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64` : null,
      booster,
    });
    return back(url, r.error ? "error" : "linked", clear);
  }

  if (sub === "setup") {
    // installe /donate /retirer /profil sur ton serveur (réservé aux admins du jeu)
    if (!(await isAdmin())) return out({ error: "Réservé aux admins du jeu" }, 403);
    const app = env("DISCORD_APP_ID"), bot = env("DISCORD_BOT_TOKEN"), guild = env("DISCORD_GUILD_ID");
    const missing = ["DISCORD_APP_ID", "DISCORD_PUBLIC_KEY", "DISCORD_CLIENT_SECRET", "DISCORD_BOT_TOKEN", "DISCORD_GUILD_ID", "RS_DISCORD_KEY"]
      .filter((k) => !env(k));
    if (!app || !bot) return out({ ok: false, missing });
    const target = guild ? `${API}/applications/${app}/guilds/${guild}/commands` : `${API}/applications/${app}/commands`;
    const r = await fetch(target, {
      method: "PUT",
      headers: { Authorization: `Bot ${bot}`, "Content-Type": "application/json" },
      body: JSON.stringify(COMMANDS),
      signal: AbortSignal.timeout(10000),
    });
    const text = await r.text();
    return out({
      ok: r.ok,
      missing,
      commands: r.ok ? COMMANDS.map((c) => "/" + c.name) : undefined,
      discordError: r.ok ? undefined : text.slice(0, 400),
      interactionsUrl: `${url.origin}/api/discord/interactions`,
      redirectUrl: redirect,
      invite: `https://discord.com/oauth2/authorize?client_id=${app}&scope=bot+applications.commands&permissions=0`,
    });
  }

  return out({ error: "Not found" }, 404);
}
