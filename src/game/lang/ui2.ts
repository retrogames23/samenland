import type { Lang } from "@/game/i18n";

/** Texts of the new interface (UI 2). German and English for now; the other six languages fall back to English until
 *  they are translated — that must happen before UI 2 is switched on for players. */
type T = {
  dorf: string; welt: string; lage: string; stage: string; next: (s: string) => string; top: string; figures: string; economy: string; chest: string; chestRoom: (n: string) => string;
  tax: string; perDay: (n: string) => string; residents: string; more: string; today: string; people: string; chronicle: string; adminSwitch: string; stalled: string; openDorf: string;
  bt: { baubar: string; bestand: string; spaeter: string; projekte: string; aufstieg: string }; missing: (s: string) => string; bought: string; grown: string; show: string;
  noneBuildable: string; noneLater: string; noneBought: string; building: (n: number) => string; bauten: string; lageTab: string;
  wt: { uebersicht: string; orte: string; handel: string; gipfel: string; hof: string }; open: string; places: (n: number) => string; roads: (n: number) => string;
  gCount: (a: number, b: number) => string; gRest: (n: number) => string; gNone: string; gYours: string; gFirst: string; gWhen: (d: string) => string;
  hNow: string; hNone: string; hPast: string; hCount: (a: number, b: number) => string; hDone: string; reward: (s: string) => string; tavPick: string;
};
const de: T = {
  dorf: "Dorf", welt: "Welt", lage: "Lage auf einen Blick", stage: "Stufe", next: (s) => `Nächste Stufe: ${s}`, top: "Höchste Stufe erreicht", figures: "Dorfkennzahlen", economy: "Wirtschaft",
  chest: "Gemeindetruhe", chestRoom: (n) => `noch ${n} Platz`, tax: "Tagessteuer", perDay: (n) => `+${n} je Tag`, residents: "Bewohner", more: "Mehr im Dorf", today: "Heute", people: "Leute", chronicle: "Chronik",
  adminSwitch: "Neue Oberfläche (Test)", stalled: "Wachstum stockt", openDorf: "Dorfübersicht öffnen",
  bt: { baubar: "Jetzt baubar", bestand: "Bestand", spaeter: "Später", projekte: "Groß\u00adprojekte", aufstieg: "Aufstieg" }, missing: (s) => `fehlen ${s}`, bought: "Gekauft", grown: "Von selbst entstanden", show: "Zeigen",
  noneBuildable: "Hier ist gerade nichts baubar.", noneLater: "Nichts ist mehr gesperrt.", noneBought: "Noch nichts gekauft.", building: (n) => `Im Bau: ${n}`, bauten: "Bauten", lageTab: "Lage",
  wt: { uebersicht: "Übersicht", orte: "Orte", handel: "Handel & Wege", gipfel: "Gipfelbuch", hof: "Fürstenhof" }, open: "Öffnen", places: (n) => `${n} Orte auf dieser Insel`, roads: (n) => (n === 0 ? "Noch keine Handelsstraße" : n === 1 ? "1 Handelsweg" : `${n} Handelswege`),
  gCount: (a, b) => `${a} von ${b} Naturwundern entdeckt`, gRest: (n) => (n > 0 ? `Die übrigen ${n} bleiben verborgen. Das Buch verrät weder Ort noch Art.` : "Alle Wunder dieser Insel sind entdeckt."), gNone: "Noch kein Wunder entdeckt. Schickt den Schulzen in die Wildnis.", gYours: "Eure Funde", gFirst: "Erstfund", gWhen: (d) => `entdeckt am ${d}`,
  hNow: "Aktueller Erlass", hNone: "Zurzeit liegt kein Erlass vor.", hPast: "Erfüllte Erlasse", hCount: (a, b) => `${a} von ${b}`, hDone: "erfüllt", reward: (s) => `Belohnung ${s}`, tavPick: "Wählt ein Gespräch. Ungelesenes bleibt ungelesen, bis Ihr es öffnet.",
};
const en: T = {
  dorf: "Village", welt: "World", lage: "At a glance", stage: "Stage", next: (s) => `Next stage: ${s}`, top: "Highest stage reached", figures: "Village figures", economy: "Economy",
  chest: "Village chest", chestRoom: (n) => `room for ${n} more`, tax: "Daily tax", perDay: (n) => `+${n} a day`, residents: "Residents", more: "More in the village", today: "Today", people: "People", chronicle: "Chronicle",
  adminSwitch: "New interface (test)", stalled: "Growth is stalled", openDorf: "Open the village overview",
  bt: { baubar: "Build now", bestand: "Owned", spaeter: "Later", projekte: "Great works", aufstieg: "Rise" }, missing: (s) => `${s} short`, bought: "Bought", grown: "Grown by itself", show: "Show",
  noneBuildable: "Nothing can be built here right now.", noneLater: "Nothing is locked any more.", noneBought: "Nothing bought yet.", building: (n) => `Under construction: ${n}`, bauten: "Buildings", lageTab: "Overview",
  wt: { uebersicht: "Overview", orte: "Places", handel: "Trade & roads", gipfel: "Summit book", hof: "Prince's court" }, open: "Open", places: (n) => `${n} places on this island`, roads: (n) => (n === 0 ? "No trade road yet" : n === 1 ? "1 trade route" : `${n} trade routes`),
  gCount: (a, b) => `${a} of ${b} wonders discovered`, gRest: (n) => (n > 0 ? `The other ${n} stay hidden. The book reveals neither place nor kind.` : "Every wonder of this island has been found."), gNone: "No wonder discovered yet. Send the mayor into the wild.", gYours: "Your finds", gFirst: "First find", gWhen: (d) => `discovered on ${d}`,
  hNow: "Current decree", hNone: "There is no decree at the moment.", hPast: "Fulfilled decrees", hCount: (a, b) => `${a} of ${b}`, hDone: "fulfilled", reward: (s) => `Reward ${s}`, tavPick: "Pick a conversation. Unread stays unread until you open it.",
};
export const UI2: Record<Lang, T> = { de, en, fr: en, es: en, ar: en, hi: en, zh: en, ja: en };
