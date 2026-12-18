# Gründungsschutz L1 (AP3-14 bis AP3-17)

Stand 17.12.2026: AP3-17 – lokaler Arbeitszweig `ap3-17-lokal` (diese Fassung der Dokumentation: `ap3-18-lokal`) auf Basis `main` `207ceec4`. Er enthält AP3-14 bis AP3-17. Nicht committet, nicht gemergt, nicht veröffentlicht. Die Migration ist nur ein Entwurf (`docs/sql/l1-gruendung/`), nichts ist aktiviert.

**Freigabestand:** AP3-17 macht die Architektur bereit für eine Messung in der echten Umgebung. Für die Migration oder die Aktivierung ist sie damit **nicht** freigegeben (siehe „Offene Punkte“).

## Regel (Stephan, 17.12.2026)

Eine Neugründung ist nur zulässig, wenn danach jedes betroffene Dorf und das neue Dorf bei 20.000 Wachstumsstunden beide Schwellen erreichen:
- mindestens 700 mögliche Wohnungen;
- mindestens 2.500 erwartete Bürger.

Unverändert bleiben:
- Mindestabstand 40 Felder;
- Mittellinie und O2;
- alle bestehenden Dörfer.

Es gibt keine künstlichen Häuser und keine Boni.

## Ablauf

1. Der Spieler bestätigt einen Gründungsplatz. Der Client ruft `certifyMyFounding` auf (`src/lib/founding.functions.ts`).
2. Der Server lädt die Karte (`loadEconomyInput`, mit Umsetzungen) und rechnet `checkFounding` (`src/game/founding-check.ts`):
   - erst `canPlant`: Gelände, Gerichtsplatz, Mindestabstand;
   - dann L1 für jedes Dorf im Planumkreis, das Land abgeben kann (`canCede`), und für das neue Dorf.
   Geprüft wird zum Zeitpunkt `at` = die Uhr des Servers, aber nie vor der jüngsten gelesenen Zeile.
3. Ist alles zulässig, legt der Server das Zertifikat in `founding_certs` ab. Es enthält Spieler, Karte, die vom Server vergebene Id, x/y, den Prüfzeitpunkt (`issued_at` = `at`) und die Unterschrift des L1-Weltzustands. Der Client erhält nur die Id.
4. Der Client legt das Dorf mit dieser Id an. Der Trigger `seeds_founding_cert` übernimmt dann:
   - er sperrt die Karte exklusiv (Advisory-Lock bis Transaktionsende) und wartet dabei auf jede laufende schreibende Transaktion auf einer L1-Eingabe dieser Karte;
   - er verbraucht das Zertifikat;
   - er prüft Spieler, Id, Lage und Alter (höchstens 120 s; ein Prüfzeitpunkt in der Zukunft ergibt `founding stale`);
   - er rechnet die Unterschrift neu. Hat sich seither im Fenster irgendetwas geändert, lehnt er mit `founding stale` ab. Der Client holt dann einmal ein neues Zertifikat;
   - er setzt die Gründungszeit des neuen Dorfs auf den Prüfzeitpunkt. Die gegründete Welt ist damit genau die geprüfte.

## Unterschrift des L1-Weltzustands (AP3-15)

Fenster: alle Dörfer der Karte höchstens 300 Felder je Achse vom Platz (`FOUNDING_SIG_BOX` = 2 × `PLAN_NEAR`).

Unterschrieben wird jede Zeile der Eingaben, die `economyWorldAt` für diese Dörfer liest: Dörfer, Käufe (mit und ohne Lage), Umsetzungen, Gemeindebau-Plätze (mit Stufe und Bauzeit), Straßen (auch von Dörfern außerhalb zu einem im Fenster), Straßenarchiv, Zwillingsbeschlüsse und -werke, Segen, Satzungen, Begegnungen, Nothilfe. TypeScript: `src/lib/founding-sig.ts` `foundingWorldLines`, SQL: `founding_world_sig`. Beide sind gleich (Test mit allen Eingabearten und Mikrosekunden).

Nicht unterschrieben: Anzeigefelder der Dörfer (Name, Bürgermeister, Farbe – Lage, Gründung, Besitzer sind seit 0195 unveränderlich), Geschenke außer Nothilfe, Steuerbelege und alles, was `economyWorldAt` nicht liest, sowie Dörfer außerhalb des Fensters und andere Karten.

Jede schreibende Transaktion auf diesen Tabellen hält bis zu ihrem Ende eine geteilte Sperre ihrer Karte (`founding_world_touch`, etwa 0,1 ms je Zeile). Schreiber warten nicht aufeinander. Eine Gründung wartet auf laufende Schreiber und sieht deren Zeile danach. Schreibt eine Transaktion erst nach einer Gründung in ihrem Fenster, die nach ihrem Beginn stattfand, scheitert sie (AP3-16).

