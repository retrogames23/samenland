/** Ein Messlauf in einem frischen Prozess: erster Aufruf der Dorfchronik, in Teile zerlegt (messen.mjs, private Messseite fürs Telefon). */
import { chronicle, chronicleEvents } from "@/game/chronicle";
import { taxBetween } from "@/game/economy";
import { economyWorldAt } from "@/game/economy-world";
import { FT2_5_TEST } from "@/game/ft2-5";
import { citizensOf, townOf } from "@/game/people";
import { townRank } from "@/game/rank";
import { setRealm } from "@/game/time";
import type { Seed } from "@/game/world";
import { chronikWelt } from "./welt";

const TAG = 864e5, post = (x: unknown) => (globalThis as unknown as { postMessage: (x: unknown) => void }).postMessage(x);
(globalThis as unknown as { onmessage: (m: { data: Record<string, unknown> }) => void }).onmessage = (m) => {
  try {
    const { bauen, text, stand, tage, dorf, neu } = m.data as { bauen?: Parameters<typeof chronikWelt>[0]; text: string; stand: number; tage: number; dorf: number; neu: boolean };
    if (bauen) return post({ text: JSON.stringify(chronikWelt(bauen)) });
    if (neu) FT2_5_TEST["europe"] = 0; // neue Regel für das ganze Fenster: der ungünstigste Fall
    setRealm("europe");
    const welt = economyWorldAt(JSON.parse(text), stand), zahl = (s: Seed) => s.bought?.length ?? 0;
    const s = [...welt].sort((a, b) => zahl(b) - zahl(a) || (a.id < b.id ? -1 : 1))[dorf]!; // die Dörfer mit den meisten Käufen
    const rang = townRank(s, welt, stand); // im Spiel ist der heutige Rang des eigenen Dorfs schon gerechnet
    const P = performance, t0 = P.now(), c = chronicleEvents(s, welt, stand - tage * TAG, stand), t1 = P.now();
    taxBetween(s, c.from, stand, welt); const t2 = P.now();
    const leute = [c.from, stand].map((t) => citizensOf(townOf(s, welt, t)).length)[1]; const t3 = P.now();
    chronicle(s, welt, stand - tage * TAG, stand + 5000); const t4 = P.now();
    const gesellen = c.events.reduce((n, e) => n + (e.code === "journeyman" ? 1 : e.code === "journeymen" ? e.n : 0), 0);
    post({ erst: t3 - t0, ereignisse: t1 - t0, steuer: t2 - t1, wieder: t4 - t3, alter: Math.floor((stand - Date.parse(s.created_at)) / TAG), fenster: Math.round((stand - c.from) / TAG), g: gesellen, rang, leute, kaeufe: zahl(s) });
  } catch (e) { post({ fehler: String(e) }); }
};
