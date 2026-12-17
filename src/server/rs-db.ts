// Accès à la base Supabase du jeu (projet "ranked-surfers").
// Toute la logique sensible (comptes, file, matchs, Elo) vit dans les fonctions SQL public.rs_*,
// qui vérifient elles-mêmes le jeton de session : la clé publique suffit côté serveur.
// Variables d'environnement facultatives : RS_SUPABASE_URL, RS_SUPABASE_KEY.

const DEFAULT_URL = "https://lttjiantnewghjpoxghv.supabase.co";
const DEFAULT_KEY = "sb_publishable_KVZZOMufhkTqFUW5NStO_w_MF_WGq1T";

function env(name: string): string | undefined {
  try {
    return typeof process !== "undefined" ? process.env?.[name] || undefined : undefined;
  } catch {
    return undefined;
  }
}

export class DbError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.status = status;
  }
}

export type RpcFetch = typeof fetch;
let fetcher: RpcFetch = (...args) => fetch(...args);

/** Tests only: replace the network layer. */
export function setRpcFetch(f: RpcFetch | null) {
  fetcher = f ?? ((...args) => fetch(...args));
}

export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = (env("RS_SUPABASE_URL") || DEFAULT_URL).replace(/\/+$/, "");
  const key = env("RS_SUPABASE_KEY") || DEFAULT_KEY;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  // les anciennes clés (JWT) passent aussi en Bearer ; les nouvelles clés sb_* non
  if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetcher(`${url}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers,
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(8000),
      });
      const text = await res.text();
      if (res.ok) return (text ? JSON.parse(text) : null) as T;
      // 40001 / 40P01 : conflit de sérialisation ou interblocage, on rejoue
      if (res.status >= 500 || /40001|40P01/.test(text)) {
        lastError = new DbError(`rpc ${fn} ${res.status}: ${text.slice(0, 200)}`);
      } else {
        throw new DbError(`rpc ${fn} ${res.status}: ${text.slice(0, 200)}`, 500);
      }
    } catch (err) {
      if (err instanceof DbError && err.status === 500) throw err;
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
  }
  throw lastError instanceof DbError
    ? lastError
    : new DbError(String((lastError as Error)?.message || lastError));
}
