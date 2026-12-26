# FT4 E1 – Testkarte `lab`: Kopplung, Regelfassung 2, Stichtag

Stand 26.12.2026. Auftrag Stephan, 26.12.2026. **Vorbereitet: nicht gemergt, nicht eingespielt, nicht veröffentlicht, nicht aktiviert.**

## 1. Inhalt

| Teil | Änderung |
| --- | --- |
| `versorgung/kopplung.ts` | Liste gekoppelter Karten: `lab`. Keine öffentliche Karte |
| `versorgung/versorgungszeilen.ts` | `REGEL` 1 → 2. Fassung 1 wurde nie gebucht |
| Migration `0223_ft4_e1_lab_stichtag.sql` | `versorgung_since('lab')` liefert den Stichtag, jede andere Karte weiter NULL. SHA-256 `d8f411c40798b14fc6409ff731bf18e5421266f1dec72bc55d6339582200eb3b`, `when` 1798272337292 |
| `docs/sql/0223/` | lesende Zustandsprüfung und Vorlage der Rücknahme |

Keine Spielregel, kein Wert und keine öffentliche Karte ist geändert. Ohne Stichtag und bis zum Stichtag rechnet auch `lab` wie bisher.

## 2. Der Stichtag ist ein Vorschlag

**Montag, 11.01.2027, 00:00 UTC (01:00 Uhr deutscher Zeit).** Nirgends war ein Datum festgelegt; dieses ist nicht bestätigt. Gründe: Es liegt im zulässigen Fenster (1. Dezember bis Ende Februar), eine Woche nach
der Umstellung des Marktverkaufs am 04.01.2027 (FT2-3), damit sich beides getrennt prüfen lässt, und es lässt Zeit für die Schritte unten.

Die Migration bricht ab, wenn beim Einspielen weniger als 48 Stunden bis zum Stichtag bleiben, also ab dem 09.01.2027, 00:00 UTC. Ein anderes Datum wird vor dem Merge in der Migration, in
`docs/sql/0223/` und im Test geändert.

## 3. Abgleich mit den Vorgaben

| Vorgabe | Ergebnis |
| --- | --- |
| Masterplan v7.2 (`docs/archiv/`, seit 09.12.2026 nur noch Archiv) | Kennt FT4 und die Versorgungskopplung nicht. Sein Vorgehen „erst `lab`, dann öffentlich, je mit eigener Freigabe“ ist eingehalten; die öffentlichen Stichtage (D7) bleiben unberührt |
| Aktueller Masterplan (`MASTERPLAN_WIRTSCHAFT.md`), Zeitfenster | eingehalten, per Test gesichert |
| Aktueller Masterplan, „keine Aktivierung von Versorgung, solange E9-P4 fehlt“ | **Ausnahme nur für `lab`** (Entscheidung Stephan, 26.12.2026): Als rein technische Testkarte darf `lab` vor der E9-Abnahme aktiviert werden. Die Sperre gilt unverändert für alle öffentlichen Karten; das ist keine allgemeine Vorabfreigabe der Versorgung. E9 ist weiter nicht abgenommen |
| E1-Kette (#230 bis #238) | Regel und Buchungsweg unverändert. `REGEL` 2 war für die erste Aktivierung vorgesehen (`ft4-e1-hintergrundlauf.md`, Abschnitt 7) |
| Tägliche Fortschreibung ohne Login (25.12.2026) | braucht den Zeitplan. Ohne ihn kommen `lab`-Dörfer ab dem Stichtag nur bei einem Besuch voran |

## 4. Schritte nach der Freigabe, jeder einzeln durch Stephan

Vor dem Merge noch festzulegen: das Datum (Abschnitt 2). Die Ausnahme von der E9-Sperre ist entschieden (Abschnitt 3); sie ersetzt keine der folgenden Freigaben.

| Nr. | Schritt | Freigabe | Voraussetzung |
| --- | --- | --- | --- |
| 1 | Merge dieses PR als Merge-Commit | ja | vollständige CI auf dem aktuellen Stand von main. **Ab dem Merge steht 0223 aus** und liefe bei jeder anderen Lovable-Migration mit; Schritte 2 und 3 folgen deshalb unmittelbar |
| 2 | Veröffentlichung | ja | Veröffentlicht wird der ganze Stand von main, auch FT5. Die sieben Übersetzungen der FT5-Texte müssen vorher von Muttersprachlern geprüft sein |
| 3 | Migration 0223 mit einer Begleitmigration `SELECT 1;` | ja | **erst nach Schritt 2.** Läuft der Stichtag ab, bevor der Code veröffentlicht ist, kann der veröffentlichte Stand ungekoppelte Tage buchen; solche Dörfer lassen sich nicht nachrüsten |
| 4 | Zeitplan `/api/public/supply-sweep`, alle 15 Minuten | ja | Schritt 2; spätestens zum Stichtag. Angaben: `ft4-e1-migration.md`, Abschnitt 6 |
| 5 | Stichtag tritt ein | keine weitere | geschieht von selbst: **Die Freigabe von Schritt 3 ist die Aktivierung.** Rücknahme nur vorher möglich |
| 6 | Nachprüfung und Probelauf | Lesezugriffe: ja | Tage und Steuer lückenlos, Regelfassung 2, `versorgung_pruefung()` ohne Fehler, Laufzeit je Lauf, öffentliche Karten ohne Versorgungszeile |

Danach und nicht Teil dieses Pakets: E9-Abnahme, öffentliche Karten, FT4-Abnahme.

Prüfung um Schritt 3: `docs/sql/0223/zustand.sql` vorher `davor`, nachher `danach`, Spalte `katalog` gleich; `docs/sql/0221/05_zeilen.sql` 0 | 0; `economy_integrity_check()` 26 × 0.
`docs/sql/0221/01_vorher.sql` und `02_nachher.sql` melden nach 0223 beim Punkt „Stichtag je Karte“ eine Abweichung; das ist dann richtig.

## 5. Grenzen

- `lab` enthält vier Dörfer, eines mit Besitzer (gelesen 26.12.2026, 09:23 UTC). Nur dieses wird gekoppelt fortgeschrieben; die drei Beispieldörfer haben keine Kasse. Der Probelauf zeigt damit den Ablauf, nicht
  das Verhalten vieler Dörfer.
- Rechenzeit und Netzweg in der Produktion sind nicht gemessen.
- Gebuchte Tage sind unveränderlich. Nach dem Stichtag gibt es keinen vorgesehenen Weg zurück; `ruecknahme.sql` bricht dann ab. Lokal gemessen, was ein erzwungenes Zurücksetzen auf NULL bewirkt: Die Steuer läuft
  allein weiter, das Dorf bleibt bei der zuletzt zugelassenen Haushaltszahl stehen und wächst nicht mehr. Wird der Stichtag danach wieder gesetzt, lassen sich die Tage nicht mehr buchen, weil ihre Steuer schon
  allein gebucht ist. Betroffen wären nur Dörfer in `lab`.

Tests: `src/lib/ft4-e1-lab.pg.test.ts`, `src/game/versorgung/zulassungen.test.ts`, `src/game/versorgung/versorgungszeilen.test.ts`, `src/lib/ft4-e1-fortschreibung.pg.test.ts`.
