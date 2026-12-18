# Release FT1 + AP3 – gemeinsamer Schalterzeitpunkt

Stand 18.12.2026. Release-Kandidat auf Basis von PR #189 (`1bc26af`). **Nichts ist aktiviert:** Der Schalter steht auf dem
Platzhalter. Datum, Merge, Veröffentlichung und Aktivierung gibt Stephan je gesondert frei.

## Was der Kandidat enthält

| Teil | Inhalt | Datenbank |
|---|---|---|
| PR #189 | Gründungsschutz L1 als Serverprüfung, Wanderer-Regel, berichtigte Rangschwellen im Dorfbuch | keine Migration (Entwurf nur unter `docs/sql/l1-gruendung/`, nicht im Journal) |
| FT1 | Backhaus 2 = 1/16, Backhaus 3 zusätzlich 1/8 (zusammen 3/16, P2-B08), fertige Erntedankhalle 2 = 1/4 (P2-B09) Versorgungsbau in der Tragfähigkeit | keine |
| Aktivierung | ein Schalter für beides, Dorfbuch-Abschnitt, Abschnitt im Wirtschaftskapitel, Neuladen alter Tabs | keine |

## Ein Schalter für alles

`src/game/world.ts`: `export const PLAN_DEMAND_SINCE = PLAN_DEMAND_OFF;` – **diese eine Zeile** trägt den gemeinsamen
UTC-Zeitpunkt T. An ihr hängen:

- die bedarfsabhängige Dorfplanung (AP3) auf allen Karten;
- der Gründungsschutz L1 (`founding-check.ts l1Active`);
- die Wanderer-Regel des AP3-Zweigs (`households.ts`);
- FT1 auf allen elf Karten und Lab (`versorgung-ft1.ts ft1Since`);
- der Dorfbuch-Abschnitt „Wohnraum, Zuzug & Wegzug“ (`book-at.ts bookChapters`) und der FT1-Abschnitt im
  Wirtschaftskapitel (`economy-notice.ts economyChapter`), je in acht Sprachen;
- das Neuladen alter Tabs (`client-protocol.ts releaseOutdated`).

Regeln für T:
- ein UTC-Tagesbeginn (00:00 UTC), mindestens 24 Stunden nach der Veröffentlichung;
- für alle Karten derselbe Zeitpunkt;
- nach dem Erreichen nie mehr verschieben. Vorher kann eine neue Veröffentlichung ihn zurück auf den Platzhalter setzen.

## Entscheidungen (Stephan, 18.12.2026)

- **L1 zunächst ohne Datenbank-Trigger.** Der Server prüft jede Gründung über die Spieloberfläche und gibt die Dorf-Id nur
  bei bestandener Prüfung zurück; die Tabelle `founding_certs` fehlt noch, der Insert läuft wie bisher.
- **Serverprüfung der Kaufposition:** eigenes späteres Arbeitspaket, kein Blocker für den Stichtag (ersetzt die Vorgabe aus
  AP3-4).

### Bekannte Grenzen von L1 ohne Trigger

- **Umgehung durch einen manipulierten Client:** Die Datenbank verlangt kein Zertifikat. Wer den Serveraufruf auslässt, kann
  direkt gründen. Dasselbe gilt heute schon für den Mindestabstand von 40 Feldern (nur `canPlant` im Client).
- **Parallele Gründungen:** Zwei fast gleichzeitige Gründungen in derselben Gegend sehen einander nicht; beide können
  einzeln zulässig sein und zusammen eine Schwelle reißen. Das fängt erst der Trigger (Kartensperre, Unterschrift).
- **Laufzeit:** Im echten Server-Isolat nicht gemessen. Lokal 0,3–15 s je Gründung, am längsten in dichter Lage; Cloudflare
  nennt 30 s CPU. Scheitert der Aufruf, lehnt der Client die Gründung ab (Meldung „fail“) – es entsteht kein Dorf, kein
  bestehendes Dorf nimmt Schaden. Folge wäre eine blockierte Gründung in dichter Lage.
- Die Gründungszeit setzt weiter die Datenbank (`now()` beim Insert), nicht der Prüfzeitpunkt.

## Alte offene Tabs

