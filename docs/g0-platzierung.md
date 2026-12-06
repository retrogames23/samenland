# G0 – Gemeindebauten auf der Karte (Spital und Waage)

Vorbereitet am 01.12.2026 auf dem Branch `claude/g0-platzierung` (auf `main` `4602d4d`), Migration 0180 mit
Begleitmigration 0181. Grundlage: Masterplan v7.2, G0-Entscheidung vom 27.11.2026 (Modell A), E6/E7, Freigabe der Umsetzung am 01.12.2026.

## Aktueller Stand (06.12.2026)

Dieser Abschnitt ist der aktuelle Stand. Alles darunter ist der Text aus der Vorbereitung und beschreibt den damaligen
Plan; Abläufe dort sind Historie und werden **nicht erneut ausgeführt**.

| Frage | Stand | Beleg |
|---|---|---|
| Im Repository vorhanden | ja: 0180 und Begleitmigration 0181 | `drizzle/migrations/` |
| Lauf ausgelöst | ja, am 02.12.2026 um 18:34 UTC | Lovable-Commit `703ebc7` „Begleitmigration 0186: freigegebenen Migrationslauf 0180–0186 ausgelöst“ |
| In der Produktion ausgeführt | ja | `civic_place` und `civic_site_progress` stehen im Leseexport der Produktion vom 06.12.2026 |
| Im Produktionsjournal registriert | nicht einzeln belegt | ein Journalauszug mit Hash liegt im Repository nicht vor; vor dem Lauf von 0193 am 06.12.2026 stand laut Lovables Vorprüfung keine andere Migration aus |
| Datei nachträglich verändert | nein, seit dem 01.12.2026 unverändert (SHA-256 `0903a58c…`) | `git log` der Datei |
| Nachkontrolle (`02_nachher.sql`), Prüfschritte im Spiel, Veröffentlichung des Codes | im Repository nicht dokumentiert | hier weder als erledigt noch als offen behauptet |

**Nicht erneut einspielen.** Ablauf von Migrationen über Lovable: `docs/lovable-datenbankmigrationen.md`.

---

## Was das Paket tut

Spital und Waage stehen als echte Kartenobjekte im Dorf. Der Spieler wählt die Kachel selbst, wenn er die erste Stufe
einer Kette öffnet (Spital: Krankensaal, Waage: Waagehaus). Die Kachel ist ein gespeicherter 1×1-Anspruch, je Kette
einer. Spätere Stufen wachsen auf derselben Kachel. Keine automatische Platzierung, kein 2×2, kein bestehendes Gebäude
wird verdrängt.

Unverändert: Preise, Raten, Material, Kontor, Bauzeiten, Ränge, Wirkungen, Stiftungen, alle Aktivierungsschalter
(öffentliche Karten bleiben auf 2100). Die Wirtschaftsbilanz ist nicht berührt.

## Die sechs Ebenen

| Ebene | Stand |
|---|---|
| 1 Regel | Platzwahl bei der ersten Stufe; gleiche Regeln wie jedes gekaufte 1×1-Gebäude (`canPlaceSpecial` + Baumschutz), zusätzlich: nicht auf einem Naturwunder und nicht auf den acht Kacheln darum; je Kette ein Standort. `src/game/civic-site.ts` |
| 2 Server | Platzierungszertifikat: `src/lib/civic-place.server.ts`, Serverfunktion `certifyMyCivicPlace`. Der Server prüft die Kachel mit derselben TypeScript-Funktion wie der Browser, auf dem Weltbild des Servers. |
| 3 Datenbank | Migration 0180: `civic_sites` (öffentlich lesbar), `civic_place_certs` (nur Server), `civic_place_redeem`, Platzprüfung in `civic_open`, `civic_place` für vor G0 begonnene Ketten, Trigger `civic_site_progress`. |
| 4 Weltmodell | `Seed.civic`, `specialSites`, `structureAt`, `civicView` in `src/game/world.ts`; Server-Weltbild `economy-world.ts`, `treasury.server.ts`. |
| 5 Darstellung | Stufen sind Karten-Kinds (`spital1…waage2`), Bilder aus `civicPaintings` (erst beim ersten Zeichnen geladen), Baustelle nach E7 in `render.ts`. |
| 6 Bedienung | Gemeindebau-Reiter: „öffnen“ führt bei fehlendem Standort auf die Karte (Platzvorschau wie bei jedem Gebäude, ohne Preis); Texte in acht Sprachen. `Game.tsx`, `lang/civic.ts`. |

