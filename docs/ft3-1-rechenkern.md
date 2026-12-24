# FT3-1a/b – Rechenkern „Dorftag“ und Kalenderintegration

Stand 20.12.2026. Auftrag Stephan „FT3-1a und FT3-1b: Implementierung nach Produktfreigabe“ (20.12.2026) auf Grundlage
des Arbeitspakets „Samenland – FT3-1 Arbeitspaket: Nahrungsmodell, Gebäudewirkungen, Entscheidungen“ mit den
freigegebenen Entscheidungen C1 bis C11. **Nicht verdrahtet**: kein Spielpfad, kein Server, keine Anzeige ruft den Kern
auf (Test „der Kern ist nirgends im Spiel verdrahtet“). Keine Datenbank, keine Migration, kein Schalter.
C12 (Speicherort der Bestände) ist offen; Persistenz ist FT3-3.

**Nachtrag 24.12.2026 – überholt sind hier:** Die Ableitung aller Eingaben aus Welt und Roster ist mit FT3-3 AP1 und AP2 seit dem
21.12.2026 in `main` (`docs/ft3-3-ap2-versorgungstag.md`), die Tagesgrenze V0 und der Anfangsbestand E9 sind beschlossen, der
Speicherort C12 ist beschlossen und mit P1 angelegt (`docs/ft3-3-p1-buchung.md`). Weiter gilt: kein Spielpfad ruft den Kern auf.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `src/game/versorgung/parameter.ts` | Parameterkatalog: jede Zahl mit Status, Quelle, Einheit; seit FT3-2 alle beschlossen (B, mit Nachweis). `parameterSatz`, `pruefSatz` (nur Tests und Prüfläufe), `wert`, `ParameterFehlt`. |
| `src/game/versorgung/dorftag.ts` | `dorftag(eingabe, parameter)`: ein Tag eines Dorfs; `pruefeErhaltung` (R3); `esserZahl`, `saisonfaktor`. |
| `src/game/versorgung/eingabe.ts` | Kalender als Eingaben: `saisonAn` (season.ts), `betroffenheit` / `felderAn` (disasters.ts `floods`), `gebaeudeAn` (Kaufzeilen, `stepsDone`, `lighthouseDone`). |
| `src/game/versorgung/versorgung.test.ts` | Regel-, Erhaltungs-, Kalender- und Quelltexttests (32). |

## Rechenweg eines Tages

1. **Arbeitskräfte (R6, C10):** Bauern bis zum Bedarf (Breiäquivalent, Aufschlag `winterreserveAnteil`), begrenzt durch
   `Feldkacheln × kraefteJeFeld`; dann Fischer, Jäger bis zu den Stellen; dann Müller, Bäcker, Käser nur soweit
   Eingangsware da ist; Rest `uebrige`.
2. **Roherzeugung (R14, C1, C2):** je bestellter Kachel `Kräfte × Ertrag(Art) × Saisonfaktor × (1 − Ausfall ×
   Betroffenheit)`; Ausfall = `hochwasserAusfall`, mit fertiger Erntedankhalle 3 × 0,5. Bauern bestellen zuerst
   unbetroffene Kacheln. Weide mit Molkerei → Milch (Zwischenprodukt), sonst Getreide (wie heute im Code).
   Fisch und Wild je Kraft × Saisonfaktor; der Leuchtturm 1 ersetzt nur den Winteranteil des Fisch-Saisonfaktors.
3. **Verarbeitung (C4):** Mühle Getreide → Mehl, Bäcker Mehl → Brot, Käser Milch → Käse; je Kapazität und Verhältnis.
4. **Verbrauch (C3, C9, R7, R8, C11, W2):** Bedarf = Esser × 1 + Gäste × 1 Mahlzeit, kein Winterzuschlag. Esser:
   Bürger, Gesinde, Waisen ohne Abwesende; der Schulze nie. Bedient: Brot, Fisch, Wild, Käse, Mehl (0,5), Getreide als
   Brei (0,5).
