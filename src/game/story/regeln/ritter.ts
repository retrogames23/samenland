/**
 * RP5: Ausschnitt der Rittergeschichte „Die strittige Mark“ (Fassung 2, Teil C): Aufgabe 5 und Aufgabe 23.
 * Die übrigen 22 Aufgaben fehlen absichtlich. Ein Stand vor Aufgabe 5 oder 23 entsteht nur als Testvorgabe.
 *
 * Prüfklassen:
 *   Auftakte (5, 23)     weak    Gespräch; belegt ist nur der offene Schritt.
 *   Radnagel vorlegen    strong  Übergabe: Der Gegenstand steht in der Zeile und wird verbraucht. Belegt nicht, dass der
 *                                Ritter bei Ludeke stand, und nicht, wie er an den Nagel kam (Fund in Aufgabe 4: weak).
 *   Buße oder Zeuge      strong  Entscheidung: Die zulässige Antwort selbst ist der Inhalt.
 *   Hinrich, Tideke, Abt weak    Bewusste Produktentscheidung (Stephan, 27.12.2026) nach Architektur Fassung 3: Das
 *                                Spiel bestätigt den Handlungsschritt, kann die Anwesenheit am Ort aber nicht
 *                                belastbar nachweisen. Daran hängt kein Vorteil. Siehe Doku, Abschnitt 2.
 */
import { defineStory, type FactsOf } from "../rules";

export const RITTER = defineStory(
  "r01_start",
  "r05_start",
  "r05_nagel",
  "r05_urteil",
  "r06_start",
  "r23_start",
  "r23_marken",
  "r24_start",
)({
  story: "ritter",
  version: 1,
  access: "knight",
  pace: "one_task_per_realm_day",
  first: "r01_start",
  outside: ["r01_start", "r06_start", "r24_start"],
  facts: {
    /** aus Aufgabe 4, Aktion „fund“ */
    radnagel: { kind: "item" },
    kraemer: { kind: "choice", values: ["busse", "zeuge"] },
    /** Entsteht schon beim Auftakt von Aufgabe 23, ungezeichnet. Fertig ist er erst mit den drei Fakten darunter. */
    baubrief: { kind: "item" },
    /** technische Schlüssel für die in Fassung 2 verlangten „zwei Marken“ */
    marke_hinrich: { kind: "flag" },
    marke_tideke: { kind: "flag" },
    abt_willigt: { kind: "flag" },
  },
  steps: {
    r05_start: {
      task: "a05",
      actions: {
        r05_auftakt: { startsTask: true, outcomes: { done: { check: "weak", next: "r05_nagel" } } },
      },
    },
    r05_nagel: {
      task: "a05",
      actions: {
        r05_vorlegen: {
          outcomes: {
            done: {
              check: "strong",
              requires: { radnagel: true },
              drop: ["radnagel"],
              next: "r05_urteil",
            },
          },
        },
      },
    },
    r05_urteil: {
      task: "a05",
      actions: {
        r05_urteilen: {
          outcomes: {
            busse: {
              check: "strong",
              absent: ["kraemer"],
              set: { kraemer: "busse" },
              next: "r06_start",
            },
            zeuge: {
              check: "strong",
              absent: ["kraemer"],
              set: { kraemer: "zeuge" },
              next: "r06_start",
            },
          },
        },
      },
    },
    r23_start: {
      task: "a23",
      actions: {
        r23_auftakt: {
          startsTask: true,
          outcomes: {
            done: {
              check: "weak",
              absent: ["baubrief"],
              set: { baubrief: true },
              next: "r23_marken",
            },
          },
        },
      },
    },
    r23_marken: {
      task: "a23",
      actions: {
        r23_hinrich: {
          outcomes: {
            done: {
              check: "weak",
              requires: { baubrief: true },
              absent: ["marke_hinrich"],
              set: { marke_hinrich: true },
              next: "stay",
            },
          },
        },
        r23_tideke: {
          outcomes: {
            done: {
              check: "weak",
              requires: { baubrief: true },
              absent: ["marke_tideke"],
              set: { marke_tideke: true },
              next: "stay",
            },
          },
        },
        r23_abt: {
          outcomes: {
            done: {
              check: "weak",
              requires: { baubrief: true },
              absent: ["abt_willigt"],
              set: { abt_willigt: true },
              next: "stay",
            },
          },
        },
      },
      complete: {
        when: { marke_hinrich: true, marke_tideke: true, abt_willigt: true },
        event: "mark_willigt_ein",
        next: "r24_start",
      },
    },
  },
});
export type RitterFacts = FactsOf<typeof RITTER.facts>;
