/** Startet die Auswertung der E9-Bestandsprüfung (docs/ft3-3-e9-bestandspruefung.md, Stufe 3) mit dem Spielcode dieses Arbeitsstands. */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";

const hier = path.dirname(fileURLToPath(import.meta.url)), wurzel = path.resolve(hier, "../.."), aus = path.join(wurzel, "node_modules/.cache/e9-bestand");
process.env.TZ = "UTC";
await build({ root: wurzel, configFile: false, logLevel: "error", publicDir: false, resolve: { alias: { "@": path.join(wurzel, "src") } },
  build: { ssr: path.join(hier, "lauf.ts"), outDir: aus, emptyOutDir: true, rollupOptions: { output: { entryFileNames: "lauf.mjs" } } }, ssr: { noExternal: true } });
const git = (...a) => execFileSync("git", ["-C", wurzel, ...a], { encoding: "utf8" }).trim();
const codestand = git("rev-parse", "HEAD") + (git("status", "--porcelain") ? " mit lokalen Änderungen" : "");
const { main } = await import(pathToFileURL(path.join(aus, "lauf.mjs")).href);
try { process.exitCode = main(process.argv.slice(2), wurzel, codestand); } catch (e) { console.error(e.message); process.exitCode = 1; }