Gründungszeit (Entscheidung Stephan, 17.12.2026): Bei jeder Gründung über die Spieloberfläche gilt ausschließlich der Prüfzeitpunkt des Servers, auch für Admins; eine mitgeschickte Zeit wird überschrieben. Historische Korrekturen sind Wartung (service_role, Migration).

## Betroffene Dörfer

Betroffen ist jedes Dorf, dessen Bauplatztafel das neue Dorf sehen kann – Mittelpunkte höchstens `PLAN_NEAR` = 150 Felder je Achse entfernt. So gilt es auch für `villagePlan`. Zusätzlich muss das Dorf Land abgeben können (`canCede`). `canCede` ist eine reine Abkürzung; ihre Gleichheit mit der vollen Rechnung ist getestet.

Ein Dorf, das schon unter einer Schwelle liegt und durch die Gründung nichts verliert, hindert die Gründung nicht.

## Rechenmethode

Wie AP3-13 (`r2b.mts`). Für alle 60 AP3-13-Szenarien ist die Rechnung nachweislich gleich (`l1vergleich.json`, „gleich: true“).

Einzige Abweichung: Die Bürger werden ungerundet verglichen. AP3-13 hatte vor dem Vergleich gerundet.

## Reihenfolge der Veröffentlichung

Erst der Code, dann die Migration:
- Code vor der Migration: Der Server prüft und gibt nur die Id zurück, solange die Tabelle fehlt.
- Migration vor dem Code: Alte Clients würden mit „founding certificate missing“ abgewiesen.

## Speicher und Laufzeit (AP3-17)

Die Prüfung rechnet für das neue Dorf die Bauplatztafel jedes Nachbarn zur Gründungsstunde (O2), in der dichtesten Lage von Europa I für 34 Nachbarn. Fast der ganze Speicher entsteht in dieser ersten Zeile. Drei Änderungen senken ihn, ohne ein Ergebnis zu ändern:
- `planOwnOld` behält von der eigenen Tafel eines Nachbarn nur die Häuser am Stichtag (`old`), die allein gelesen werden; die Lose-Tabelle fällt sofort weg.
- `cutoverGone` und die Wanderer-Zuordnung halten den Weltinhalt (`seedsKey`, rund 116.000 Zeichen) einmal als Schlüssel einer äußeren Tabelle statt als Kopie in jedem Schlüssel.
- Der Server gibt nach der Prüfung alle Plan- und Struktur-Caches frei (`releasePlanCaches`, in `founding.server.ts` im `finally`).

Gleichheit: Alle 60 AP3-13-Szenarien stimmen. AP3-16 und AP3-17 ergeben an 25 echten Gründungsplätzen (161 Zeilen, 3 Ablehnungen) dieselben Urteile und Werte.

**Messfehler in AP3-16:** Der dort gemeldete Bedarf von 64–80 MB V8-Heap für die dichteste Lage war ein **Messfehler**. Das damalige Messskript rechnete im selben Prozess zusätzlich jede Tafel einzeln, warme Wiederholungen und eine zweite Welt. Er gilt nicht. Richtig sind die Werte unten, gemessen nur am Serverpfad (`economyWorldAt` → `checkFounding`).

### Messung mit Node 22 (lokal)

Europa I (Export 10.12.2026, 91 Dörfer), Stand T0 + 30 Tage, Plan als Testwert aktiv, ein Prozess je Lauf, kalt. Vorher = AP3-16, nachher = AP3-17.

| Lage | Messgröße | vorher | nachher |
|---|---|---|---|
| dichteste (328,584), zulässig | kleinster ausreichender alter V8-Heap | 37 MB | 30 MB |
| | lebender Heap direkt nach der Prüfung | 36,0 MB | 27,7 MB |
| | nach der Anfrage verbleibender Heap | 24,5 MB | 7,8 MB |
| abgelehnt bei Hirschberg (184,589) | kleinster alter V8-Heap | 37 MB | 30 MB |
| 15-Dörfer-Lage (316,272) | kleinster alter V8-Heap | 28 MB | 26 MB |

- Laufzeit der dichtesten Lage, abwechselnd gemessen: 12,4 s vorher, 11,6 s nachher. Das ist eine langsamere Messreihe als in AP3-15/16 (dort 7,9–9 s). Die Laufzeit steigt nicht.
- Ein Stresstest mit 64 MB altem V8-Heap besteht für beide Stände. Er begrenzt nur einen Teil des Speichers eines Node-Prozesses und ist **kein** Modell des Cloudflare-Isolats.

### Messung im workerd (lokal)

workerd 1.20261216.1 (V8 16.0). Gebündelt sind nur die Spielmodule `founding-check`, `world`, `economy-world`, `households` und `time`, dazu die Welt. Der Heap des Isolats ist über die Inspector-Schnittstelle gelesen (`Runtime.getHeapUsage`, direkt nach der Prüfung). Die Ergebnisse stimmen Zeile für Zeile mit Node überein.

