import type { Lang } from "../i18n";

/** The line shown during a stroll when a wayside encounter (wayside.ts) comes into sight. Tapping it walks the mayor there. */
export const WAYSIDE_HINT: Record<Lang, { near: string; go: string }> = {
  de: { near: "Am Wegrand regt sich etwas.", go: "Hingehen" },
  en: { near: "Something stirs by the wayside.", go: "Walk over" },
  fr: { near: "Quelque chose bouge au bord du chemin.", go: "S'approcher" },
  es: { near: "Algo se mueve al borde del camino.", go: "Acercarse" },
  ar: { near: "شيء يتحرك على جانب الطريق.", go: "اقترب" },
  hi: { near: "रास्ते के किनारे कुछ हलचल है।", go: "पास जाएँ" },
  zh: { near: "路边有些动静。", go: "走过去" },
  ja: { near: "道ばたで何かが動いています。", go: "近づく" },
};
