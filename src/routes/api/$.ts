import { createFileRoute } from "@tanstack/react-router";
import { handleRsApi } from "@/server/rs-handler";

// Game API (accounts, sessions, matchmaking, Elo, shop, admin). The game client calls /api/*.
const handler = ({ request }: { request: Request }) => handleRsApi(request);

export const Route = createFileRoute("/api/$")({
  server: {
    handlers: { GET: handler, POST: handler, PUT: handler, PATCH: handler, DELETE: handler, HEAD: handler },
  },
});