## Platzierungszertifikat

- Ausgestellt vom Server nach bestandener Prüfung; gebunden an Spieler (auth.uid), Karte, Dorf, Kette und x/y.
- 15 Minuten gültig, einmal verwendbar, eine Neuausstellung ersetzt das alte (ein Zertifikat je Dorf und Kette).
- `civic_open` löst es in derselben Transaktion ein, in der die Stufe angelegt wird. Scheitert das Einlösen, wird
  nichts gebucht. Fehler: `place missing`, `place expired`, `place taken`.
- Eine Kachel kann je Karte nur einmal Standort sein (eindeutiger Index). Zwei gleichzeitige Öffnungen auf dieselbe
  Kachel: genau eine gewinnt.
- Spätere Stufen brauchen kein Zertifikat, nur den Standort der Kette.

## Vor G0 begonnene Ketten (heute nur `lab`)

Dörfer, die ihre erste Stufe schon geöffnet haben, haben nach dem Einspielen keinen Standort. Sie sehen im
Gemeindebau-Reiter den Hinweis und die Schaltfläche „Platz wählen“. Bis dahin steht der Bau nicht auf der Karte; die
nächste Stufe lässt sich erst nach der Platzwahl öffnen. Laufende Raten, Material und Bauzeit laufen unverändert
weiter, Wirkungen ebenfalls.

## Baustelle (E7)

- Geöffnet, Material noch nicht vollständig: abgesteckter Bauplatz mit Wimpel, kein Bild.
- Material vollständig: Die Bauzeit läuft. Das fertige Gemälde der Stufe wird von unten nach oben eingeblendet, linear
  mit der Zeit. Kein Gerüst, keine Materialstapel, keine Zwischengrafiken.
- Spätere Stufe: Die stehende Stufe bleibt vollständig sichtbar; das Bild der nächsten Stufe blendet darüber von unten
  ein (die Stufenbilder einer Kette sind deckungsgleich aufgebaut).
- Der Stand ist öffentlich (jeder Besucher sieht ihn): `civic_sites.stage/build_from/build_until`, vom Trigger
  gepflegt. Maßgeblich für jede Wirkung bleibt der Fertigstellungsbeleg in `purchases`.

## Reihenfolge beim Veröffentlichen (historisch, Plan vom 01.12.2026)

> Historie. Schritt 2 ist am 02.12.2026 geschehen (siehe „Aktueller Stand“); ob und wann die Schritte 1, 3 und 4
> ausgeführt wurden, ist im Repository nicht dokumentiert. Nichts davon erneut ausführen.

1. `docs/sql/0180/01_vorher.sql` ausführen (nur lesend); jede Prüfung muss `ok = true` zeigen.
2. Migration 0180 und 0181 einspielen.
3. `docs/sql/0180/02_nachher.sql` ausführen; jede Prüfung muss `ok = true` zeigen.
4. Erst danach den Code veröffentlichen.

Grund: Der neue Code liest `civic_sites`. Fehlt die Tabelle, verhält er sich wie bisher (kein Standort) – aber das
Öffnen einer ersten Stufe würde dann ins Leere laufen. Umgekehrt gilt: Nach der Migration verlangt `civic_open` für
erste Stufen ein Zertifikat, das nur der neue Code holt. Zwischen Schritt 2 und 4 kann auf `lab` also niemand eine
erste Stufe öffnen (Fehlermeldung, keine Buchung). Öffentliche Karten sind nicht betroffen (Gemeinwesen dort aus).

## Prüfschritte für Lovable im Lab (historisch, Plan vom 01.12.2026)

> Ob diese Prüfschritte durchgeführt wurden und mit welchem Ergebnis, ist im Repository nicht dokumentiert.

