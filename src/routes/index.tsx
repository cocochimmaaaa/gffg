import { createFileRoute } from "@tanstack/react-router";

// The game site is a prebuilt page in public/rs-index.html; serve it as-is at "/".
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ranked Surfers" },
      { name: "description", content: "Ranked Surfers: competitive surfing races with Elo ranks, capes and a shop." },
      { property: "og:title", content: "Ranked Surfers" },
      { property: "og:description", content: "Competitive surfing races with Elo ranks, capes and a shop." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  server: {
    handlers: {
      GET: async ({ request }) => {
        const page = await fetch(new URL("/rs-index.html", request.url));
        return new Response(await page.text(), {
          headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
  component: () => null,
});
