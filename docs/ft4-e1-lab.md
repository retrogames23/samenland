# FT4 E1 – Testkarte `lab`: Kopplung, Regelfassung 2, Stichtag

Stand 26.12.2026. Auftrag Stephan, 26.12.2026. **Gemergt (PR #247), veröffentlicht, Migration 0223 eingespielt, Zeitplan eingerichtet. Der Stichtag 05.01.2027, 00:00 UTC steht noch bevor; bis dahin ändert sich in `lab` nichts.** Abschnitt 4 beschreibt die Schritte, wie sie geplant waren: 1 bis 4 sind am 26.12.2026 erledigt, offen sind 5 und 6.

**Nachtrag 30.12.2026:** E9 ist seit 29.12.2026 abgenommen. Seit `f6a7f72c` (27.12.2026) stehen auch die öffentlichen Karten in `kopplung.ts`, ohne Stichtag und deshalb ohne Wirkung. Die Abschnitte unten beschreiben den Stand vom 26.12.

## 1. Inhalt

| Teil | Änderung |
| --- | --- |
| `versorgung/kopplung.ts` | Liste gekoppelter Karten: `lab`. Keine öffentliche Karte |
| `versorgung/versorgungszeilen.ts` | `REGEL` 1 → 2. Fassung 1 wurde nie gebucht |
| Migration `0223_ft4_e1_lab_stichtag.sql` | `versorgung_since('lab')` liefert den Stichtag, jede andere Karte weiter NULL. SHA-256 `585557db4c4d650a8992e93042bab88097910059df7d056ad0af3bade5d24604`, `when` 1798272337292 |
| `docs/sql/0223/` | lesende Zustandsprüfung und Vorlage der Rücknahme |

Keine Spielregel, kein Wert und keine öffentliche Karte ist geändert. Ohne Stichtag und bis zum Stichtag rechnet auch `lab` wie bisher.

## 2. Stichtag und Termine

**Verbindlich (Entscheidung Stephan, 26.12.2026): Dienstag, 05.01.2027, 00:00 UTC (01:00 Uhr deutscher Zeit).** Das liegt im zulässigen Fenster (1. Dezember bis Ende Februar).

| Zeitpunkt (UTC) | Was |
| --- | --- |
| vor der Migration | Merge dieses PR, dann Veröffentlichung des Stands von main **einschließlich dieses Merges**. Ein früherer Stand enthält `lab` nicht in der Kartenliste |
| 03.01.2027, 00:00 | spätester Lauf von 0223. Danach bricht die Migration ohne Änderung ab, und es braucht ein neues Datum |
| 03.01.2027, 23:00 | `lab` stellt den Marktverkauf auf den Ortstag um (FT2-3), 25 Stunden vor dem Stichtag. Beides berührt sich nicht im Code, liegt aber bei der Nachprüfung dicht beieinander |
| 05.01.2027, 00:00 | Stichtag. Bis dahin ist die Rücknahme möglich |

## 3. Abgleich mit den Vorgaben

| Vorgabe | Ergebnis |
| --- | --- |
| Masterplan v7.2 (`docs/archiv/`, seit 09.12.2026 nur noch Archiv) | Kennt FT4 und die Versorgungskopplung nicht. Sein Vorgehen „erst `lab`, dann öffentlich, je mit eigener Freigabe“ ist eingehalten; die öffentlichen Stichtage (D7) bleiben unberührt |
| Aktueller Masterplan (`MASTERPLAN_WIRTSCHAFT.md`), Zeitfenster | eingehalten, per Test gesichert |
| Aktueller Masterplan, „keine Aktivierung von Versorgung, solange E9-P4 fehlt“ | **Ausnahme nur für `lab`** (Entscheidung Stephan, 26.12.2026): Als rein technische Testkarte darf `lab` vor der E9-Abnahme aktiviert werden. Die Sperre gilt unverändert für alle öffentlichen Karten; das ist keine allgemeine Vorabfreigabe der Versorgung. E9 ist weiter nicht abgenommen |
| E1-Kette (#230 bis #238) | Regel und Buchungsweg unverändert. `REGEL` 2 war für die erste Aktivierung vorgesehen (`ft4-e1-hintergrundlauf.md`, Abschnitt 7) |
| Tägliche Fortschreibung ohne Login (25.12.2026) | braucht den Zeitplan. Ohne ihn kommen `lab`-Dörfer ab dem Stichtag nur bei einem Besuch voran |

## 4. Schritte nach der Freigabe, jeder einzeln durch Stephan

Stichtag (Abschnitt 2) und Ausnahme von der E9-Sperre (Abschnitt 3) sind entschieden. Sie ersetzen keine der folgenden Freigaben.

| Nr. | Schritt | Freigabe | Voraussetzung |
| --- | --- | --- | --- |
| 1 | Merge dieses PR als Merge-Commit | ja | vollständige CI auf dem aktuellen Stand von main. **Ab dem Merge steht 0223 aus** und liefe bei jeder anderen Lovable-Migration mit; Schritte 2 und 3 folgen deshalb unmittelbar |
| 2 | Veröffentlichung | ja | Veröffentlicht wird der ganze Stand von main, auch FT5 und Änderungen außerhalb des Wirtschaftsumbaus. Für die Sprachen genügen die automatischen Sprach- und Konsistenzprüfungen der CI; eine Prüfung durch Muttersprachler ist keine Voraussetzung (Entscheidung Stephan, 26.12.2026) |
| 3 | Migration 0223 mit einer Begleitmigration `SELECT 1;` | ja | **erst nach Schritt 2 und spätestens am 03.01.2027, 00:00 UTC.** Vorher nachweisen, dass der veröffentlichte Stand den Merge aus Schritt 1 enthält. Läuft der Stichtag ab, bevor der Code veröffentlicht ist, kann der veröffentlichte Stand ungekoppelte Tage buchen; solche Dörfer lassen sich nicht nachrüsten |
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

## 6. Zeitplan `supply-sweep`

Freigabe Stephan, 26.12.2026. Eingerichtet über Lovables Zeitplanverwaltung, wie die vier vorhandenen Zeitpläne (`build-mail`, `idle-sweep-daily`, `bug-digest-daily`, `chest-mail`).

| Punkt | Wert |
| --- | --- |
| Name, Kennung | `supply-sweep`, 5, aktiv |
| Aufruf | `POST /api/public/supply-sweep`, Anmeldung mit dem vorhandenen `LOVABLE_CRON_SECRET` |
| Adresse | `https://project--b481721d-d092-4f3a-ab51-11ca3ead05b8.lovable.app/api/public/supply-sweep`. Lovable trägt sie für jeden Zeitplan selbst ein; `samenland.app` lässt sich dort nicht wählen |
| Takt | `*/15 * * * *`, Zeitzone GMT, also UTC |
| Wartezeit | seit 27.12.2026, 08:28 UTC: 15 Sekunden (vorher 5, Vorgabe von `pg_net`). **Lovable kann sie bei späteren Änderungen zurücksetzen:** [Regeln](lovable-datenbankmigrationen.md#8-zeitpläne-einstellungen-die-lovable-nicht-kennt) |
| Erster Lauf | 26.12.2026, 11:00:00 UTC |
| Ergebnis | HTTP 200, `{"dran":0,"doerfer":0,"tage":0,"offen":0,"gesperrt":0,"ms":117,"fehler":0}`; danach 0 Versorgungstage, 0 Zulassungen, `economy_integrity_check()` ohne Fehler |

**Vor der Einrichtung geprüft** (Code auf `9715bc4` und lokaler Durchlauf des echten Endpoints gegen das vollständige Schema):

1. **Vor dem Stichtag keine Buchung.** Der Lauf liest je gekoppelter Karte nur den Schalter und endet dort: genau ein Datenbankzugriff je Aufruf, der Bestand blieb gleich. **Geändert mit dem [Lasttest](ft4-e1-lasttest.md)-PR #256** (veröffentlicht am 27.12.2026): Seitdem holt der Lauf vor dem Stichtag offene Steuertage nach, aber keine Versorgung.
2. **Nur Karten mit erreichtem Stichtag, die zugleich in `kopplung.ts` stehen**, ab dem 05.01.2027 also nur `lab`. Ein Stichtag allein genügt nicht.
3. **Wiederholbar und parallel sicher.** Vier gleichzeitige Aufrufe nach dem Stichtag buchten jeden Tag einmal, weitere änderten nichts. Dorfsperre, Abgleich des letzten Tages und Primärschlüssel je Dorf und Tag.
4. **Geschützt.** Nur POST; ohne, mit falschem oder falsch geformtem Schlüssel 401 vor jedem Datenbankzugriff, Vergleich in konstanter Zeit.

Ab dem Stichtag macht der Lauf für ein fälliges `lab`-Dorf den ganzen Kassenabgleich, auch Hochzeiten, Rohstoffe und offene Steuertage, genau wie ein Besuch des Besitzers.

Technisch ist jeder dieser Zeitpläne ein Eintrag in `pg_cron`. Abschalten: Zeitplan in Lovable löschen oder deaktivieren; offene Tage holt der nächste Lauf oder Besuch nach.

Tests: `src/lib/ft4-e1-lab.pg.test.ts`, `src/game/versorgung/zulassungen.test.ts`, `src/game/versorgung/versorgungszeilen.test.ts`, `src/lib/ft4-e1-fortschreibung.pg.test.ts`.

## 7. Nachweis ab dem 06.01.2027

Zwei lesende Abfragen, `docs/sql/ft4-lab-nachweis/`. Der erste gekoppelte Dorftag ist spätestens 24 Stunden nach dem Stichtag vollendet und zwei Stunden später fällig.

| Datei | Prüft | Bestanden |
| --- | --- | --- |
| `01_dorftage.sql` | 14 Prüfungen: Stichtag nur für `lab`, keine fremde Zeile, kein fehlender Versorgungs- oder Steuertag, Anfangsbestand, Regelfassung 2, dieselben Einwohner in Versorgung und Steuer, nie mehr Haushalte als zugelassen, kein zusätzlicher Zuzug an Mangeltagen, keine Verdrängung, beide Datenbankprüfungen | jede Zeile `ok = true` |
| `02_zeitplan.sql` | Läufe des Zeitplans in 24 Stunden, Antworten, Fehler, längste Laufzeit | 0 Fehlläufe, `schlecht` 0, `mit_fehler` 0 |

**Reicht für:** Die Kopplung läuft in der Produktion, ohne Login, lückenlos, und die Steuer folgt der Zulassung. **Reicht nicht für:** Verhalten vieler Dörfer, spürbare Bremse durch Nahrungsmangel, FT4-Abnahme.
Ob der Nahrungsengpass je greift, zeigt Zeile 21; bei einem einzigen Dorf kann sie lange 0 bleiben. Dafür steht der Messbericht [ft4-e1-abnahme.md](ft4-e1-abnahme.md).

`02_zeitplan.sql` lief am 26.12.2026, 12:16 UTC, einmal lesend: 6 Läufe seit der Einrichtung, 0 Fehler, höchstens 200 ms, 0 Tage gebucht.
