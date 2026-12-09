# Entscheidungsvorlage Wirtschaftsumbau – offene Punkte (30.11.2026)

> **Überholt seit 09.12.2026.** Gültig ist `entscheidungsvorlage_2026-12-09.md`. Die Zahlen unten stammen vom Stand vor der öffentlichen
> Wirtschaft (PR #94) und enthalten den Simulationsfehler aus PR #15; sie bleiben nur zur Nachvollziehbarkeit stehen.

Grundlage: `main` `8400d31` (mit D15), Validierung V1–V4 (`v1-v4-bericht_2026-11-28.md` samt Nachtrag), 31 mit D15
wiederholte Kernläufe (`v1-v4-d15-laeufe_2026-11-30.csv`), `docs/geldschwemme-d15.md`. Nur Offline-Simulation;
nichts davon ist im Spiel gesichtet.

## 1. V3 (iv): Küstendorf ohne Landnachbarn

- **Befund:** Erreicht die Hansestadt an Tag 870 (vor D15: 960). Der faire Vergleich im Binnenland mit zwei Straßen
  braucht 540–570 Tage. Ursache ist nicht Land, Versorgung oder Wegezahl, sondern das Wachstumstempo: Ohne Nachbarn
  gibt es keinen Handel; Seewege zählen für den Rang, beschleunigen aber nicht.
- **Auswirkung im Spiel:** Wer an der Küste gründet und keinen Nachbarn in Straßenreichweite hat, braucht rund 2,4
  statt 1,5 Jahre bis zur Hansestadt. Bis zur Handelsstadt ist der Abstand kleiner (Tag 530 statt rund 300). Sobald
  ein Nachbar eine Straße ermöglicht, entfällt der Nachteil (V3 (v): Tag 510).
- **Empfehlung:** So belassen. Es ist eine Verzögerung, keine Blockade, sie passt zu D13 (Isolation ist regelgerecht)
  und sie endet mit dem ersten Nachbarn. Die Alternative – Seewege tragen wie eine Straße zum Handel bei – wäre eine
  neue Mechanik mit eigener Simulation.
- **Entscheidung:** „V3 (iv) akzeptiert“ oder „Seewege sollen Handel beitragen“ (dann eigenes Paket).

## 2. V4: Grenzwert

- **Befund:** Alle 24 Kernkombinationen (6 Standorte × 4 Satzungen, Nachbarn in 40 Feldern) erreichen die Hansestadt:
  Tag 430–530 mit D15, Tag 480–590 davor. Verhältnis langsamste zu schnellster Kombination in beiden Ständen 1,23.
  Die Satzung macht bis zu 90 Tage aus (Kultur am langsamsten), der Standort höchstens 30. Messraster 10 Tage; im
  ungünstigsten Fall entspricht das einem Verhältnis von 1,29.
- **Auswirkung im Spiel:** Kein Standort und keine Satzung ist abgehängt; die Wahl der Satzung kostet höchstens rund
  drei Monate bis zur Hansestadt.
- **Empfehlung:** Grenzwert **1,35**, zusätzlich „alle Kernkombinationen erreichen die Hansestadt“. Das deckt den
  Messwert mit Rasterfehler und lässt wenig Spielraum für künftige Verschlechterung. Stressfälle (`tight`, `trap`)
  bleiben ohne Wertung; `grain-trap` mit nur einem Handelsweg gilt nach D13 als regelgerecht.
- **Entscheidung:** Grenzwert bestätigen (1,35) oder anderen Wert nennen. Damit ist V4 bestanden.

## 3. Küstenform

- **Befund:** Die neue Küstenform gilt seit 30.11.2026, 00:00 UTC für Neugründungen; die Form eines Dorfs ist danach
  unveränderlich. Am Standort `gateway` hat das Dorf ab Radius 16 nur 84–93 % des Baulands eines Binnendorfs (alte
  Form: 98–106 %). Bei `workshop` trifft die neue Form besser als die alte (99–102 %).
- **Auswirkung im Spiel:** Bei zulässigem Nachbarabstand keine Verzögerung: `gateway` erreicht die Hansestadt an Tag
  430–500 und ist damit der schnellste Standort; Grenze ist die Nahrungskapazität, Wohnplätze sind doppelt vorhanden.
  Das Dorf wirkt dauerhaft etwas kleiner. Spürbar würde es nur bei sehr dichter Nachbarschaft, die das Spiel nicht
  zulässt (unter 40 Felder).
- **Empfehlung:** Unverändert in Kraft lassen. Eine Korrektur träfe nur künftige Gründungen, schüfe eine dritte
  Formgeneration und hätte keinen messbaren Nutzen für den Aufstieg.
- **Entscheidung:** „Küstenform bleibt“ oder „Dehnung für Gründungen ab neuem Stichtag nachstimmen“ (eigenes Paket).

## 4. Gegenwert der Stiftungen

- **Befund:** Eine Stiftungsstufe kostet 4 Tagessteuern und gibt 14 Tage Stiftungszeit (Spital: Krankheitsrisiko
  ×0,85; Waage: Kontorpreise ×0,85). Im Referenzlauf stehen 813.860 Mark Stiftungszahlungen rund 650 Mark
  Mehreinnahme gegenüber: Krankheit kostet im Mittel 0,5 % der Steuer, Kontor und Ankauf unter 1 % der Einnahmen.
  Zugleich sind Stiftungen die einzige wiederkehrende Senke: Sie tragen 82–90 % aller Ausgaben und senken den
  Geldverfall bis zur Hansestadt auf 5–6 % (aktive Profile, Labor). Das Modell zeigt die Obergrenze („stiftet immer“).
- **Auswirkung im Spiel:** Rechnerisch lohnt sich eine Stiftung nie. Ob Spieler trotzdem stiften, entscheidet, ob die
  Senke wirkt. Stiften sie nicht, bleibt die Geldschwemme nach den Monumenten bestehen.
- **Empfehlung:** Stiftungen ausdrücklich als Ehrensache führen, nicht als Investition: Text ohne Renditeversprechen,
  dafür sichtbare Anerkennung (z. B. Stifterzeile am Bau und in der Chronik). Keine stärkere Rechenwirkung – jede
  Rendite hebt die Senke wieder auf. Ob das genügt, zeigt erst das Verhalten im Lab; das gehört in die Abnahme vor P6.
- **Entscheidung:** (A) „Ehrensache mit sichtbarer Anerkennung“ – kleines Text-/Anzeige-Paket vor P6, oder
  (B) „spürbare Wirkung“ – neue Regel mit eigener Simulation, oder (C) unverändert in P6 gehen.

## 5. Abhängigkeiten für P6 (Gemeindebauten und Stiftungen öffentlich)

| Nr. | Voraussetzung | Stand | Wer |
|---|---|---|---|
| 1 | Sechs Tagesbilder (Krankensaal, Kapelle, Wirtschaftshof, Waagehaus, Tretradkran, einheitliche Steingrube) | fehlen; Bildauftrag in `docs/assets-inventar.md` | Lovable/Stephan |
| 2 | Nachtmasken, Registrierung der Bilder, Kartenobjekte | folgt aus 1 | Claude |
| 3 | G0-Platzierung: Spieler wählt die Kachel, ein Standort je Kette | **nicht freigegeben**; braucht Entscheidung, Migration, Prüfpaket | Stephan, dann Claude/Lovable |
| 4 | Gemeindebauten: Regeln gebaut, nur im Lab aktiv | öffentliche Schalter-Migration fehlt | Claude/Lovable |
| 5 | Stiftungen: gebaut und im Lab aktiv; Sichtprüfung der Stiftungskarte | offen; Gegenwert (Punkt 4) offen; Befund `sandbox_exec` für die Sicherheitsprüfung offen | Stephan/Lovable |
| 6 | D8: Ist P4 Voraussetzung für P6? | bis zur Entscheidung gilt: ja | Stephan |
| 7 | Anleitung und Hinweis für Gemeinwesen, Material, Stiftungen | Texte vorhanden, erscheinen mit dem Schalter | – |
| 8 | Öffentliche Aktivierung: Stichtag, Migration, Vorher-/Nachher-Prüfung, Publish | nach 1–6 | Claude/Lovable |

Reihenfolge: 1 → 2; parallel Entscheidung 3 → Umsetzung; Entscheidungen 5 und 6; dann 8.

## 6. D10b: Windmühlenreihe, Hammerwerk, Ausbaustufen

- **Befund:** Weiterhin offen. Im Code gibt es keine Rechenwirkung; beide Bauten (je 700 Mark) haben Arbeiter und
  zählen für eine Aufgabe. Die Beschreibungen sagen genau das und versprechen nichts Weiteres. Die Zweitbewertung
  empfahl, keine Wirkung einzuführen. In der Simulation verschob ein Bürgerwerk je Bau kein Ergebnis um mehr als
  einen Prozentpunkt.
- **Auswirkung im Spiel:** Keine Fehlinformation, kein Nachteil im Aufstieg; die Bauten sind Schmuck und
  Aufgabenschritt.
- **Empfehlung:** D10b schließen mit „keine Rechenwirkung“. Die Ausbaustufen bleiben wie im Masterplan gestrichen.
- **Entscheidung:** „D10b geschlossen: keine Wirkung“ oder „je ein Bürgerwerk“ (kleiner PR, keine Migration).
