/**
 * Schutz der Mark: Vergleich des echten Bestands mit zwei Spielständen (docs/mark-schutz.md). Offline-Werkzeug, vom Spiel nie
 * eingebunden: kein Netz, keine Datenbank. Der Export (docs/sql/mark-schutz/export.sql) bleibt außerhalb des Repositorys.
 *
 *   npx tsx scripts/mark-schutz/vergleich.ts <Arbeitskopie> <export.json> <ergebnis.json>
 *
 * Einmal mit der Arbeitskopie des veröffentlichten Stands, einmal mit der des neuen; beide Ergebnisdateien müssen bytegleich
 * sein. Kennt die Arbeitskopie das Feld (mark-field.ts), nennt das Protokoll zusätzlich jeden Befund im oder am Feld.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { EconomyWorld } from "../../src/game/economy-world";
import type { Seed } from "../../src/game/world";

type Row = (string | number | boolean | null)[];
type Export = Record<string, Row[]> & { exportiert: string };

const [kopie, exportDatei, ziel] = process.argv.slice(2);
if (!kopie || !exportDatei || !ziel)
  throw new Error("Aufruf: vergleich.ts <Arbeitskopie> <export.json> <ergebnis.json>");
const lade = <M>(f: string) => import(resolve(kopie, "src/game", f)) as Promise<M>;

async function main() {
  const T = await lade<typeof import("../../src/game/time")>("time.ts");
  const W = await lade<typeof import("../../src/game/world")>("world.ts");
  const E = await lade<typeof import("../../src/game/economy-world")>("economy-world.ts");
  const S = await lade<typeof import("../../src/game/saplings")>("saplings.ts");
  const M = existsSync(resolve(kopie!, "src/game/mark-field.ts"))
    ? await lade<typeof import("../../src/game/mark-field")>("mark-field.ts")
    : null;

  const D = JSON.parse(readFileSync(exportDatei!, "utf8")) as Export;
  const stand = Date.parse(D.exportiert);
  const jahr = 365 * 864e5;
  const ergebnis: Record<string, unknown> = {};
  let befunde = 0;
  const kurz = (h: ReturnType<typeof createHash>) => h.digest("hex").slice(0, 16);

  for (const karte of T.REALMS) {
    T.setRealm(karte);
    const orte = D.seeds!.filter((s) => s[1] === karte);
    const ids = new Set(orte.map((s) => s[0]));
    const von = (k: string) => (D[k] ?? []).filter((x) => ids.has(x[0]!));
    const platz = (k: string) =>
      von(k).map((x) => ({ seed_id: x[0], item: x[1], created_at: x[2], x: x[3], y: x[4] }));
    const eingabe = {
      seeds: orte.map((s) => ({
        id: s[0],
        realm: karte,
        x: s[2],
        y: s[3],
        created_at: s[4],
        user_id: s[5] ? "u" : null,
        name: "d",
      })),
      purchases: platz("purchases"),
      moves: platz("moves"),
      blessings: von("blessings").map((x) => ({ seed_id: x[0], created_at: x[1] })),
      charters: von("charters").map((x) => ({ seed_id: x[0], path: x[1], created_at: x[2] })),
      encounters: von("encounters").map((x) => ({
        seed_id: x[0],
        event: x[1],
        choice: x[2],
        cost: x[3],
        created_at: x[4],
      })),
      roads: von("roads").map((x) => ({ seed_id: x[0], target_id: x[1], created_at: x[2] })),
      votes: von("votes").map((x) => ({
        seed_id: x[0],
        partner_id: x[1],
        pact: x[2],
        created_at: x[3],
      })),
      works: [],
      gifts: [],
      civic: von("civic").map((x) => ({
        seed_id: x[0],
        chain: x[1],
        x: x[2],
        y: x[3],
        created_at: x[4],
        stage: x[5],
        build_from: x[6],
        build_until: x[7],
      })),
    } as unknown as EconomyWorld;

    // 1. Was steht im oder zu nah am Feld?
    const melde = (art: string, was: unknown, x: unknown, y: unknown) => {
      befunde++;
      console.log(`BEFUND ${karte}: ${art} ${was} auf ${x},${y}`);
    };
    const ecke = M?.MARK_NW[karte];
    if (M && ecke) {
      const gross = (item: unknown) => W.FOOT2.has(W.SPECIAL_KIND[String(item)]!);
      for (const s of orte) {
        const [x, y] = [Number(s[2]), Number(s[3])];
        const dorf = { id: String(s[0]), x, y, created_at: String(s[4]) };
        let d = Infinity;
        for (let j = ecke[1]; j < ecke[1] + M.MARK_H; j++)
          for (let i = ecke[0]; i < ecke[0] + M.MARK_W; i++)
            d = Math.min(d, W.townDist(i, j, dorf));
        if (d < M.MARK_GUARD) melde(`Dorfkern im Abstand ${d.toFixed(2)}`, s[0], x, y);
      }
      for (const [art, k, ix] of [
        ["Kauf", "purchases", 3],
        ["Umsetzung", "moves", 3],
        ["Pflanzung", "plantings", 3],
        ["Gemeindebau", "civic", 2],
      ] as const)
        for (const r of von(k)) {
          if (r[ix] === null || r[ix + 1] === null) continue;
          const [x, y] = [Number(r[ix]), Number(r[ix + 1])];
          if (
            M.inMark(x, y) ||
            (gross(r[1]) && W.FOOT2_BACK.some(([i, j]) => M.inMark(x + i, y + j)))
          )
            melde(art, r[1], x, y);
        }
    }
    if (!orte.length) {
      ergebnis[karte] = { doerfer: 0 };
      continue;
    }

    // 2. Belegte Kacheln, Straßen, Bauplätze und Angebote heute sowie in einem und drei Jahren
    const o: Record<string, unknown> = { doerfer: orte.length };
    for (const [name, jetzt] of [
      ["heute", stand],
      ["in1Jahr", stand + jahr],
      ["in3Jahren", stand + 3 * jahr],
    ] as const) {
      const seeds: Seed[] = E.economyWorldAt(eingabe, jetzt);
      const bild = createHash("sha256");
      const plan = createHash("sha256");
      let belegt = 0;
      let angebote = 0;
      for (let y = 0; y < W.MAP; y++)
        for (let x = 0; x < W.MAP; x++) {
          const s = W.structureAt(x, y, seeds, jetzt);
          if (!s) continue;
          belegt++;
          bild.update(`${x},${y}:${s.kind}:${s.seed.id}:${s.build ?? ""};`);
        }
      const strassen = W.links(seeds);
      bild.update(
        JSON.stringify(strassen.map((l) => [l.a.id, l.b.id, l.since, l.doneAt, l.tiles])),
      );
      if (M)
        for (const l of strassen)
          for (const [x, y] of l.tiles)
            if (M.inMark(x, y)) melde("Straße", `${l.a.id}–${l.b.id}`, x, y);
      for (const s of seeds) {
        const alter = W.effAge(s, seeds, jetzt);
        const p = W.villagePlan(s, seeds, alter, jetzt) as Record<string, unknown> | null;
        plan.update(`${s.id}:${alter}:${JSON.stringify([...W.specialSites(s)])}`);
        plan.update(
          p
            ? JSON.stringify(p, (_, v) =>
                v instanceof Map ? [...v] : v instanceof Set ? [...v] : v,
              )
            : "-",
        );
        const ziele = W.roadCandidates(s, seeds).map((q) => q.id);
        angebote += ziele.length;
        plan.update(ziele.join());
        plan.update(JSON.stringify(S.saplingSpots(s, seeds, () => false, jetzt)));
      }
      o[name] = {
        belegt,
        karte: kurz(bild),
        strassen: strassen.length,
        angebote,
        plan: kurz(plan),
      };
    }

    // 3. Jeder heute zulässige Bauplatz: kleiner Bau, 2×2-Bau, Fischerhütte (jede dritte Kachel)
    const seeds: Seed[] = E.economyWorldAt(eingabe, stand);
    const orteHash = createHash("sha256");
    let zulaessig = 0;
    for (const s of seeds) {
      const weit =
        Math.ceil(W.reachOf(s, Math.max(16, W.radiusOf(W.effAge(s, seeds, stand)) + 14))) + 1;
      for (let y = s.y - weit; y <= s.y + weit; y++)
        for (let x = s.x - weit; x <= s.x + weit; x++)
          for (const item of ["herbs", "beginen", "fisher"]) {
            if (item === "fisher" && (x + y) % 3) continue;
            const e = W.canPlaceSpecial(item, x, y, s, seeds, stand);
            if (e === null) {
              zulaessig++;
              orteHash.update(`${s.id}${item}${x},${y};`);
            } else if (e !== "far") orteHash.update(e);
          }
    }
    o["bauplaetze"] = { zulaessig, hash: kurz(orteHash) };

    // 4. Jedes Dorfpaar in Straßenreichweite: gibt es eine Trasse, und welche Brücke braucht sie?
    const paarHash = createHash("sha256");
    let paare = 0;
    for (const [i, a] of seeds.entries())
      for (const b of seeds.slice(i + 1)) {
        if (Math.hypot(a.x - b.x, a.y - b.y) > 120) continue;
        paare++;
        paarHash.update(`${a.id}${b.id}${W.roadBridge(a, b)};`);
      }
    o["paare"] = { paare, hash: kurz(paarHash) };
    ergebnis[karte] = o;
    console.log(karte, JSON.stringify(o));
  }
  writeFileSync(ziel!, JSON.stringify({ exportiert: D.exportiert, ergebnis }, null, 1));
  console.log(
    M
      ? `Befunde im oder am Feld: ${befunde}`
      : "Diese Arbeitskopie kennt das Feld nicht: nur Vergleichswerte.",
  );
}
void main();
