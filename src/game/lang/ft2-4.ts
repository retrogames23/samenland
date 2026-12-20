import type { Lang } from "../i18n";
import { ft24Active } from "../ft2-4";
import { AUSBAU } from "./ausbau";

/**
 * FT2-4 + FT5b-0 (ft2-4.ts, migration 0211): the purchase text of Speicher 3 (granary3) once FT2-4 holds on the map
 * (ft24Active(realm, now)). It names the one real effect of the step – +GRANARY3_STORE storage for wood and for stone –
 * and no larder effect. Before the switch the card keeps lang/ausbau.ts granary3 unchanged (the step has no real effect
 * yet; Speicher 3 has no buyers). Speicher 2 (granary2) is NOT part of this: its text waits for Stephan's decision K5.
 * ft2-4.test.ts checks every language against GRANARY3_STORE.
 */
type Text = { granary3: string };
export const FT2_4_TEXT: Record<Lang, Text> = {
  de: { granary3: "Mehr Lagerplatz für Holz und Stein: je +150." },
  en: { granary3: "More storage for wood and stone: +150 each." },
  fr: { granary3: "Plus de place pour le bois et la pierre : +150 chacun." },
  es: { granary3: "Más almacén para madera y piedra: +150 de cada una." },
  ar: { granary3: "سعة تخزين أكبر للخشب والحجر: +150 لكلٍّ منهما." },
  hi: { granary3: "लकड़ी और पत्थर के लिए अधिक भंडारण: दोनों में +150।" },
  zh: { granary3: "木材和石料的储量增加：各 +150。" },
  ja: { granary3: "木材と石材の貯蔵が増える：それぞれ +150。" },
};
/** The effect line of an Ausbau step as the card and the purchase message show it on `realm` at `at`. */
export const ausbauStepText = (k: string, lang: Lang, realm: string | null | undefined, at: number): string =>
  k === "granary3" && ft24Active(realm, at) ? FT2_4_TEXT[lang].granary3 : (AUSBAU[lang].steps[k]?.[1] ?? "");
