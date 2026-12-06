# Migration 0191 – Dorfaufgaben laufen nacheinander

Stand: am 06.12.2026 über die Begleitmigration 0192 **in Produktion eingespielt und nachgeprüft**. Nicht erneut
einspielen. Über eine Veröffentlichung der Anwendung sagt das nichts. Ablauf: `docs/lovable-datenbankmigrationen.md`.
Der Text unten beschreibt die Migration so, wie sie vorbereitet wurde.

## Fehler im Bestand

Geben zwei Spieler benachbarter Dörfer im selben Augenblick auf (oder löscht die Inaktivitätsbereinigung bzw. eine
Kontolöschung gleichzeitig ein Nachbardorf), hält jeder Vorgang Zeilen, die die Fremdschlüssel-Folgen des anderen
brauchen – etwa den Besuch beim Nachbarn. PostgreSQL erkennt die Verklemmung (40P01) und nimmt einen der beiden Vorgänge
ganz zurück; die Wiederholung gelingt. Bekannt seit PR #117 und dort bewusst nicht gehärtet.

## Änderung

`abandon_village(uuid)` und `purge_user_data(uuid)` nehmen eine gemeinsame Transaktionssperre, bevor sie die erste Zeile
sperren:

```sql
PERFORM pg_advisory_xact_lock(hashtextextended('samenland.abandon', 0));
```

- `abandon_village`: nach der Eigentumsprüfung (sie liest nur), vor der ersten Löschanweisung.
- `purge_user_data`: als erste Anweisung.

Sonst bleibt alles gleich: je genau zwei eingefügte Zeilen, Eigentümer, Rechte, `SECURITY DEFINER` und `search_path`
unverändert. Keine Spielregel, keine Geldbuchung, keine Datenänderung. Die Sperre nimmt sonst niemand; sie endet mit der
Transaktion. Dorfaufgaben und Kontolöschungen laufen damit spielweit nacheinander.

## Aufrufpfade (geprüft am 06.12.2026, main 4fc4e3f)

| Aufrufer | Funktion | Transaktion |
|---|---|---|
| `src/components/Game.tsx` (Spieler gibt sein Dorf auf) | `abandon_village` | ein RPC-Aufruf = eine eigene Transaktion, nichts davor |
| `src/lib/account.functions.ts` (Kontolöschung) | `purge_user_data` | ein RPC-Aufruf des Servers, nichts davor |
| `src/routes/api/public/idle-sweep.ts` (Inaktivität) | `purge_user_data` | je Konto ein eigener RPC-Aufruf, nacheinander |

Keine Datenbankfunktion und kein Trigger ruft eine der beiden Funktionen auf. In allen drei Pfaden ist die Sperre damit
die erste Sperre der Transaktion.

**Nicht gelöst und so belegt (Test P1):** Hält eine Transaktion schon eine betroffene Zeile, BEVOR sie eine der beiden
Funktionen aufruft, kann die Sperre die Reihenfolge nicht mehr herstellen; der von Hand erzwungene Ablauf verklemmt mit
und ohne 0191. Kein Aufrufer des Spiels tut das. Wer künftig eine der Funktionen innerhalb einer größeren Transaktion
aufruft, muss sie als erste Anweisung aufrufen.

**Nicht Gegenstand:** Die Verklemmung einer Dorfaufgabe mit Buchungen, die zwei Dörfer sperren (Gaben in beide
Richtungen), besteht im Bestand fort (Test G1 zeigt sie ohne und mit 0191). Sie wird durch PR #109 (FOR NO KEY UPDATE)
behandelt, nicht hier.

## Folge der Sperre: Dorfaufgaben warten aufeinander

Die Sperre ist eine einzige für das ganze Spiel. Wartet eine Dorfaufgabe mitten in der Arbeit auf eine andere
Buchung (etwa auf die Hochzeitssperre eines Nachbardorfs im Archiv-Trigger aus 0189), hält sie die gemeinsame
Sperre weiter – jede andere Dorfaufgabe und jede Kontolöschung wartet so lange mit. Vorher liefen Aufgaben
unbeteiligter Dörfer in dieser Zeit durch. Es gibt kein Zeitlimit in der Funktion; es gilt das der Verbindung.
Der Inaktivitäts-Sweep löscht ohnehin nacheinander.

Zwei Tests in `strassenarchiv-0189.pg.test.ts` hielten das alte Verhalten fest und sind angepasst:

- A14 zählte die Sperren einer wartenden Aufgabe; die gemeinsame Sperre wird dort jetzt ausgeblendet (sie ist
  keine Dorfsperre).
- A15 verlangte bei zwei gleichzeitig aufgegebenen Nachbarn genau einen Deadlock. Jetzt: die zweite Aufgabe wartet
  an der gemeinsamen Sperre, ohne schon eine Zeile zu halten; beide gehen durch, jede Straße einmal archiviert.

## Migration

`drizzle/migrations/0191_aufgabe_sperre.sql`: EINE `DO`-Anweisung, kein `EXCEPTION`-Teil, keine Trennmarke.

- Eingespielt gilt sie nur, wenn BEIDE Funktionen den neuen Rumpf haben (md5 `df878dbc…` und `8789098f…`).
- Ausgeführt wird sie nur, wenn BEIDE den alten Rumpf haben (md5 `3aa3da22…` und `a802db8f…`).
- Jeder andere Stand, auch „eine alt, eine neu“: Abbruch, nichts ausgeführt.

Prüfpaket `docs/sql/0191-aufgabe-sperre/`: `01_zustand.sql` (nur lesend: davor / danach / abweichend) und
`02_ruecknahme.sql` (eine Anweisung, wiederholbar, entfernt genau die zwei Zeilen je Funktion).

(Für die Produktion erledigt: dort zeigen seit dem 06.12.2026 beide Zeilen `danach`.) Vor dem Einspielen auf einer
**anderen** gehosteten Datenbank `01_zustand.sql` ausführen: Beide Zeilen müssen `davor` zeigen. Weicht
ein Rumpf dort ab, bricht auch die Migration ab.

## Tests

`src/lib/aufgabe-sperre-0191.pg.test.ts` (PostgreSQL 16.15 und 17.11):

- M1–M4: Form, Wirkung (nur diese zwei Funktionen, nur diese zwei Zeilen), Wiederholung, Teilzustand, Rücknahme.
- P1: erzwungener Ablauf (siehe „Nicht gelöst“).
- P2: 40 Runden, zwei benachbarte Dörfer geben gleichzeitig auf – mit 0191 80 von 80 ohne Fehler.
- P3: Kontolöschung gegen Aufgabe, zwei Kontolöschungen, zwei Aufgaben um ein Dorf – nur fehlerfreie Läufe.
- G1: Gegenproben gegen die anderen Buchungswege, ohne und mit 0191.

Befund am Rand: `purge_user_data` löscht aus `public.build_mail`; diese Tabelle legt das Migrationsjournal nicht an (auf
der gehosteten Datenbank gibt es sie). Der Test P3 legt dafür einen Platzhalter an.

## Verhältnis zu PR #109 (Variante C)

PR #109 führt auf seinem Branch ebenfalls eine Migration mit der Nummer 0191. Wird dieser PR zuerst gemergt, muss PR #109
auf die nächste freie Nummer (0192) mit späterem Journal-Zeitpunkt umnummeriert werden; der Inhalt seiner Migration
bleibt gleich. Die Testdatei `migration-atomar-0188-0189.pg.test.ts` ist hier in der Fassung von PR #109 übernommen
(F2/D1 zählen das Journal bis 0190 und lesen spätere Migrationen nicht).