| Lage | Laufzeit vorher / nachher | belegt vorher → nachher | zugeteilt vorher → nachher |
|---|---|---|---|
| dichteste (328,584) | 9,7 / 10,0 s | 36,7 → 22,4 MB | 91,6 → 53,3 MB |
| abgelehnt (184,589) | 7,9 / 7,3 s | 35,3 → 28,3 MB | 58,7 → 52,7 MB |
| 15 Dörfer (316,272) | 5,8 / 5,7 s | 18,3 → 17,5 MB | 52,4 → 51,1 MB |

Grenzen dieser Messung:
- Lokal erzwingt workerd **keine Speichergrenze**: `--max-old-space-size=16` wurde ignoriert, die Prüfung lief trotzdem durch. Ein Abbruch an einer Grenze ist also nicht getestet.
- Gemessen sind **nur Spielmodule und Welt**, nicht die vollständige Anwendung (React-Serverrendering, Supabase-Client, übrige Server-Funktionen). Die Welt liegt im Bündel, statt aus der Datenbank zu kommen.
- Es ist **keine Cloudflare-Hardware** und kein Cloudflare-Isolat, und es gibt **keine gleichzeitigen Anfragen** im selben Isolat.
- Eine Speicherbereinigung lässt sich über den Inspector nicht auslösen. „Belegt“ enthält noch Abfall, „zugeteilt“ ist ein Näherungswert für die Spitze, kein gemessener Höchstwert.

**Nicht bekannt:** Der reale Speicherbedarf der vollständigen Anwendung im Server-Isolat ist nicht gemessen. Ebenso nicht verifiziert sind die Speichergrenze des Isolats (Cloudflare nennt 128 MB) und der danach verbleibende Spielraum. Das CPU-Limit des Lovable-Projekts ist nicht bekannt; Cloudflare nennt ab Werk 30 s je Anfrage.

## Grenzen

- Gründungen ohne Anfragerolle (Migrationen, SQL-Editor, Testdaten) und mit `service_role` werden nicht geprüft. Ein Admin über die Spieloberfläche wird geprüft wie ein Spieler; seine selbst gesetzte Gründungszeit weicht dem Prüfzeitpunkt.
- Die Laufzeit liegt lokal je nach Lage und Maschine bei 0,3–12 s je Gründung, fast ganz in `villagePlan` (Abschnitt „Speicher und Laufzeit“).
- **`40001` (seit AP3-16):** Beginnt eine Transaktion vor einer Gründung im Fenster ihres Dorfs und schreibt sie erst danach eine L1-Eingabe, bricht die Datenbank sie mit `founding since transaction start` (SQLSTATE 40001) ab. Ihre Zeile trüge sonst eine Zeit vor der Gründung, die deren Prüfung nicht gesehen hat. Abgebrochen wird die ganze Transaktion, es wird nichts gebucht.
  - **Derzeit gibt es keine automatische Wiederholung:** Kein Aufrufer wiederholt bei 40001 von selbst.
  - Für den Spieler kann die betroffene Aktion (etwa ein Kauf) deshalb mit einer Fehlermeldung enden; eine erneute Aktion gelingt dann.
  - Der Fall ist selten: Eine Gründung im Umkreis von 300 Feldern muss genau in eine laufende Transaktion fallen.
- **Wanderer:** Die AP3-Regel (ein Wanderer leert genau eine Wohnung, dieselbe Familie für die ganze Reise) gilt erst ab der AP3-Aktivierung. Der live laufende Legacy-Zweig leert bis dahin weiterhin ein ganzes Haus.

## Übergang: L1 ohne Datenbank-Trigger (Entscheidung Stephan, 18.12.2026)

L1 wird mit dem AP3-Stichtag zunächst nur als Serverprüfung aktiv; die Migration (Zertifikatstabelle, Trigger) folgt später
mit eigener Freigabe. Bekannte Grenzen – Umgehung durch einen manipulierten Client, parallele Gründungen, nicht gemessene
Laufzeit im Server-Isolat, Gründungszeit weiter aus der Datenbank – stehen in `docs/release-ft1-ap3.md`. Die Punkte unten
gelten für die Migration, nicht mehr für die Aktivierung der Serverprüfung.

## Offene Punkte vor der Migration

- Messung in der echten Umgebung: Speicher und Laufzeit des vollständigen Server-Isolats in der dichtesten Lage, kalt und warm, mit der tatsächlichen Grenze und dem verbleibenden Spielraum. Erst danach ist die Speichersicherheit nachgewiesen.
- Leseprüfung der Gründungswege (sieben SELECT, `LESEPRUEFUNG_gruendungswege.sql`): vorbereitet, ungesendet, nur mit gesonderter Freigabe.
- Übernahme in `main` (PR, CI mit PostgreSQL 16 und 17 und `realm-isolation.pg.test.ts`), danach die Migration über Lovable und die Aktivierung (Stichtag, Dorfbuch-Text), jeweils mit gesonderter Freigabe. T8 bleibt unverändert.