Befund: Ein Tab von vor der Veröffentlichung kennt T nicht und rechnete nach T weiter nach der alten Regel, während der
Server nach der neuen bewertet. Der vorhandene Neulade-Mechanismus (`clientOutdated`) hängt am Hochzeitsschalter (2100)
und greift nicht.

Lösung (kleinste, ohne Datenbank): Der Kassenabgleich sendet `rel: CLIENT_RELEASE`. Ab T beantwortet `settleTreasury` einen
Aufrufer ohne diese Kennung mit der Weiterleitung, die das Dokument neu lädt. Der Abgleich läuft in jedem sichtbaren Tab
jede Minute und vor jeder Ausgabe. `CLIENT_PROTOCOL` bleibt 2 (Spiegel in der Datenbank).

Nicht erfasst:
- ein Tab ohne eigenes Dorf (kein Kassenabgleich) – zeigt bis zum Neuladen die alte Regel, bucht nichts;
- ein verborgener Tab – wird neu geladen, sobald er wieder sichtbar ist.

Nicht im echten Browser geprüft; die Weiterleitung selbst ist durch `client-protocol.test.ts` (K2) abgesichert.

## Checkliste

Vor dem Merge:
- [ ] Freigabe Push und PR; volle CI (Typprüfung, Build, PostgreSQL 16 und 17) grün
- [ ] Optional: Laufzeit der L1-Prüfung im Mess-Draft, danach Draft verwerfen

Aktivierung (eigener kleiner Commit im selben PR oder Folge-PR):
- [ ] T festlegen (Stephan) und in `PLAN_DEMAND_SINCE` eintragen
- [ ] Tests an den gesetzten Stichtag anpassen (Probe vom 18.12.2026 mit einem Stichtag in der Vergangenheit, ohne
      Datenbanktests: 28 Tests in 9 Dateien scheitern, 3.164 bestehen):
  - prüfen ausdrücklich „abgeschaltet“ bzw. den alten Text: `plan-demand.test.ts` (3), `founding-check.test.ts` (1),
    `economy-notice.test.ts` (1);
  - Hilfsfunktion `off()` setzt `PLAN_DEMAND_SINCE` als „aus“ und muss `PLAN_DEMAND_OFF` nehmen: `plan-demand.test.ts` (3);
  - prüfen die alte Regel zu Zeitpunkten nach dem Stichtag und müssen sie ausdrücklich einschalten:
    `road-settle.test.ts` (7), `road-settle-area.test.ts` (7), `ring-growth.test.ts` (3), `coast-balance.test.ts` (1),
    `character-growth.test.ts` (1), `resident-tax.test.ts` (1). Die beiden letzten verwenden dieselbe Dorf-Id für
    Dörfer mit verschiedenen Käufen; der Zwischenspeicher des Stichtagsbestands (`households.ts cutRosters`, Schlüssel
    Id, Lage, Stichtag) unterscheidet das nicht. Im Spiel hat ein Dorf nur eine Kaufgeschichte; einzeln gerechnet
    verliert das Dorf am Stichtag keinen Haushalt und bleibt an seiner Tragfähigkeit (`rcpruef/stichtag.mts`).
  - Datenbanktests mit gesetztem Stichtag: nicht geprobt.
- [ ] volle CI mit gesetztem T
- [ ] Freigabe Merge

Veröffentlichung:
- [ ] mindestens 24 Stunden vor T veröffentlichen (Stephan / Lovable); **keine Migration**, keine Begleitmigration
- [ ] nach der Veröffentlichung, vor T: Spiel verhält sich wie bisher (Dorfbuch alter Text, keine FT1-Zeile)

Nach T:
- [ ] Dorfbuch zeigt den neuen Abschnitt; Ausbau-Karte und Erntedankhalle zeigen die FT1-Zeile
- [ ] zwei, drei Dörfer ansehen: keine Familie fehlt, Häuser unverändert
- [ ] Probegründung auf Lab: zulässiger Platz gelingt, Platz in 40 Feldern neben einem eng umbauten Dorf wird abgelehnt
- [ ] alter Tab (vor der Veröffentlichung geöffnet) lädt innerhalb einer Minute neu

Später, je mit eigener Freigabe: L1-Migration (Trigger) über Lovable; Serverprüfung der Kaufposition; FT2 bis FT5.