Nach Schritt 4, mit einem Lab-Dorf ab dem nötigen Rang:

1. **Neue Kette:** Gemeindebau-Reiter → Krankensaal öffnen → die Karte zeigt die Platzvorschau. Rote Kacheln (Haus,
   Straße, Wasser, Naturwunder samt Nachbarkacheln) lehnen ab, freie nehmen an. Bestätigen → Stufe geöffnet, auf der
   Kachel steht ein abgesteckter Bauplatz.
2. **Abbrechen:** Platzwahl abbrechen → keine Stufe geöffnet, nichts gebucht.
3. **Baufortschritt:** Sobald das Material vollständig ist, wächst das Bild von unten; nach Ablauf der Bauzeit steht
   der Krankensaal vollständig. Mit einem zweiten Konto prüfen: Der Besucher sieht denselben Stand.
4. **Spätere Stufe:** Hospitalflügel öffnen → keine Platzwahl, der Flügel blendet über dem stehenden Krankensaal ein.
5. **Waage:** eigener Platz, zweite Kachel; die Spital-Kachel wird als belegt abgelehnt.
6. **Altbestand:** Dorf mit vor G0 geöffneter Stufe → Hinweis und „Platz wählen“; danach steht der Bau mit seinem
   aktuellen Stand auf der Karte.
7. **Belegung:** Auf der Gemeindebau-Kachel lässt sich kein anderes Gebäude platzieren und keins dorthin umsetzen.
8. **Nacht:** Fenster der Gemeindebauten leuchten nachts (Masken aus PR #91).
9. **Unverändert:** Raten, Kontor, Materialeinzug, Stiftungen, Rang, Steuer eines Dorfes ohne Gemeindebau.

SQL-Stichprobe (nur lesend): `SELECT * FROM public.civic_sites ORDER BY created_at DESC LIMIT 20;`

## Tests

- `src/game/g0-platzierung.test.ts` – Platzierungsregel, Kartenobjekt, Baufortschritt, Zeitverhalten, Server-Weltbild.
- `src/lib/g0-platzierung.pg.test.ts` – echte PostgreSQL mit vollständigem Schema: Zertifikat (Frist, Bindung,
  Einmaligkeit, Ersetzen), atomares Einlösen, belegte Kachel auch bei gleichzeitigen Öffnungen, spätere Stufen,
  Altbestand, Trigger, Rechte, Wiederholbarkeit, Prüfpaket, „nur `civic_open` ändert sich“.

## Bekannte Grenzen (bewusst, keine Blocker)

- **Abhängigkeit erledigt:** PR #91 (Waage-Grafiken) und PR #93 (Steingrube) sind in `main` (`4602d4d`); der Branch enthält diesen Stand.
- **Naturwunder-Abstand:** Wunderkachel plus acht Nachbarn; gemeldet wird „belegt“. Der Abstand ist eine Festlegung
  dieser Umsetzung und mit einer Zeile änderbar (`nearWonder`).
- **Gewöhnliche Käufe:** Dass kein anderes Gebäude auf eine Gemeindebau-Kachel gesetzt wird, prüft – wie bei allen
  gekauften Gebäuden – der Client; die Datenbank sichert nur Gemeindebau gegen Gemeindebau. Sollte ein manipulierter
  Client dort dennoch ein Gebäude kaufen, zeigt die Karte das gekaufte Gebäude, der Gemeindebau bleibt gebucht, aber
  unsichtbar. Das entspricht dem bestehenden Vertrauensmodell für Gebäudekäufe.
- **Steuer und Rang:** Die Kachel trägt kein Wohnhaus mehr. Das ist die gewollte Folge eines echten Anspruchs; das
  Server-Weltbild (Steuer, Rangzertifikat) kennt den Standort deshalb ebenfalls.
- **Umsetzen:** Ein Gemeindebau lässt sich nicht umsetzen (nicht Teil von G0).
- **Sichtprüfung:** Darstellung im Spiel (Größe, Verankerung, Einblenden) ist nicht visuell geprüft; das liegt bei
  Lovable und Stephan.
