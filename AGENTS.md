<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- The Ranked Surfers site is a prebuilt bundle in public/ (rs-index.html served at "/" by src/routes/index.tsx); edit it in place, don't rebuild it as React. Why: it was migrated as compiled output with no source.
- Game API lives in src/server/rs-api.js (ported server.mjs) behind src/routes/api/$.ts; it persists JSON blobs in the rs_store table via service role. Why: preserves the original logic with minimal changes.
- Unity data/wasm files (>25MB) are Lovable assets referenced from the build manifest.json. Why: hosting per-file size limit.
- Initialize game state and access storage only inside a request, never during module evaluation. Why: Workers reject global-scope randomness and asynchronous I/O.
- Do not isolate the site with COEP unless all embedded game documents also opt in. Why: the single-threaded Unity build needs no isolation and otherwise its static iframe is blocked by the browser.
- Keep practice restart controls inside the game iframe and derive timing from run-hud events in a pure browser module. Why: controls remain usable in fullscreen and timing never alters ranked game logic.
