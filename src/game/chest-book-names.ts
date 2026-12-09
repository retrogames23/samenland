import { DICT, type Lang } from "./i18n";
import type { ChestLine } from "./economy";
import { bookKind, type BookKind } from "./chest-book";
import { CHEST_BOOK } from "./lang/chest-book";
import { CHEST } from "./lang/chest";
import { AUSBAU } from "./lang/ausbau";
import { FOUNTAIN } from "./lang/fountain";
import { FREIMARKT } from "./lang/freimarkt";
import { VORHABEN_T } from "./lang/vorhaben";
import { NOTHILFE } from "./lang/nothilfe";
import { CIVIC_T } from "./lang/civic";
import { STIFT_T } from "./lang/stiftung";
import { RESOURCE_T } from "./lang/resources";
import { AUSBAU_BASES, AUSBAU_STEPS } from "./ausbau";
import { isFountain } from "./civic-fountain";
import { isCivicStage } from "./civic";
import { isStiftBau } from "./stiftungszeit";
import { STEINGRUBE } from "./resources";
import { vorhabenOf } from "./vorhaben";
import { monumentOf } from "./world";
import { CHEST_STEPS } from "./economy";

/** Names the chest book cannot know by itself: villages by id, and the office titles of this village's way. */
export type BookNames = { village?: (id: string) => string | undefined; title?: (n: number) => string | undefined };

/** Display name of a purchasable thing by its purchase id; "" when no name table knows it. Texts only. */
export function bookItemName(lang: Lang, item: string, names: BookNames = {}): string {
  const t = DICT[lang];
  if (item === STEINGRUBE) return RESOURCE_T[lang].quarry;
  if (t.items[item]) return t.items[item]![0];
  if (isCivicStage(item)) return CIVIC_T[lang].stages[item][0];
  const mk = monumentOf(item);
  if (mk) return t.monuments[mk]?.title ?? "";
  const title = /^title([1-3])$/.exec(item);
  if (title) return names.title?.(+title[1]! - 1) ?? t.office.title;
  if (item === "rank2" || item === "rank3") return t.rank.exam[item === "rank2" ? 1 : 2] ?? t.rank.title;
  const chest = (CHEST_STEPS as readonly string[]).indexOf(item);
  if (chest >= 0) return `${CHEST[lang].title} · ${CHEST[lang].levels[chest + 1]}`;
  for (const b of AUSBAU_BASES) { const i = (AUSBAU_STEPS[b] as readonly string[]).indexOf(item); if (i >= 0) return `${AUSBAU[lang].names[b]} · ${AUSBAU[lang].stage(i + 2)}`; }
  if (isFountain(item)) return FOUNTAIN[lang].title;
  if (/^freimarkt[1-9][0-9]*$/.test(item)) return FREIMARKT[lang].title;
  const v = vorhabenOf(item);
  if (v) return VORHABEN_T[lang].items[v].title;
  return "";
}

/** What a line was for, in words; "" when the row names nothing known. */
export function bookLineName(lang: Lang, kind: BookKind, item: string, names: BookNames = {}): string {
  const t = DICT[lang];
  switch (kind) {
    case "giftIn": case "giftOut": case "aidIn": case "aidOut": case "visit": case "referral": return (item && names.village?.(item)) || "";
    case "carpenters": return item === "f" ? NOTHILFE[lang].fire : item === "w" ? NOTHILFE[lang].flood : "";
    case "stift": case "stiftKontor": return isStiftBau(item) ? STIFT_T[lang].bau[item] : "";
    case "encounter": return t.enc.events[item]?.[0] ?? "";
    case "work": return t.twin.works[item] ?? "";
    case "build": case "instalment": case "kontor": case "move": case "refund": return bookItemName(lang, item, names);
    default: return "";
  }
}

/** The one-line label of a chest line: a named purchase reads as its name, everything else as `kind: name`. */
export function bookLabel(lang: Lang, l: Pick<ChestLine, "src" | "ref" | "amount" | "sub">, names: BookNames = {}): string {
  const k = bookKind(l), n = k.item === undefined ? "" : bookLineName(lang, k.kind, k.item, names), label = CHEST_BOOK[lang].kinds[k.kind];
  return k.kind === "build" && n ? n : n ? `${label}: ${n}` : label;
}
