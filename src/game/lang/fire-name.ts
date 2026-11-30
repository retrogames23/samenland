import type { Lang } from "../i18n";

/** Names the building a fire struck — appended to the fire banner and the chronicle line (display only). */
export const FIRE_HIT: Record<Lang, { hit: (k: string) => string; saved: (k: string) => string }> = {
  de: { hit: (k) => `Betroffen: ${k}.`, saved: (k) => `Gerettet: ${k}.` },
  en: { hit: (k) => `Struck: ${k}.`, saved: (k) => `Saved: ${k}.` },
  fr: { hit: (k) => `Bâtiment touché : ${k}.`, saved: (k) => `Bâtiment sauvé : ${k}.` },
  es: { hit: (k) => `Edificio afectado: ${k}.`, saved: (k) => `Edificio salvado: ${k}.` },
  ar: { hit: (k) => `المبنى المتضرر: ${k}.`, saved: (k) => `المبنى الذي نجا: ${k}.` },
  hi: { hit: (k) => `प्रभावित इमारत: ${k}।`, saved: (k) => `बची इमारत: ${k}।` },
  zh: { hit: (k) => `受灾建筑：${k}。`, saved: (k) => `幸免建筑：${k}。` },
  ja: { hit: (k) => `被害を受けた建物：${k}。`, saved: (k) => `守られた建物：${k}。` },
};
