// API du jeu Ranked Surfers (/api/*).
// Sans état : chaque requête lit le compte via le cookie de session et délègue à la base.
// Les règles (file d'attente, résultat d'une manche, Elo) sont appliquées en SQL, dans
// une seule transaction : plus d'écritures perdues entre deux joueurs ou deux serveurs.
import { rpc, DbError } from "./rs-db";
import { discordRoute } from "./rs-discord";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
type Account = Json;

const RELEASE = "site-ranked-20261110-memcheck3";
const BUILD_TAG = "undertow-8cde6d3738bca3aad392";
const GAME_ENTRY = "/game/releases/bc9c5131b11fe7a938c6/arena.html";
const SESSION_COOKIE = "rs_sid";
const SESSION_AGE = 30 * 24 * 60 * 60;
const SEASON_LENGTH = 45 * 24 * 60 * 60 * 1000;
const SEASON_ORIGIN = Date.UTC(2026, 11, 15); // début de la saison 1
const RATINGS: Record<string, number> = {
  Unranked: 0,
  Bronze: 900,
  Silver: 1200,
  Gold: 1500,
  Crystal: 1800,
  Pro: 2200,
  "Grand Pro": 2400,
  Emerald: 2600,
};
const AURA_IDS = new Set(["bat-black", "sakura", "toxic"]);
const BADGE_KEYS = [
  "moderator",
  "creator",
  "supporter",
  "pride",
  "pumpkin",
  "topTen",
  "booster",
  "artist",
  "crown",
  "developer",
];
// badges dessinés par le site (rs-badges.js) : la liste publique de qui les a
const EXTRA_BADGES = ["booster", "artist", "crown", "developer", "pride"];

/* --------------------------------------------------------------- catalogue -- */
const RARITY: Record<string, string> = {
  cape: "dc",
  eclipse: "marvel",
  portal: "rare",
  bundle: "epic",
  "piroxx-black": "dc",
  "piroxx-white": "uncommon",
  "piroxx-bundle": "epic",
  "tinso-gold": "epic",
  "japan-cape": "epic",
  "godsave-cape": "legendary",
  "clover-cape": "exclusive",
  "podium-gold": "epic",
  "bat-aura": "epic",
  "sakura-aura": "epic",
  "toxic-aura": "legendary",
  "japan-bundle": "epic",
  "aby-cape": "exclusive",
  "chima-cape": "exclusive",
  "ryd-cape": "exclusive",
  "hix-cape": "exclusive",
};
const ASSET_ITEMS = [
  { id: "cape", name: "Superman Cape", kind: "cape", grants: ["cape"] },
  { id: "portal", name: "Portal Cape", kind: "cape", grants: ["portal"] },
  { id: "eclipse", name: "Dr Strange Cape", kind: "cape", grants: ["podium-silver"] },
  {
    id: "bundle",
    name: "Bundle Superman + Dr Strange",
    kind: "bundle",
    grants: ["cape", "podium-silver"],
  },
  { id: "piroxx-black", name: "Piroxx's cape (black)", kind: "cape", grants: ["night-black"] },
  { id: "piroxx-white", name: "Piroxx's cape (white)", kind: "cape", grants: ["night-white"] },
  {
    id: "piroxx-bundle",
    name: "Piroxx bundle",
    kind: "bundle",
    grants: ["night-black", "night-white"],
  },
  { id: "tinso-gold", name: "Tinso's cape (black & gold)", kind: "cape", grants: ["tinso-gold"] },
  // capes perso : la cape Piroxx avec le pseudo (même animation)
  { id: "aby-cape", name: "Cape Aby", kind: "cape", grants: ["name-aby"] },
  { id: "chima-cape", name: "Cape Chima", kind: "cape", grants: ["name-chima"] },
  { id: "ryd-cape", name: "Cape Ryd", kind: "cape", grants: ["name-ryd"] },
  { id: "hix-cape", name: "Cape Hix", kind: "cape", grants: ["name-hix"] },
  { id: "japan-cape", name: "Neon Tokyo cape", kind: "cape", grants: ["japan-neon"] },
  { id: "godsave-cape", name: "RZN Cape", kind: "cape", grants: ["godsave"] },
  { id: "clover-cape", name: "Exclusive RyzenCape", kind: "cape", grants: ["clover"] },
  { id: "podium-gold", name: "Tournament cape (gold)", kind: "cape", grants: ["podium-gold"] },
  {
    id: "podium-silver",
    name: "Tournament cape (silver)",
    kind: "cape",
    grants: ["podium-silver"],
  },
  { id: "bat-aura", name: "Bat aura", kind: "aura", grants: ["bat-black"] },
  { id: "sakura-aura", name: "Sakura aura", kind: "aura", grants: ["sakura"] },
  { id: "toxic-aura", name: "Toxic aura", kind: "aura", grants: ["toxic"] },
  {
    id: "japan-bundle",
    name: "Neon Tokyo bundle",
    kind: "bundle",
    grants: ["japan-neon", "sakura"],
  },
].map((i) => ({ ...i, rarity: RARITY[i.id] || "epic" }));
// ce que le bot Discord peut donner / retirer
const DISCORD_BADGES: Record<string, string> = {
  moderator: "Modérateur", creator: "Créateur de contenu", supporter: "Supporter", pride: "Pride",
  pumpkin: "Citrouille d'Halloween", topTen: "Top 10 de la saison", booster: "Boost", artist: "Bug Hunter",
  crown: "Couronne", developer: "Développeur",
};
const DISCORD_CATALOG = { items: ASSET_ITEMS, badges: DISCORD_BADGES };
// capes cachées de la boutique : personne ne les voit dans le menu,
// mais elles existent toujours (les joueurs les gardent, l'admin peut les donner)
const SHOP_HIDDEN = new Set(["japan-cape", "podium-gold", "tinso-gold", "piroxx-white", "portal"]);
// la boutique affiche les autres capes, sans achat possible
const SHOP_ITEMS = ASSET_ITEMS.filter((i) => i.kind === "cape" && !SHOP_HIDDEN.has(i.id)).map(
  (i) => ({
    ...i,
    cents: 0,
    available: false,
  }),
);
const ALL_GRANTS = [...new Set(ASSET_ITEMS.flatMap((i) => i.grants))];
const catalogItem = (id: string) => ASSET_ITEMS.find((i) => i.id === id) || null;

