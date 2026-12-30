/**
 * Rollenspiel: Vertrag des austauschbaren Speichers. `apply` bekommt den Übergang vom Dienst (service.ts), nie vom Client, und
 * prüft alles, was vom gespeicherten Stand abhängt, zusammen mit dem Schreiben.
 */
import type { FactShape } from "./condition";
import type { Access, StoryPosition, Transition } from "./rules";

/**
 * ok      einmal verbucht
 * already diese action_id ist schon verbucht; nichts geschrieben
 * stale   Schritt oder Revision ist nicht mehr der erwartete
 * wait    die Aktion begänne eine neue Aufgabe, heute (Kartentag) begann schon eine
 * denied  nicht berechtigt, unbekannt oder Voraussetzung fehlt
 * reload  Regelversionen von Client, Dienst und Zeile passen nicht zusammen
 */
export type ResultCode = "ok" | "already" | "stale" | "wait" | "denied" | "reload";

export type StoryRow = {
  readonly story: string;
  readonly version: number;
  readonly step: string;
  readonly facts: Readonly<FactShape>;
  readonly events: readonly { readonly key: string; readonly at: number }[];
  readonly rev: number;
  /** zuletzt verbuchte Kennungen, neueste zuerst */
  readonly applied: readonly string[];
  /** Zeitpunkt, zu dem zuletzt eine Aufgabe begonnen wurde; Grundlage des Kartentags */
  readonly taskStartedAt: number | null;
  readonly done: boolean;
};
export type StoryResult = { readonly code: ResultCode; readonly row: StoryRow | null };

/**
 * `user` kommt aus der geprüften Anmeldung, `access` aus der Regeldefinition des Dienstes. Beides nennt nie der Client.
 */
export type StoreQuery = {
  readonly user: string;
  readonly village: string;
  readonly story: string;
  readonly access: Access;
};
export type StoreCommand = {
  readonly user: string;
  readonly village: string;
  readonly story: string;
  readonly version: number;
  readonly access: Access;
  readonly pace: "none" | "one_task_per_realm_day";
  readonly first: string;
  readonly actionId: string;
  readonly rev: number;
  readonly transition: Transition;
  /** Überführter Stand einer Zeile älterer Fassung; gilt nur, wenn die Zeile noch genau diese Fassung und Revision hat. */
  readonly basis?: StoryPosition & { readonly version: number };
};

/**
 * Lesen und Schreiben unterliegen derselben Berechtigung. Fehlt sie, kommt nie eine Zeile zurück: `load` ergibt null,
 * `apply` ergibt denied mit row: null. Null sagt absichtlich nicht, ob es eine Zeile gibt.
 */
export interface StoryStore {
  load(q: StoreQuery): Promise<StoryRow | null>;
  apply(cmd: StoreCommand): Promise<StoryResult>;
}

/** Uhr der Karte. Kommt immer von außen; der Prototyp liest nirgends die Gerätezeit. */
export interface RealmClock {
  now(): number;
  /** Beginn des laufenden Kartentags für dieses Dorf (Spiel: worldDayStart / realm_day_start). */
  dayStart(village: string): number;
}
