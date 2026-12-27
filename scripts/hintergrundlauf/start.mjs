/** Startet den Lasttest des Hintergrundlaufs (docs/ft4-e1-lasttest.md) mit dem Servercode dieses Arbeitsstands. Nur gegen ein lokales Wegwerf-PostgreSQL. */
import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const hier = path.dirname(fileURLToPath(import.meta.url)), wurzel = path.resolve(hier, "../.."), aus = path.join(wurzel, "node_modules/.cache/hintergrundlauf"), datei = path.join(aus, "last.mjs");
process.env.TZ = "UTC";
const bauen = process.argv[2] === "bauen";
if (bauen || !existsSync(datei)) await build({ root: wurzel, configFile: false, logLevel: "error", publicDir: false, resolve: { alias: [{ find: "@/integrations/supabase/client.server", replacement: path.join(hier, "klient.ts") }, { find: "@", replacement: path.join(wurzel, "src") }] },
  build: { ssr: path.join(hier, "last.ts"), outDir: aus, emptyOutDir: true, rollupOptions: { output: { entryFileNames: "last.mjs" } } }, ssr: { noExternal: true, external: ["postgres"] } });
if (!bauen) { const { main } = await import(pathToFileURL(datei).href); await main(process.argv.slice(2), wurzel); process.exit(0); }