/* ----------------------------------------------------------------- helpers -- */
class HttpError extends Error {
  status: number;
  extra: Json;
  constructor(status: number, message: string, extra: Json = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function json(
  body: unknown,
  status = 200,
  headers: Record<string, string | string[]> = {},
): Response {
  const h = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  for (const [k, v] of Object.entries(headers))
    for (const one of Array.isArray(v) ? v : [v]) h.append(k, one);
  return new Response(JSON.stringify(body ?? null), { status, headers: h });
}

/** Résultat d'une fonction SQL : { error, status } devient une erreur HTTP. */
function unwrap<T = Json>(out: Json): T {
  if (
    out &&
    typeof out === "object" &&
    typeof out.error === "string" &&
    Number.isInteger(out.status)
  ) {
    const { error, status, ...extra } = out;
    throw new HttpError(status, error, extra);
  }
  return out as T;
}

function cookie(req: Request, name: string): string | null {
  const hit = (req.headers.get("cookie") || "").match(
    new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"),
  );
  return hit && hit[1] ? decodeURIComponent(hit[1]) : null;
}

async function body(req: Request): Promise<Json> {
  if (req.method === "GET" || req.method === "HEAD") return {};
  try {
    const text = await req.text();
    if (!text) return {};
    const v = JSON.parse(text);
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

function season(now = Date.now()) {
  const index = Math.max(0, Math.floor((now - SEASON_ORIGIN) / SEASON_LENGTH));
  const start = SEASON_ORIGIN + index * SEASON_LENGTH;
  return { id: index + 1, name: `Season ${index + 1}`, start, endsAt: start + SEASON_LENGTH };
}

function playerPublic(acc: Account): Json {
  const s = season();
  const b = acc.badges || {};
  const rank = acc.rank || "Unranked";
  return {
    id: acc.id,
    name: acc.name,
    rating: acc.rating,
    rank,
    status: acc.status || "online",
    presence: acc.presence || "offline",
    position: acc.position ?? null,
    placements: acc.placements,
    placementMatches: Math.max(0, 5 - acc.placements),
    wins: acc.wins || 0,
    losses: acc.losses || 0,
    draws: acc.draws || 0,
    rounds: acc.rounds || 0,
    bestDistance: acc.bestDistance || 0,
    totalDistance: acc.totalDistance || 0,
    friends: { matches: 0, wins: 0 },
    seasonBadges: b.topTen ? [{ seasonId: s.id, seasonName: s.name }] : [],
    isModerator: !!b.moderator,
    isCreator: !!b.creator,
    isSupporter: !!b.supporter,
    moderator: !!b.moderator,
    creator: !!b.creator,
    supporter: !!b.supporter,
    pride: !!b.pride,
    pumpkin: !!b.pumpkin,
    badges: Object.fromEntries(EXTRA_BADGES.map((k) => [k, !!b[k]])),
    role: acc.isAdmin ? "admin" : "player",
    duo: acc.duo || null,
    profile: { bio: "", country: "" },
    seasons: {
      current: { id: s.id, name: s.name },
      peak: { id: s.id, name: s.name, rating: Math.max(acc.rating, 1000), rank },
      history: [{ id: s.id, name: s.name, rating: acc.rating, rank }],
    },
  };
}

function statsBlock(p: Json) {
  const matches = (p.wins || 0) + (p.losses || 0) + (p.draws || 0);
  const best = Math.round(p.bestDistance || 0);
  const total = Math.round(p.totalDistance || 0);
  return {
    matches,
    totalMatches: matches,
    wins: p.wins || 0,
    losses: p.losses || 0,
    drawn: p.draws || 0,
    draws: p.draws || 0,
    winRate: matches ? Math.round(((p.wins || 0) / matches) * 100) : 0,
    rounds: p.rounds || 0,
    best,
    bestDistance: best,
    total,
    totalDistance: total,
    friendMatches: 0,
    friendWins: 0,
  };
}

function inventory(acc: Account) {
  const owned: string[] = acc.owned || [];
  return {
    owned,
    equipped: acc.equipped || "none",
    aura: acc.aura || "none",
    backpack: acc.backpack || "none",
    coins: acc.coins ?? 0,
    copies: Object.fromEntries(owned.map((id) => [id, 1])),
  };
}

/** Plus grande distance et séquence d'un lot de frames de télémétrie. */
export function framesProgress(frames: unknown): { meters: number; seq: number } {
  let meters = 0;
  let seq = 0;
  if (Array.isArray(frames)) {
    for (const f of frames) {
      if (!f || typeof f !== "object") continue;
      const m = Number((f as Json).m);
      const s = Number((f as Json).seq);
      if (Number.isFinite(m) && m > meters) meters = m;
      if (Number.isFinite(s) && s > seq) seq = s;
    }
  }
  return { meters: Math.floor(meters), seq: Math.floor(seq) };
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : undefined);

/* ------------------------------------------------------------------ routes -- */
export async function handleRsApi(req: Request): Promise<Response> {
  const url = new URL(req.url);
  try {
    return await route(req, url);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message, ...err.extra }, err.status);
    if (err instanceof DbError) {
      console.error("[api] db", url.pathname, err.message);
      return json({ error: "Serveur momentanément indisponible, réessaie." }, 503);
    }
    console.error("[api]", req.method, url.pathname, err);
    return json({ error: "Internal error" }, 500);
  }
}

async function route(req: Request, url: URL): Promise<Response> {
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = req.method.toUpperCase();
  const token = cookie(req, SESSION_COOKIE);
  const secure = url.protocol === "https:" ? "; Secure" : "";

  let accountPromise: Promise<Account | null> | null = null;
  const account = () =>
    (accountPromise ??= token
      ? rpc<Account | null>("rs_session", { p_token: token })
      : Promise.resolve(null));
  const requireAccount = async () => {
    const acc = await account();
    if (!acc) throw new HttpError(401, "Connexion requise", { signedOut: true });
    return acc;
  };

  /* --- public -------------------------------------------------------------- */
  if (p.startsWith("/api/discord/")) {
    return discordRoute(req, url, p.slice("/api/discord/".length), token, DISCORD_CATALOG, async () => {
      const acc = await account();
      return !!acc?.isAdmin;
    });
  }
  if (p === "/api/config") {
    return json({
      release: RELEASE,
      build: BUILD_TAG,
      shopOpen: true,
      tradesOpen: false,
      season: season().name,
      minRating: 0,
      online: true,
      gameAvailable: true,
      gameEntry: GAME_ENTRY,
      queueOpen: true,
      registerOpen: true,
      matchmaking: { optionalRatingRange: false },
    });
  }
  if (p === "/api/season") {
    const s = season();
    return json({
      id: s.id,
      name: s.name,
      endsAt: s.endsAt,
      startsAt: s.start,
      length: SEASON_LENGTH,
    });
  }
  if (p === "/api/online")
    return json({ players: await rpc<number>("rs_online", {}), updatedAt: Date.now() });
  if (p === "/api/presence") {
    await account();
    return json({ ok: true });
  }
  if (p === "/api/cup") {
    const cup = await rpc<Json>("rs_cup_public", {});
    return json({ cup: cup ?? null });
  }
  // POV en direct : mise en relation joueur <-> spectateurs (la vidéo ne passe pas par le serveur)
  const stream = p.match(/^\/api\/stream\/(watch|poll|inbox|answer|close)$/);
  if (stream) {
    if (req.method !== "POST") throw new HttpError(405, "Méthode non autorisée");
    if (!token) throw new HttpError(401, "Connecte-toi pour regarder");
    const b = await body(req);
    const data: Json = {};
    for (const k of ["match", "target", "id"])
      if (typeof b[k] === "string") data[k] = b[k].slice(0, 64);
    for (const k of ["offer", "answer"])
      if (typeof b[k] === "string") data[k] = b[k].slice(0, 20000);
    return json(
      unwrap(await rpc("rs_stream", { p_token: token, p_action: stream[1], p_data: data })),
    );
  }
  if (p === "/api/announcements") return json({ announcements: await rpc("rs_announcements", {}) });
  if (p === "/api/client-signals" || p === "/api/reports") return json({ ok: true, reports: [] });

  if (p === "/api/leaderboard/top") {
    const out = await rpc<Json>("rs_leaderboard", { p_offset: 0, p_limit: 1 });
    const top = out?.players?.[0];
    return json(top ? { ...top, position: 1 } : {});
  }
  if (p === "/api/leaderboard/search") {
    const b = await body(req);
    const name = String(b.name ?? url.searchParams.get("name") ?? "").slice(0, 32);
    const mode = (b.mode ?? url.searchParams.get("mode")) === "2v2" ? "2v2" : "1v1";
    return json(await rpc<Json>("rs_leaderboard_search", { p_name: name, p_mode: mode }));
  }
  if (p === "/api/leaderboard/page" || p === "/api/leaderboard") {
    const b = await body(req);
    const offset = Math.max(0, num(b.offset ?? url.searchParams.get("offset")) ?? 0);
    const limit = Math.min(100, Math.max(1, num(b.limit ?? url.searchParams.get("limit")) ?? 25));
    const duo = (b.mode ?? url.searchParams.get("mode")) === "2v2";
    const out = await rpc<Json>(duo ? "rs_leaderboard2" : "rs_leaderboard", {
      p_offset: offset,
      p_limit: limit,
    });
    const me = await account();
    return json({
      total: out.total,
      players: (out.players || []).map((r: Json) => ({ ...r, me: !!me && r.id === me.id })),
    });
  }

  const profile = p.match(/^\/api\/players\/([^/]+)\/(profile|items)$/);
  if (profile) {
    const id = decodeURIComponent(profile[1] ?? "");
    const acc = await rpc<Account | null>("rs_profile", { p_id: id });
    if (!acc) throw new HttpError(404, "Joueur introuvable");
    if (profile[2] === "items")
      return json({ copies: Object.fromEntries((acc.owned || []).map((i: string) => [i, 1])) });
    const player = { ...playerPublic(acc), owns: acc.owned || [] };
    const ranked = statsBlock(acc);
    return json({
      player,
      ranked,
      friendly: { ...ranked, wins: 0, losses: 0, matches: 0 },
      friends: [],
      seasons: player.seasons,
    });
  }
  if (p === "/api/players/search") {
    const b = await body(req);
    const q = String(b.name || url.searchParams.get("name") || "").trim();
    if (!q) return json([]);
    const acc = await rpc<Account | null>("rs_profile", { p_id: q });
    return json(
      acc
        ? [
            {
              id: acc.id,
              name: acc.name,
              rating: acc.rating,
              rank: acc.rank,
              position: acc.position,
            },
          ]
        : [],
    );
  }

  /* --- comptes ------------------------------------------------------------- */
  if (p === "/api/auth/logout") {
    if (token) await rpc("rs_logout", { p_token: token });
    return json({ ok: true, player: null }, 200, {
      "Set-Cookie": [
        `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`,
        "rsq=; Path=/; Max-Age=0; SameSite=Lax",
      ],
    });
  }
  if (p === "/api/auth" || p.startsWith("/api/auth/")) {
    if (m === "POST" || m === "PUT" || m === "PATCH") {
      // seul le formulaire de connexion du site envoie cet en-tête
      if (req.headers.get("x-rs-login") !== "1")
        throw new HttpError(401, "Sign in required", { ok: false, signedOut: true });
      const b = await body(req);
      const register = b.register === true || b.mode === "register";
      const out = unwrap<Json>(
        await rpc("rs_auth", {
          p_name: String(b.name || b.displayName || b.username || ""),
          p_password: String(b.password || ""),
          p_register: register,
        }),
      );
      const acc = out.account as Account;
      return json(
        { ok: true, player: playerPublic(acc), name: acc.name, created: !!out.created },
        200,
        {
          "Set-Cookie": `${SESSION_COOKIE}=${out.token}; Path=/; Max-Age=${SESSION_AGE}; HttpOnly; SameSite=Lax${secure}`,
        },
      );
    }
    const acc = await account();
    if (!acc) return json({ ok: false, signedOut: true, player: null }, 401);
    return json({ ok: true, player: playerPublic(acc) });
  }

  if (p === "/api/me") {
    const acc = await account();
    if (!acc) return json({ error: "Signed out" }, 401);
    if (m === "POST" || m === "PUT" || m === "PATCH") {
      const b = await body(req);
      const out = unwrap<Json>(
        await rpc("rs_account", {
          p_token: token,
          p_action: "rename",
          p_data: { name: b.name || b.displayName },
        }),
      );
      return json(playerPublic(out.account));
    }
    return json(playerPublic(acc));
  }
  if (p === "/api/account/password") {
    await requireAccount();
    const b = await body(req);
    unwrap(
      await rpc("rs_account", {
        p_token: token,
        p_action: "password",
        p_data: {
          current: String(b.current || b.oldPassword || ""),
          password: String(b.password || b.newPassword || ""),
        },
      }),
    );
    return json({ ok: true });
  }
  if (p === "/api/account" || p === "/api/account/name" || p === "/api/profile") {
    const acc = await requireAccount();
    if (m === "POST" || m === "PUT" || m === "PATCH") {
      const b = await body(req);
      const out = unwrap<Json>(
        await rpc("rs_account", {
          p_token: token,
          p_action: "rename",
          p_data: { name: b.name || b.displayName || b.username },
        }),
      );
      return json({ ok: true, name: out.account.name, player: playerPublic(out.account) });
    }
    const me = playerPublic(acc);
    const ranked = statsBlock(acc);
    return json({
      ok: true,
      name: me.name,
      player: me,
      rounds: me.rounds,
      bestDistance: ranked.best,
      totalDistance: ranked.total,
      ranked,
      friendly: statsBlock({}),
      friends: [],
      seasons: me.seasons,
    });
  }
  // statut façon Discord : en ligne, absent, ne pas déranger, invisible
  if (p === "/api/me/status") {
    await requireAccount();
    const b = await body(req);
    unwrap(
      await rpc("rs_account", {
        p_token: token,
        p_action: "status",
        p_data: { status: String(b.status || "") },
      }),
    );
    return json({ ok: true, status: String(b.status) });
  }
  if (p === "/api/me/top1-moment") return json({ show: false });
  if (p === "/api/me/top1-moment/seen") return json({ ok: true });

  /* --- matchmaking --------------------------------------------------------- */
  if (p === "/api/queue") {
    if (!token) throw new HttpError(401, "Connexion requise");
    let action = "poll";
    let mode = "any";
    if (m === "DELETE") action = "leave";
    else if (m === "POST") {
      const b = await body(req);
      action = b.leave ? "leave" : "join";
      mode = ["normal", "blitz", "2v2"].includes(b.mode) ? b.mode : "any";
    }
    const out = await rpc<Json>("rs_queue", { p_token: token, p_action: action, p_mode: mode });
    if (out?.status === 429 && out.cooldownUntil) {
      const secs = Math.max(1, Math.ceil((out.cooldownUntil - Date.now()) / 1000));
      return json(
        { ...out, status: undefined, error: `Queue cooldown: try again in ${secs} seconds.` },
        429,
      );
    }
    return json(unwrap(out));
  }

  /* --- matchs -------------------------------------------------------------- */
  if (p === "/api/matches") {
    if (!token) throw new HttpError(401, "Connexion requise");
    return json(unwrap(await rpc("rs_history", { p_token: token, p_limit: 30 })));
  }
  const sub = p.match(/^\/api\/matches\/([^/]+)(?:\/([a-z0-9-]+))?$/);
  if (sub) {
    if (!token) throw new HttpError(401, "Connexion requise");
    const id = decodeURIComponent(sub[1] ?? "");
    const action = sub[2] || "";
    const b = await body(req);
    if (action === "replays") return json([]);
    if (action === "replay-share") throw new HttpError(404, "Les replays ne sont pas disponibles.");
    if (action === "rematch")
      throw new HttpError(409, "Relance une recherche pour rejouer en classé.");

    let rpcAction = action;
    let data: Json = {};
    switch (action) {
      case "telemetry":
        data = framesProgress(b.frames);
        break;
      case "progress": {
        const f = b.frame && typeof b.frame === "object" ? b.frame : b;
        data = {
          meters: Math.floor(num(f.m ?? f.meters) ?? 0),
          seq: Math.floor(num(f.seq ?? f.sequence) ?? 0),
        };
        break;
      }
      case "finish":
      case "forfeit": {
        data = {
          reason:
            typeof b.reason === "string" ? b.reason : action === "forfeit" ? "quit" : "complete",
        };
        const meters = num(b.meters ?? b.distance);
        if (meters !== undefined) data.meters = Math.floor(meters);
        if (Array.isArray(b.frames)) Object.assign(data, framesProgress(b.frames));
        break;
      }
      case "claim":
        data = { token: typeof b.token === "string" ? b.token.slice(0, 64) : "" };
        break;
      case "mode-vote":
        data = { vote: b.vote };
        break;
      case "chat":
        data = { id: b.id, text: b.text };
        break;
      case "accept":
        rpcAction = "ready";
        break;
      default:
        if (m === "GET") rpcAction = "";
    }
    const out = unwrap<Json>(
      await rpc("rs_match", { p_token: token, p_match: id, p_action: rpcAction, p_data: data }),
    );
    const match = out.match;
    if (action === "chat") return json(out.message || {});
    if (action === "mode-vote") return json({ ok: true, modeVote: match?.modeVote, match });
    if (action === "results") return json({ results: match?.results || {} });
    if (action === "telemetry")
      return json({ ok: true, accepted: Array.isArray(b.frames) ? b.frames.length : 0, match });
    // le client remplace son match par la réponse : elle doit ÊTRE le match
    return json(match);
  }

  /* --- boutique ------------------------------------------------------------ */
  if (p === "/api/shop/config") {
    const acc = await account();
    const owned: string[] = acc?.owned || [];
    return json({
      open: true,
      currency: "coins",
      coins: acc?.coins ?? 0,
      providers: [],
      items: SHOP_ITEMS.map((i) => ({
        ...i,
        requires: [],
        owned: i.grants.every((g) => owned.includes(g)),
        wearable: true,
      })),
    });
  }
  if (p === "/api/shop/inventory") {
    const acc = await account();
    if (!acc)
      return json({
        owned: [],
        equipped: "none",
        aura: "none",
        backpack: "none",
        coins: 0,
        copies: {},
      });
    return json(inventory(acc));
  }
  if (p === "/api/shop/redeem") {
    await requireAccount();
    const b = await body(req);
    const code = String(b.code || "").trim();
    if (!code) throw new HttpError(400, "Enter a code");
    const out = unwrap<Json>(
      await rpc("rs_account", { p_token: token, p_action: "redeem", p_data: { code } }),
    );
    if (!out.admin) throw new HttpError(400, "Invalid code");
    return json({ ok: true, admin: true, code });
  }
  if (p === "/api/shop/equip") {
    const acc = await requireAccount();
    const b = await body(req);
    const item = String(b.item || "none");
    let equipped = acc.equipped || "none";
    let aura = acc.aura || "none";
    if (item === "none") {
      equipped = "none";
      aura = "none";
    } else {
      const entry = catalogItem(item);
      const granted = entry ? entry.grants : [item];
      const owned: string[] = acc.owned || [];
      if (!granted.every((g) => owned.includes(g)))
        throw new HttpError(400, "You do not own that item");
      const a = granted.find((g) => AURA_IDS.has(g));
      const w = granted.find((g) => !AURA_IDS.has(g));
      if (w) equipped = w === "eclipse" ? "podium-silver" : w;
      if (a) aura = a;
    }
    const out = unwrap<Json>(
      await rpc("rs_account", { p_token: token, p_action: "equip", p_data: { equipped, aura } }),
    );
    return json({
      ok: true,
      equipped: out.account.equipped,
      owned: out.account.owned,
      aura: out.account.aura,
    });
  }
  if (p === "/api/shop/orders") {
    const b = await body(req);
    const item = SHOP_ITEMS.find((i) => i.id === b.item);
    if (!item) throw new HttpError(404, "Unknown item");
    return json({ error: "Indisponible" }, 409);
  }
  if (p === "/api/shop/skin") {
    const b = await body(req);
    const skin = Math.floor(Number(b.skin));
    if (!Number.isInteger(skin) || skin < 0 || skin > 200)
      throw new HttpError(400, "Skin invalide");
    if (m === "POST" && token)
      unwrap(await rpc("rs_account", { p_token: token, p_action: "skin", p_data: { skin } }));
    return json({ ok: true, skin });
  }
  // apparence d'un joueur (personnage + cape + aura) pour les écrans de match
  if (p.startsWith("/api/shop/look/")) {
    const id = decodeURIComponent(p.slice("/api/shop/look/".length));
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Unknown player");
    const acc = await rpc<Account | null>("rs_profile", { p_id: id });
    if (!acc) throw new HttpError(404, "Unknown player");
    return json({
      id,
      skin: Number.isInteger(acc.skin) ? acc.skin : 0,
      back: acc.equipped || "none",
      aura: acc.aura || "none",
    });
  }

  /* --- badges -------------------------------------------------------------- */
  if (p === "/api/badges/holders") {
    const holders = await rpc<Json>("rs_badge_holders", { p_keys: EXTRA_BADGES });
    return json({ ok: true, holders: holders || {} });
  }
  if (p === "/api/badges/pumpkin") {
    const acc = await account();
    return json({
      ids: acc?.badges?.pumpkin ? [acc.id] : [],
      from: 0,
      until: Date.now() + 365 * 86400000,
      now: Date.now(),
    });
  }
  if (p === "/api/badges/pumpkin/claim") {
    const acc = await requireAccount();
    unwrap(await rpc("rs_account", { p_token: token, p_action: "pumpkin", p_data: {} }));
    return json({ ok: true, ids: [acc.id] });
  }
  if (p.startsWith("/api/badges/")) {
    const id = decodeURIComponent(p.slice("/api/badges/".length));
    const acc = await rpc<Account | null>("rs_profile", { p_id: id });
    const b = acc?.badges || {};
    return json({
      id,
      owned: Object.values(b).some(Boolean),
      claimed: false,
      name: acc?.name || id,
      cents: 0,
      badges: b,
      grants: [],
    });
  }

  /* --- social (non branché : réponses vides et stables) ---------------------- */
  if (p === "/api/friends")
    return json({ friends: [], incoming: [], outgoing: [], challenges: [] });
  if (p === "/api/notifications") return json([]);
  if (p.startsWith("/api/notifications/")) return json({ ok: true });
  if (p === "/api/trades" || p === "/api/market") {
    if (m === "POST") throw new HttpError(409, "Le marché est fermé.");
    return json({
      listings: [],
      mine: [],
      incoming: [],
      outgoing: [],
      coins: (await account())?.coins ?? 0,
    });
  }
  if (p.startsWith("/api/trades/")) throw new HttpError(404, "Unknown trade");
  if (p === "/api/challenges" || p.startsWith("/api/challenges/"))
    return json({ challenges: [], ok: true });
  // ancien « Moderator desk » : pas de signalements stockés, mais des listes vides
  // au bon format (sinon la page plante). Le vrai panneau admin est local-admin.js.
  if (p === "/api/moderation" || p.startsWith("/api/moderation/"))
    return json({
      ok: true,
      items: [],
      reports: [],
      matches: [],
      audit: [],
      players: [],
      staff: [],
      history: [],
      nextCursor: null,
    });
  if (p === "/api/ops/capacity") return json({ ok: true, players: 1000, matches: 500 });
  if (p.startsWith("/api/shared-replays/")) return json({ ok: true });

  /* --- admin (vérifié en base : is_admin) --------------------------------- */
  if (p.startsWith("/api/admin/")) return admin(req, p.slice("/api/admin/".length), token);

  /* --- anciennes routes de triche / debug : supprimées --------------------- */
  if (p.startsWith("/api/dev/") || p.startsWith("/api/debug/") || p.startsWith("/api/internal/")) {
    throw new HttpError(404, "Not found");
  }

  if (m === "GET") return json({ ok: true });
  throw new HttpError(404, "Not found");
}

async function admin(req: Request, action: string, token: string | null): Promise<Response> {
  if (!token) throw new HttpError(401, "Connexion requise");
  const b = await body(req);
  const call = async (a: string, data: Json = {}) =>
    unwrap<Json>(await rpc("rs_admin", { p_token: token, p_action: a, p_data: data }));
  const lb = (rows: Json[] = []) =>
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      rank: r.rank,
      position: r.position,
    }));
  const state = (out: Json) => {
    const acc = out.account as Account;
    return {
      ok: true,
      player: playerPublic(acc),
      owned: acc.owned,
      equipped: acc.equipped,
      aura: acc.aura,
      coins: acc.coins,
      badges: { ...Object.fromEntries(BADGE_KEYS.map((k) => [k, false])), ...(acc.badges || {}) },
      cheats: { infinityJump: false, noCollide: false, skipCoins: false, stealCoin: false },
      cheatStats: { crashesBlocked: 0, coinsBlocked: 0, steals: 0 },
      stolenCoins: 0,
      match: null,
      ratings: RATINGS,
      leaderboard: lb(out.leaderboard),
      hideMe: false,
      roster: [],
    };
  };

  switch (action) {
    case "state":
      return json(state(await call("state")));
    case "items": {
      const out = await call("state");
      const owned: string[] = out.account.owned || [];
      return json({
        items: ASSET_ITEMS.map((i) => ({ ...i, owned: owned.some((g) => i.grants.includes(g)) })),
      });
    }
    case "rating": {
      let rating = Number(b.rating);
      if (!Number.isFinite(rating) && typeof b.rank === "string") rating = RATINGS[b.rank] ?? NaN;
      if (!Number.isFinite(rating)) throw new HttpError(400, "rating or rank required");
      const out = await call("rating", { rating: Math.round(rating) });
      return json({
        ok: true,
        rating: out.account.rating,
        rank: out.account.rank,
        player: playerPublic(out.account),
      });
    }
    case "grant":
    case "grant-user": {
      const data: Json = {};
      if (b.all) data.add = ALL_GRANTS;
      if (typeof b.item === "string") {
        const item = catalogItem(b.item);
        if (!item) throw new HttpError(404, "Unknown item");
        data.add = item.grants;
      }
      if (typeof b.remove === "string") {
        const item = catalogItem(b.remove);
        if (!item) throw new HttpError(404, "Unknown item");
        data.remove = item.grants;
      } else if (typeof b.drop === "string") data.remove = [b.drop];
      if (b.reset) data.reset = true;
      if (typeof b.coins === "number") data.coins = Math.round(b.coins);
      if (typeof b.badge === "string" && BADGE_KEYS.includes(b.badge))
        Object.assign(data, { badge: b.badge, on: b.on !== false });
      if (action === "grant-user") {
        const name = String(b.name || "").trim();
        if (!name) throw new HttpError(400, "Pseudo requis");
        data.name = name;
      }
      const out = await call(action, data);
      const acc = out.account;
      return json({
        ok: true,
        owned: acc.owned,
        equipped: acc.equipped,
        aura: acc.aura,
        coins: acc.coins,
        roster: [],
        player: action === "grant-user" ? out.target : undefined,
      });
    }
    case "player": {
      const name = String(b.name || "").trim();
      if (!name) throw new HttpError(400, "Pseudo requis");
      const out = await call("lookup", { name });
      return json({ ok: true, player: out.target });
    }
    case "player/update": {
      const name = String(b.name || "").trim();
      if (!name) throw new HttpError(400, "Pseudo requis");
      const data: Json = { name };
      if (b.all) data.add = ALL_GRANTS;
      if (b.reset) data.reset = true;
      if (typeof b.item === "string") {
        const item = catalogItem(b.item);
        if (!item) throw new HttpError(404, "Unknown item");
        data.add = item.grants;
      }
      if (typeof b.remove === "string") {
        const item = catalogItem(b.remove);
        if (!item) throw new HttpError(404, "Unknown item");
        data.remove = item.grants;
      }
      if (typeof b.badge === "string") {
        if (!BADGE_KEYS.includes(b.badge)) throw new HttpError(404, "Unknown badge");
        Object.assign(data, { badge: b.badge, on: b.on !== false });
      }
      for (const k of ["coins", "rating", "rating2"]) {
        if (b[k] !== undefined && b[k] !== "") {
          const n = Number(b[k]);
          if (!Number.isFinite(n)) throw new HttpError(400, `${k} invalide`);
          data[k] = Math.round(n);
        }
      }
      const out = await call("player", data);
      return json({ ok: true, player: out.target });
    }
    case "badge": {
      if (!BADGE_KEYS.includes(String(b.badge))) throw new HttpError(404, "Unknown badge");
      const out = await call("badge", { badge: b.badge, on: b.on !== false });
      return json({ ok: true, badges: out.account.badges, player: playerPublic(out.account) });
    }
    case "leaderboard": {
      const name = String(b.name || "").trim();
      if (!name) throw new HttpError(400, "Pseudo requis");
      const out = await call("leaderboard", { name, action: b.action, rating: b.rating });
      return json({ ok: true, leaderboard: lb(out.leaderboard) });
    }
    case "delete-account": {
      const out = await call("delete-account", { name: String(b.name || "") });
      return json({ ok: true, deleted: b.name, leaderboard: lb(out.leaderboard) });
    }
    case "reset-accounts":
      await call("reset-accounts", { code: String(b.code || "") });
      return json({ ok: true, leaderboard: [] });
    case "reset": {
      const out = await call("grant", { reset: true });
      return json({ ok: true, player: playerPublic(out.account) });
    }
    case "cup":
    case "cup/create":
    case "cup/launch":
    case "cup/winner":
    case "cup/cancel": {
      const act = action === "cup" ? "get" : action.slice("cup/".length);
      const data: Json = {};
      if (act === "create") {
        data.name = typeof b.name === "string" ? b.name : "Cup";
        data.players = Array.isArray(b.players)
          ? b.players.map((x: unknown) => String(x ?? "")).slice(0, 32)
          : [];
      }
      if (act === "winner")
        Object.assign(data, {
          round: Number(b.round),
          idx: Number(b.idx),
          winner: String(b.winner || ""),
        });
      const out = unwrap<Json>(
        await rpc("rs_cup", { p_token: token, p_action: act, p_data: data }),
      );
      return json({ ok: true, cup: out.cup });
    }
    case "announce":
    case "announce/delete":
    case "announce/clear": {
      const act = action === "announce" ? "send" : action.slice("announce/".length);
      const out = unwrap<Json>(
        await rpc("rs_announce", {
          p_token: token,
          p_action: act,
          p_data: {
            text: typeof b.text === "string" ? b.text : "",
            minutes: Number(b.minutes) || 10,
            id: b.id,
          },
        }),
      );
      return json({ ok: true, announcements: out.announcements });
    }
    case "cheat":
    case "cheat/steal-coin":
      throw new HttpError(403, "Les triches sont désactivées en classé.");
    default:
      throw new HttpError(404, "Not found");
  }
}
