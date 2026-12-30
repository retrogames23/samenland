/**
 * Rollenspiel: lokale Erinnerung. Sie ist Komfort, nie Nachweis eines Fortschritts, und kennt genau die Einträge unten.
 * Der Prototyp hält sie im Arbeitsspeicher. Vorgesehener Ort später: Browser, je Konto und Dorf.
 */
import { known, unknown, type Known } from "./known";

export const MEMORY = { quacksalber: ["geduldet", "fortgeschickt"] } as const;
export type MemoryShape = { [K in keyof typeof MEMORY]: (typeof MEMORY)[K][number] };
export type MemoryKey = keyof MemoryShape;
export type Remember = { [K in MemoryKey]: { key: K; value: MemoryShape[K] } }[MemoryKey];
/** null = gelesen und nichts gemerkt; unbekannt = nicht lesbar oder kein gültiger Eintrag. */
export type Memory = { readonly [K in MemoryKey]: Known<MemoryShape[K] | null> };

export const isRemember = (v: { key: string; value: string }): v is Remember =>
  Object.hasOwn(MEMORY, v.key) &&
  (MEMORY[v.key as MemoryKey] as readonly string[]).includes(v.value);

/** Ablage hinter der Erinnerung; darf beim Lesen und Schreiben werfen (gesperrter Browserspeicher). */
export interface MemoryPort {
  get(key: string): string | null;
  set(key: string, value: string): void;
}
export type MemoryScope = { account: string; village: string };
const at = (s: MemoryScope, key: string) => JSON.stringify([s.account, s.village, key]);

export function readMemory(port: MemoryPort, scope: MemoryScope): Memory {
  const one = (key: MemoryKey): Known<string | null> => {
    try {
      const value = port.get(at(scope, key));
      if (value === null) return known(null);
      return isRemember({ key, value }) ? known(value) : unknown("invalid");
    } catch {
      return unknown("failed");
    }
  };
  return Object.freeze(
    Object.fromEntries((Object.keys(MEMORY) as MemoryKey[]).map((k) => [k, one(k)])),
  ) as unknown as Memory;
}
export function writeMemory(port: MemoryPort, scope: MemoryScope, r: Remember): void {
  try {
    port.set(at(scope, r.key), r.value);
  } catch {
    /* nur Komfort: Ohne Speicher grüßt die Figur beim nächsten Mal wie beim ersten. */
  }
}
export function inMemoryPort(): MemoryPort {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}
