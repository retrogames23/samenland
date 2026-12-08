import { createFileRoute } from "@tanstack/react-router";
import { Game } from "@/components/Game";
import { getServerTime } from "@/game/time.functions";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Samenland – Mittelalter-Aufbauspiel & Dorf-Simulation" },
      { name: "description", content: "Errichte dein eigenes mittelalterliches Dorf in Echtzeit. Gemütliche Aufbausimulation im Browser: Handle mit Nachbarn & lass deine Stadt wachsen – kostenlos!" },
      { property: "og:title", content: "Samenland – Mittelalter-Aufbauspiel & Dorf-Simulation" },
      { name: "twitter:title", content: "Samenland – Mittelalter-Aufbauspiel & Dorf-Simulation" },
      { property: "og:description", content: "Errichte dein eigenes mittelalterliches Dorf in Echtzeit. Gemütliche Aufbausimulation im Browser: Handle mit Nachbarn & lass deine Stadt wachsen – kostenlos!" },
      { name: "twitter:description", content: "Errichte dein eigenes mittelalterliches Dorf in Echtzeit. Gemütliche Aufbausimulation im Browser: Handle mit Nachbarn & lass deine Stadt wachsen – kostenlos!" },
      { property: "og:url", content: "https://samenland.app" },
      { name: "twitter:url", content: "https://samenland.app" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: "https://samenland.app" },
    ],
  }),
  loader: () => getServerTime(),
  component: IndexPage,
});

function IndexPage() {
  const { serverTime } = Route.useLoaderData();
  return <Game serverTime={serverTime} />;
}
