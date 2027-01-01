# Samenland

**A slow, cozy, shared settlement game set in Northern Germany around 1500.**

Plant a single seed somewhere on a large shared map — and watch a hamlet grow, in real time, into a village, a market town and eventually a Hanseatic city. Your town keeps growing whether you are watching or not. Every now and then you step in: you decide on trade roads, answer visitors, commission buildings and walk through the streets as the village mayor (*Schulze*).

Live: **https://samenland.app**

## Features

- **Real-time, deterministic growth** – towns are a pure function of their seed position and founding time, so every player sees exactly the same town, even offline.
- **Shared multiplayer maps** – eleven maps in four regions of the world (Europe, US East, US West, Asia), each on its region's clock; neighbouring towns connect by trade roads and slowly grow together.
- **Living villagers** – every resident has a home, a craft, a daily routine, Sundays, weddings, illness and feasts, all derived from the shared clock.
- **Historical setting** – Northern Germany c. 1500: church feasts, three-field rotation, guilds, the prince's court, fires, floods and raids.
- **Day, night, seasons and weather** – real sunrise/sunset times per realm, seasonal art and atmospheric weather.
- **Isometric painted look** – 2:1 isometric canvas renderer with sprites, night window layers and depth-sorted occlusion.
- **Eight languages** – German, English, French, Spanish, Arabic (RTL), Hindi, Simplified Chinese and Japanese.

## Tech stack

- [TanStack Start](https://tanstack.com/start) (React 19, SSR, server functions) on Vite 8
- TypeScript, Tailwind CSS v4
- HTML5 Canvas renderer (no game engine)
- Supabase-compatible backend (Postgres, auth, realtime) via Lovable Cloud
- Vitest for tests

## Getting started

Requirements: Node.js 22.12+ (or [Bun](https://bun.sh)); `bun.lock` is the lockfile, and CI uses Bun.

```sh
git clone <this-repository-url>
cd samenland
bun install        # or: npm install (ignores bun.lock)
npm run dev        # starts the dev server on http://localhost:8080
npm test           # runs the test suite
```

The app expects backend credentials in `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`). Database migrations live in `drizzle/migrations/` (plain SQL, numbered in journal order); `supabase/` holds only the project configuration. How migrations reach production through Lovable (companion migration, checklist, journal rules) is described in [docs/lovable-datenbankmigrationen.md](docs/lovable-datenbankmigrationen.md) — read it before any database work.

## Project structure

```text
src/
  game/         simulation, economy, villagers, seasons, weather and the canvas renderer
    lang/       game texts and translation catalogs
  components/   React UI (HUD, windows, overlays)
  routes/       TanStack routes and server endpoints
  assets/       sprites, music and sound
drizzle/        database migrations (migrations/) and the Drizzle Kit placeholder schema
supabase/       backend project configuration (config.toml)
```

Design rules for each area are documented in the `AGENTS.md` files throughout the repository — please read them before changing game logic. The binding design principles of the economy are in [docs/WIRTSCHAFT_DESIGNGRUNDSAETZE.md](docs/WIRTSCHAFT_DESIGNGRUNDSAETZE.md) (German). The key principle: **game state is derived, not stored.** Growth, villagers, goods and events are computed from seeds and the shared clock; the database stores only player decisions.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Samenland — the source code **and all assets** (sprites, illustrations, music, sounds, texts) — is released under the [MIT License](LICENSE).

Developed by **Stephan Dörner** using a combination of [Lovable](https://lovable.dev/invite/LN0I260), Claude Code, ChatGPT and Google Gemini.
