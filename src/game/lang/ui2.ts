import type { Lang } from "@/game/i18n";

/** Texts of the new interface (UI 2). German and English for now; the other six languages fall back to English until
 *  they are translated — that must happen before UI 2 is switched on for players. */
type T = {
  dorf: string; welt: string; lage: string; stage: string; next: (s: string) => string; top: string; figures: string; economy: string; chest: string; chestRoom: (n: string) => string;
  tax: string; perDay: (n: string) => string; residents: string; more: string; today: string; people: string; chronicle: string; adminSwitch: string; stalled: string; openDorf: string;
  bt: { baubar: string; bestand: string; spaeter: string; projekte: string; aufstieg: string }; missing: (s: string) => string; bought: string; grown: string; show: string;
  noneBuildable: string; noneLater: string; noneBought: string; building: (n: number) => string; bauten: string; lageTab: string;
};
const de: T = {
  dorf: "Dorf", welt: "Welt", lage: "Lage auf einen Blick", stage: "Stufe", next: (s) => `Nächste Stufe: ${s}`, top: "Höchste Stufe erreicht", figures: "Dorfkennzahlen", economy: "Wirtschaft",
  chest: "Gemeindetruhe", chestRoom: (n) => `noch ${n} Platz`, tax: "Tagessteuer", perDay: (n) => `+${n} je Tag`, residents: "Bewohner", more: "Mehr im Dorf", today: "Heute", people: "Leute", chronicle: "Chronik",
  adminSwitch: "Neue Oberfläche (Test)", stalled: "Wachstum stockt", openDorf: "Dorfübersicht öffnen",
  bt: { baubar: "Jetzt baubar", bestand: "Bestand", spaeter: "Später", projekte: "Groß\u00adprojekte", aufstieg: "Aufstieg" }, missing: (s) => `fehlen ${s}`, bought: "Gekauft", grown: "Von selbst entstanden", show: "Zeigen",
  noneBuildable: "Hier ist gerade nichts baubar.", noneLater: "Nichts ist mehr gesperrt.", noneBought: "Noch nichts gekauft.", building: (n) => `Im Bau: ${n}`, bauten: "Bauten", lageTab: "Lage",
};
const en: T = {
  dorf: "Village", welt: "World", lage: "At a glance", stage: "Stage", next: (s) => `Next stage: ${s}`, top: "Highest stage reached", figures: "Village figures", economy: "Economy",
  chest: "Village chest", chestRoom: (n) => `room for ${n} more`, tax: "Daily tax", perDay: (n) => `+${n} a day`, residents: "Residents", more: "More in the village", today: "Today", people: "People", chronicle: "Chronicle",
  adminSwitch: "New interface (test)", stalled: "Growth is stalled", openDorf: "Open the village overview",
  bt: { baubar: "Build now", bestand: "Owned", spaeter: "Later", projekte: "Great works", aufstieg: "Rise" }, missing: (s) => `${s} short`, bought: "Bought", grown: "Grown by itself", show: "Show",
  noneBuildable: "Nothing can be built here right now.", noneLater: "Nothing is locked any more.", noneBought: "Nothing bought yet.", building: (n) => `Under construction: ${n}`, bauten: "Buildings", lageTab: "Overview",
};
export const UI2: Record<Lang, T> = { de, en, fr: en, es: en, ar: en, hi: en, zh: en, ja: en };
