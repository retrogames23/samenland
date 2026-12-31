/**
 * Offline-Werkzeug (docs/wachstumsboni-alternativen.md): Was geschieht mit Wachstumsboni, die VOR der Nahrungskopplung bezahlt wurden? Dasselbe Dorf mit und
 * ohne sie, vom Beginn der Kopplung an Tag für Tag. „abgelaufen“ endet vor der Kopplung, „laufend“ und die Stiftung reichen hinein. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/platztausch/altboni-grenze.ts <grain|workshop|gateway> <Gründung> <Kopplungsbeginn> <Tage> <abgelaufen|laufend|stiftung>
 */
import { householdsOf } from "../../src/game/households";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import type { Bestand } from "../../src/game/versorgung/dorftag";
import { anfangsbestandFuer, ersterTag } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag } from "../../src/game/versorgung/zuzug";
import { effAge, type Seed } from "../../src/game/world";
const [ort, g, k, tage, art] = process.argv.slice(2) as [string, string, string, string, string], D = 864e5; setRealm("europe");
const [x, y] = LOCATIONS[ort]!.at, t0 = Date.parse(`${g}T00:00:00Z`), ab = Date.parse(`${k}T00:00:00Z`);
const kauf = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const dorf = (e: object) => ({ id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: "farm", at: t0 + D }, bought: kauf, ...e }) as unknown as Seed;
const bonus = (at: number) => ({ decisions: [{ event: "journeyman", choice: "settle", cost: 80, at }] });
const mit = dorf(art === "stiftung" ? { bought: [...kauf, { item: "stift:spital:1", at: ab - D }] } : bonus(ab - (art === "laufend" ? 1 : 20) * D)), ohne = dorf({});
const start = ersterTag(ohne, ab), neu = (s: Seed) => ({ s, z: undefined as Seed["zuzug"], b: anfangsbestandFuer({ dorf: s, welt: [s], stichtag: ab }).bestand as Bestand, n: null as number | null, h: 0 });
const A = neu(mit), B = neu(ohne); let rueck = 0, max = 0, mehr = 0, erster = "";
for (let d = start; d < start + Number(tage); d++) {
  for (const v of [A, B]) { const s = v.z ? { ...v.s, zuzug: v.z } : v.s, q = gekoppelterTag({ dorf: s, welt: [s], tag: d, bestand: v.b, bisher: v.n }); v.z = q.dorf.zuzug; v.b = q.ergebnis.bestand; v.n = q.zuzug.haushalte; const w = v.z ? { ...v.s, zuzug: v.z } : v.s; v.h = householdsOf(w, [w], t0 + d * D).length; }
  mehr += A.h - B.h; if (A.h < B.h) { rueck++; max = Math.max(max, B.h - A.h); erster ||= new Date(t0 + d * D).toISOString().slice(0, 10); }
}
console.log([g, ort, k, art, tage, rueck, max, erster, mehr, (effAge(mit, [mit], ab) - effAge(ohne, [ohne], ab)).toFixed(1)].join(";"));