5. **Verderb (C6):** Brot, Fisch, Wild und nicht verarbeitete Milch am Tagesende.
6. **Getreidegrenze (R12, C7, C8):** `getreideGrundgrenzeTage × Esser × Breibedarf` plus feste Garben je Baustein
   (Kornspeicher, Speicher 2, Speicher 3, Bauernmark-Geselle); darüber verdirbt Getreide. Kein Ankauf.
7. **Erhaltung (R3):** je Ware Ende = Anfang + Erzeugung + Verarbeitung hinaus − hinein − Verbrauch − Verderb, ganze
   Hundertstel, nie negativ; sonst Fehler.

## Umgesetzte Regeln

R1–R17 des Arbeitspakets, soweit sie den Kern betreffen, und C1–C11. Jede durch mindestens einen Test belegt:
Erhaltung über 1.000 Tage und Reproduzierbarkeit; keine Erzeugung ohne Fläche, Kraft oder Gebäude; keine
Stundenabhängigkeit; Nährwerte; Versorgung ohne Mühle und Backhaus; Backen statt Abschlag; Esser, Gäste, Abwesenheit,
Schulze; W2; Arbeitsverteilung; Lagerfähigkeit und Verderb; Getreidegrenze nur für Getreide; Hochwasser nur auf
betroffenen Kacheln, Halbierung durch die Erntedankhalle 3, keine Vorratsvernichtung; Leuchtturm nur Winterfischerei;
Saisonfaktor gleich season.ts; Hochwasserkalender gleich der Hausüberflutung (tileHits); keine Zahlenliterale außer 0
und den kommentierten Konstanten.

## Nicht umgesetzt (bewusst)

- Werte aller A-, M- und O-Parameter: seit FT3-2 (Beschluss 21.12.2026) beschlossen, siehe docs/ft3-2-kalibrierung.md.
  Die Regeltests verwenden weiter gekennzeichnete Testwerte (pruefSatz).
- Ableitung von Arbeitskräften, Stellen und Feldkacheln aus Welt und Roster (erledigt: FT3-3 AP1/AP2, `versorgungstag.ts`).
- Abwesenheit aus dem Einwohnerbuch (AP2a, nicht in main); der Kern nimmt `abwesend` als Eingabe.
- Tagesgrenze der Buchung (V0), Persistenz, Anfangsbestand und Gründungsvorrat (FT3-3, E9, L9), Buchungsstelle (V0 und E9: AP2;
  Buchungsgrundlage: P1; Zeilenbau und Einbau in den Kassenabgleich: P2, P3, nicht freigegeben).

## Offene technische Fragen

1. **Mehl- und Käsevorrat – in FT3-2 beschlossen (21.12.2026), nicht mehr offen:** M1 – die Mühle mahlt höchstens
   bis zu einem Mehlvorrat von 1 Tag Backbedarf (`mehlvorratTage`); M2 – Käse höchstens bis 120 Tage Bedarf
   (`kaesevorratTage`), der übrige Weideertrag bleibt Getreide. Siehe docs/ft3-2-kalibrierung.md.
2. **Dorf ohne Esser:** Die Grundgrenze ist dann null; nur der Getreidelagerbonus hält Getreide.
3. **Zahl der Bauern:** Ziel aus Bedarf, `winterreserveAnteil` und `ertragAcker` als Bezug, nicht saisonabhängig. Die
   Größe der Winterreserve (E5) ist am AP2-Zielregelwerk zu prüfen.
4. **Weide ohne Molkerei** liefert Getreide wie heute; ob Acker, Garten und Weide gleich ergiebig sind, ist Punkt 3.
5. **Betroffenheit** ist der Zeitanteil des Fensters unter Flut oder Erholung; überlappen sich die Zeiträume mehrerer
   Fluten auf einer Kachel, zählt ihre zeitliche Vereinigung (keine doppelte Anrechnung). `hochwasserAusfall` ist ein
   Anteil von 0 bis 1; ein anderer Wert ist ein Parameterfehler (`ParameterUngueltig`).
6. **V2-S:** Kosten einer Rechnung je Dorf und Tag im Server, vor FT3-3.
