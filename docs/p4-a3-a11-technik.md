# P4 Stiftungen – technische Vorprüfung A3–A11 (28.11.2026)

Stand: `main` nach PR #79 (cc01895). Zweck: alles Technische vor der Browser-Abnahme erledigen. Die Abnahmestände selbst
stehen in `docs/p4-abnahmeprotokoll.md` und sind durch dieses Dokument **nicht** geändert: A3–A11 bleiben OFFEN, bis in
Testau ein Gemeindebau regulär fertig ist. Kein Datenbankzugriff, keine Zeitmanipulation, kein Eingriff in Testau; alle
Prüfungen liefen lokal (PostgreSQL 16, vollständiges Schema, Wegwerf-Datenbanken).

## Gefunden und behoben

| Nr. | Befund | Betrifft | Behebung |
|---|---|---|---|
| F1 | Rückfrage beim Stiften **ganz aus dem Lager** zeigte vor dem Klick den Erfolgstext „Gestiftet! Der Bau ist jetzt … Tage gestiftet.“ | A8, A9 | Eigener Fragetext `confirmStore` in allen acht Sprachen; Karten- und Sprachtest. |
| F2 | Nach einer **abgelehnten** Aktion wurde die Karte nicht neu gelesen. Bei „Der Kontorpreis hat sich geändert – bitte neu bestätigen.“ blieb der alte Betrag stehen; jede neue Bestätigung wurde wieder abgelehnt, bis die Seite aus anderem Grund neu lud. Auslöser: ein noch nicht gebuchter Tag (Seite über Mitternacht UTC offen) mit Materialzug einer Gemeindebaustelle. In der Datenbank nachgestellt. | A8, A9, A11 | Nach jeder Aktion – auch nach einer Ablehnung – erst Ressourcen (bucht den offenen Tag), dann Stiftungsübersicht neu lesen (`stiftAttempt`). Nur Client, keine Migration. |
| F3 | Test `stiftung-lab.pg.test.ts` L1 schlug auf `main` fehl, seit Lovable die Begleitmigration 0171 angefügt hat (der Test verlangte 0169/0170 als letzte Journal-Einträge). | Testbestand | Test prüft jetzt: 0170 folgt direkt auf 0169, keine spätere Migration berührt `stift_since`. |

Kein Fehler in den Datenbankfunktionen gefunden. Regeln, Werte und Migrationen sind unverändert.

## Testklärung vor dem Merge (28.11.2026, 16:15–16:24 UTC)

- Die sechs Fehlschläge des Gesamtlaufs – `civic.pg.test.ts` (5) und `resources.pg.test.ts` (1) – wurden auf
  unverändertem `main` (cc01895) dreimal und auf dem PR-Stand dreimal ausgeführt: jedes Mal dieselben sechs Tests mit
  derselben Fehlermeldung. Der PR ändert weder diese Tests noch Code, den sie ausführen. Keiner ist PR-bedingt.
- F1 abgesichert: Kartentest (schlägt mit dem alten Text fehl) und Sprachtest für alle acht Sprachen.
- F2 abgesichert: `stiftAttempt` (Erfolg, Ablehnung, Fehler), die Verdrahtung in `Game.tsx` (Quelltextprüfung, schlägt
  mit der alten Verdrahtung fehl) und der Datenbanktest zum offenen Tag. Nicht automatisiert prüfbar bleibt das Bild im
  Browser.
- F3 abgesichert: L1 schlägt auf `main` fehl und besteht auf dem PR-Stand.

## Je Abnahmepunkt

