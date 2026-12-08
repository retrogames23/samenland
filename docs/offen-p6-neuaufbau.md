# Offener technischer Punkt: Migration 0182 und der Neuaufbau einer Datenbank

Stand 04.12.2026 · **behoben mit der Besitzerprüfung** (Option A1, Entscheidung Stephan vom 04.12.2026).

**Verlauf, ehrlich:** PR #96 meldete den Neuaufbau als behoben. Das stimmte nicht. Die Behebung dort setzte „eine neue
Datenbank hat keine Dörfer“ voraus; tatsächlich legt Migration 0000 drei Beispieldörfer an (Moosbach, Lindenau,
Kleeheim; öffentlich, ohne Besitzer). Ab dem 03.12.2026 scheiterte der Neuaufbau deshalb wieder an 0182 (Lab-Ankauf),
ab dem 04.12.2026 zusätzlich an den Stichtagssperren von 0182 und 0184. PR #104 half nur dem Test-Setup, indem es die
Dörfer für diese beiden Migrationen beiseitelegte – keine Behebung für echte Umgebungen.

**Behebung jetzt:** Die Stichtagssperren von 0182 und 0184 und die Lab-Ankauf-Prüfung von 0182 zählen nur noch Dörfer
mit Besitzer (`user_id IS NOT NULL`). Die Bestandsprüfungen (Rohstoffbuchungen, Gemeindebau- und Stiftungsstufen,
Kaufzeilen, Antworten mit Preis) fragen weiterhin nicht nach dem Besitzer. Migration 0000 ist unverändert, der Umweg im
Test-Setup ist entfernt. Einzelheiten: `docs/p6-aktivierung.md` (Abschnitt Besitzerprüfung), `docs/begegnungspaket.md`.
Nachweis: `src/lib/full-schema.pg.test.ts`.

**Stand nach PR #96 (überholt):** Die Vorprüfung von 0182 lässt in einer Datenbank ohne Dörfer einen Lab-Ankauf am oder nach dem Stichtag
zu und lässt ihn unverändert; mit Dörfern bleibt sie streng. Getestet sind der historische Live-Pfad und der
vollständige Neuaufbau ohne Hilfe (`p6-aktivierung.pg.test.ts`, A1–A4, N1, N2). Die Test-Fixture aus einer früheren
Fassung des Begegnungspakets ist entfernt. Der Rest dieses Dokuments beschreibt den Befund, wie er vor der Behebung war.

## Befund

Migration 0182 (`wirtschaft_oeffentlich`, P6) lässt sich in einer Datenbank, die **nach dem 01.12.2026 von Grund auf
neu aufgebaut** wird, nicht einspielen. Sie bricht ab mit
`P6 0182: ankauf_since(lab) steht unerwartet auf …`.

## Ursache

- Migration 0151 setzt den Beginn des Ankaufs für `lab` auf den nächsten UTC-Tageswechsel **nach ihrem eigenen
  Einspielen**. In der Live-Datenbank geschah das im November 2026; der Wert liegt dort in der Vergangenheit.
- In einer neu aufgebauten Datenbank läuft 0151 „heute“ und setzt den Wert auf „morgen“.
- Migration 0182 prüft vor ihrer Änderung, dass der Lab-Wert vor dem öffentlichen Stichtag 03.12.2026 00:00 UTC liegt.
  Ab dem 02.12.2026 (UTC) ist „morgen“ nicht mehr kleiner als dieser Stichtag – die Prüfung schlägt fehl.

## Wer betroffen ist

| | betroffen? |
|---|---|
| Live-Datenbank | **nein** – der Lab-Wert stammt aus dem November |
| Jede neu aufgebaute Umgebung (neues Projekt, Wiederherstellung durch erneutes Einspielen aller Migrationen, lokale Entwicklungsdatenbank) | **ja** – der Aufbau endet bei 0182 |
| Datenbanktests mit vollständigem Schema | **ja** – seit 02.12.2026 bauen sie auf `main` nicht mehr auf |

## Was im Begegnungspaket (PR #95) dazu steht – und was nicht

Der Testaufbau (`src/lib/full-schema.testkit.ts`, Konstante `AS_LIVE_BEFORE_0182`) setzt in der **Testdatenbank** vor
0182 den Lab-Wert auf ein Datum im November, also auf den historischen Live-Zustand. `p6-aktivierung.pg.test.ts`
verwendet dieselbe Konstante.

- Das ist eine **Test-Fixture**: Sie simuliert den Zustand, den die Live-Datenbank hatte, damit Tests ein Schema
  aufbauen können.
- Das ist **keine Behebung**: Ein echter Neuaufbau scheitert weiterhin an 0182. Die Migrationsdatei ist unverändert.

## Mögliche Behebung (nicht umgesetzt, nur auf ausdrücklichen Auftrag)

1. Die Vorprüfung in 0182 lockern: einen Lab-Wert am oder nach dem Stichtag hinnehmen, wenn die Datenbank keine
   Dörfer enthält (frische Umgebung). Ändert den Hash von 0182; live unkritisch, **solange 0182 dort noch nicht
   eingespielt ist** – danach wäre es eine Änderung an einer eingespielten Migration.
2. Eine spätere Korrekturmigration hilft **nicht**, weil der Aufbau schon bei 0182 abbricht.
3. Alternativ 0151 so ändern, dass eine leere Datenbank ein festes Datum erhält – ebenfalls ein Eingriff in eine
   eingespielte Migration.

Entscheidung und Auftrag liegen bei Stephan.
