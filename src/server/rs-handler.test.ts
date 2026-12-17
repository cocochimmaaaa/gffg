import { afterEach, expect, test, vi } from "vitest";
import { handleRsApi } from "./rs-handler";
import { framesProgress } from "./rs-api";
import { setRpcFetch } from "./rs-db";

type Call = { fn: string; args: Record<string, unknown> };
let calls: Call[] = [];

function mockDb(answer: (fn: string, args: Record<string, unknown>) => unknown) {
  calls = [];
  setRpcFetch(async (input, init) => {
    const fn = String(input).split("/rpc/")[1] ?? "";
    const args = JSON.parse(String(init?.body || "{}"));
    calls.push({ fn, args });
    return new Response(JSON.stringify(answer(fn, args)), { status: 200 });
  });
}

afterEach(() => setRpcFetch(null));

const ACC = {
  id: "a1",
  name: "Ryden",
  rating: 1040,
  placements: 6,
  rank: "Bronze",
  position: 3,
  owned: ["clover"],
  coins: 25,
  badges: {},
};
const req = (path: string, init: RequestInit & { cookie?: string } = {}) =>
  new Request("https://ranked.example" + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.cookie ? { cookie: init.cookie } : {}),
      ...(init.headers || {}),
    },
  });

test("config needs no database and returns JSON", async () => {
  mockDb(() => null);
  const res = await handleRsApi(req("/api/config"));
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ online: true, gameAvailable: true });
  expect(calls).toHaveLength(0);
});

test("login sets an HttpOnly session cookie and never logs in without the form header", async () => {
  mockDb((fn) => (fn === "rs_auth" ? { ok: true, token: "t".repeat(64), account: ACC } : null));
  const blocked = await handleRsApi(
    req("/api/auth", {
      method: "POST",
      body: JSON.stringify({ name: "Ryden", password: "secret1" }),
    }),
  );
  expect(blocked.status).toBe(401);
  const res = await handleRsApi(
    req("/api/auth", {
      method: "POST",
      headers: { "X-RS-Login": "1" },
      body: JSON.stringify({ name: "Ryden", password: "secret1", register: true }),
    }),
  );
  expect(res.status).toBe(200);
  expect(res.headers.get("set-cookie")).toMatch(
    /rs_sid=t+; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax; Secure/,
  );
  expect(calls[0]).toEqual({
    fn: "rs_auth",
    args: { p_name: "Ryden", p_password: "secret1", p_register: true },
  });
});

test("database errors keep their HTTP status and message", async () => {
  mockDb(() => ({ error: "Mot de passe incorrect.", status: 401 }));
  const res = await handleRsApi(
    req("/api/auth", {
      method: "POST",
      headers: { "X-RS-Login": "1" },
      body: JSON.stringify({ name: "Ryden", password: "nope123" }),
    }),
  );
  expect(res.status).toBe(401);
  expect(await res.json()).toEqual({ error: "Mot de passe incorrect." });
});

test("telemetry frames are reduced to the furthest distance before reaching the database", async () => {
  const match = { id: "m1", status: "running", telemetry: [] };
  mockDb(() => ({ match }));
  const res = await handleRsApi(
    req("/api/matches/m1/telemetry", {
      method: "POST",
      cookie: "rs_sid=abc",
      body: JSON.stringify({
        frames: [
          { seq: 1, m: 10.4 },
          { seq: 7, m: 88.9 },
          { seq: 3, m: 40 },
        ],
        token: "x",
      }),
    }),
  );
  expect(res.status).toBe(200);
  expect(calls[0]).toEqual({
    fn: "rs_match",
    args: { p_token: "abc", p_match: "m1", p_action: "telemetry", p_data: { meters: 88, seq: 7 } },
  });
  expect(framesProgress("nope")).toEqual({ meters: 0, seq: 0 });
});

test("finish answers with the match itself, as the client expects", async () => {
  const match = {
    id: "m1",
    status: "complete",
    results: { a1: { meters: 300 } },
    deltas: { a1: 20 },
  };
  mockDb(() => ({ match }));
  const res = await handleRsApi(
    req("/api/matches/m1/finish", {
      method: "POST",
      cookie: "rs_sid=abc",
      body: JSON.stringify({ reason: "crash", token: "x" }),
    }),
  );
  expect(await res.json()).toEqual(match);
  expect(calls[0]?.args).toMatchObject({ p_action: "finish", p_data: { reason: "crash" } });
});

test("queue cooldown is a 429 with a readable message", async () => {
  mockDb(() => ({
    error: "Queue cooldown",
    status: 429,
    queued: false,
    match: null,
    cooldownUntil: Date.now() + 20000,
  }));
  const res = await handleRsApi(
    req("/api/queue", {
      method: "POST",
      cookie: "rs_sid=abc",
      body: JSON.stringify({ mode: "any" }),
    }),
  );
  expect(res.status).toBe(429);
  expect((await res.json()).error).toMatch(/try again in \d+ seconds/);
});

test("signed-out players cannot reach matches, queue or admin", async () => {
  mockDb(() => null);
  for (const path of ["/api/queue", "/api/matches", "/api/matches/m1", "/api/admin/state"]) {
    const res = await handleRsApi(req(path));
    expect(res.status).toBe(401);
  }
});

test("cheat endpoints are disabled and unknown POST routes never rename the player", async () => {
  mockDb((fn) => (fn === "rs_admin" ? { ok: true, account: ACC, leaderboard: [] } : ACC));
  const cheat = await handleRsApi(
    req("/api/admin/cheat", {
      method: "POST",
      cookie: "rs_sid=abc",
      body: JSON.stringify({ name: "noCollide", on: true }),
    }),
  );
  expect(cheat.status).toBe(403);
  const rename = await handleRsApi(
    req("/api/player/signup", {
      method: "POST",
      cookie: "rs_sid=abc",
      body: JSON.stringify({ name: "Hacker" }),
    }),
  );
  expect(rename.status).toBe(404);
  expect(calls.some((c) => c.fn === "rs_account")).toBe(false);
});

test("the shop lists every cape as unavailable and orders are refused", async () => {
  mockDb(() => ACC);
  const cfg = await (await handleRsApi(req("/api/shop/config", { cookie: "rs_sid=abc" }))).json();
  expect(cfg.items.map((i: { id: string }) => i.id)).toEqual([
    "cape",
    "eclipse",
    "piroxx-black",
    "aby-cape",
    "chima-cape",
    "ryd-cape",
    "hix-cape",
    "godsave-cape",
    "clover-cape",
    "podium-silver",
  ]);
  expect(cfg.items.every((i: { available: boolean }) => i.available === false)).toBe(true);
  const order = await handleRsApi(
    req("/api/shop/orders", { method: "POST", body: JSON.stringify({ item: "cape" }) }),
  );
  expect(order.status).toBe(409);
});