| Nr. | Implementierung | Vorhandene Tests | Neu ergänzt | Live noch nötig |
|---|---|---|---|---|
| A3 Öffnen-Knopf, Preis | stimmt: Preis = 4 × letzte gebuchte Tagessteuer; ohne Steuertag Sperre „tax“ | K8, Karte „Öffnen mit Preis“, „noch keine Tagessteuer“ | DB: Übersicht nennt genau den Preis, den Öffnen festlegt; Randfall neuer Steuertag | Sichtprüfung Knopf, Preis, Hinweis |
| A4 Stufe öffnen | stimmt: kostenlos, keine Geldzeile, genau eine offene Stufe | K6 | DB: Kasse und Zeilenzahl unverändert, zweites Öffnen abgelehnt, anderer Bau unberührt | Sichtprüfung Anzeige „0 von X“ |
| A5 Teilbetrag | stimmt | K3 | DB: Kasse sinkt genau um den Betrag, Übersicht zählt Betrag und Einzahlungsnummer | Sichtprüfung, Neuladen |
| A6 Fehlerfälle | stimmt: Knopf gesperrt bei 0, über Rest, über Kasse; Datenbank lehnt ohne Buchung ab | K3, Karte „Grenzen“ | DB: sechs Ablehnungen lassen Kasse und Übersicht unverändert | Sichtprüfung; die Karte nennt bei gesperrtem Knopf keinen Grund (kein Fehler, siehe Randfälle) |
| A7 Rest, Materialaufteilung | stimmt | K4, Karte „Stiften“ | DB: Plan für sieben Lagerstände = Lager über 40/30, Rest Kontor | Sichtprüfung Texte |
| A8 Lager-/Kontorbedingungen | stimmt nach F1, F2 | K4, Karte „Material fehlt“ | DB: fehlende Menge in der Übersicht, Ablehnung ohne Buchung; offener Tag; Karte: Kasse zu klein | Sichtprüfung Meldungen und Rückfrage |
| A9 Stiften | stimmt nach F1 | S1–S4, K4 | DB: Abschluss bucht genau den Plan; ein Mark weniger wird abgelehnt; Lager nie unter 40/30; danach 14 Tage und „Nächste Stufe ab“ 7 Tage nach dem Öffnen | Sichtprüfung, Kasse/Lager vorher-nachher |
| A10 Wirkung | stimmt: Kontor ×0,85, Krankheitsrisiko ×0,85, je einmal | K5, S5, Lab-Test (173 statt 204) | – | Kontorpreis vorher/nachher. Das Krankheitsrisiko zeigt das Spiel **nicht als Zahl** – im Browser nicht prüfbar, nur durch Tests belegt |
| A11 Vorrang, Reservierung | stimmt | K1 (drei Tests), K4, K8, Karte „Vorrang“ | (F2 betrifft die Anzeige nach einer Ablehnung) | Sichtprüfung der Sperrtexte mit echter Baustelle |

## Randfälle ohne Änderung (zur Kenntnis)

1. **Preis beim Öffnen:** Wird zwischen Anzeige und Klick ein neuer Steuertag gebucht, gilt der neue Preis; die Karte
   zeigt ihn sofort nach dem Öffnen. Öffnen kostet nichts, eine geöffnete Stufe lässt sich aber nicht zurücknehmen.
   Per Test festgehalten. Eine Absicherung (erwarteter Preis als Parameter) wäre eine Datenbankänderung.
2. **Gesperrter Einzahlen-Knopf:** Die Karte sperrt den Knopf bei unpassendem Betrag ohne Text. Die Grenzen stehen im
   Eingabefeld (Maximum) und im Hinweis.
3. **Seltene Ablehnungen** („stage not open“, „not funded“, „client outdated“) zeigen den allgemeinen Text „Das hat
   nicht geklappt.“ Sie entstehen nur mit zwei Geräten gleichzeitig oder veraltetem Client; nach F2 liest die Karte
   danach neu.
4. `plan.full` ist bei einem nie gestifteten Bau `null`, nicht `false`. Die Karte behandelt beides gleich; Typ berichtigt.

## Verbleibende Blocker für A3–A11

1. Reguläre Fertigstellung von Spital 1 oder Ratswaage 1 in Testau (unverändert).
2. **Publish** des Stands mit F1 und F2 vor der Browser-Abnahme von A8/A9 – sonst prüft Lovable den alten Fragetext.
3. Echtzeit-Nachprüfungen nach dem ersten Stiften (T+1, T+7, T+14 Tage).
