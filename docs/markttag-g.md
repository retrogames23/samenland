# FT2-2 – Markttag Variante G

Stand 24.12.2026. Umgesetzt nach Stephans Freigabe vom 19.12.2026.

**Gemergt** (PR #194) · **veröffentlicht und damit aktiv** spätestens seit 20.12.2026, 10:18:41 UTC (`c70970c`) · **Aktivierung von Stephan am 24.12.2026 nachträglich bestätigt** · Wirkung im Spiel nicht geprüft, nicht abgenommen. Einzelheiten: [Masterplan](MASTERPLAN_WIRTSCHAFT.md), Abschnitt 3.3.

## Aktivierung

Variante G hat **keinen Aktivierungsschalter** – kein Datum, keine Datenbankmigration.

- **Veröffentlichung des Codes = Aktivierung von Variante G.**
- Vor der Veröffentlichung gilt die bisherige Marktregel (großer Verkauf nach dem Überschuss der alten Vorratskammer).
- Mit der Veröffentlichung gilt Variante G unmittelbar, auf allen Karten.
- Eine spätere, gesonderte Aktivierung ohne weiteren Codewechsel ist nicht vorgesehen.
- Merge, Veröffentlichung und damit die produktive Aktivierung waren Stephans gesonderter Freigabe vorbehalten (Stand 20.12.2026); die Aktivierung hat er am 24.12.2026 nachträglich bestätigt.

## Regel (entschieden)

Quelle: Konsolidiertes Produktentscheidungsdossier vom 15.12.2026, Abschnitt 2.3; Masterplan-Arbeitsfassung 4.7.

- **Großer Marktverkauf**, sobald dem Dorf ein **fertiger** Bau der Art `mill`, `watermill` oder `bakery` gehört.
  Im Spiel heißen sie Windmühle, Wassermühle und Bäckerei.
- **Was nicht zählt:**
  - unfertige Bauten: Baustelle, Wiederaufbau nach Brand oder Hochwasser;
  - die Windmühlenreihe (`millrow`);
  - Überschuss oder Bestand der alten Vorratskammer;
  - Berufe;
  - die Uhrzeit.
- **Sonst** der kleine Verkauf an Krämer. Die frühere Ablehnung `nosurplus` gibt es nicht mehr.
- **Unverändert:**
  - Lohn 6 / 15 / 20 (samstags nach Ortszeit), Mindestalter 1 Tag für den großen Verkauf, ein Verkauf je Dorf und UTC-Tag.
    Ab dem 04.01.2027 gilt der Kalendertag der Karte statt des UTC-Tags (FT2-3, `docs/ft2-3.md`; Migration 0217, eingespielt und veröffentlicht am 23.12.2026).
  - Alles davon liegt im Datenbankwächter `market_guard` (Migration 0114), keine Migration.
  - Der Verkauf entnimmt keine Ware.

## Technik

| Ort | Inhalt |
|---|---|
| `src/game/markttag.ts` | `MARKET_KINDS`, `marketBig(seed, seeds, now)` über `townTiles` (listet nur fertige Bauten des Dorfes) |
| `src/lib/market.server.ts` | `bookMarket(id, realm, userId)`: lädt die Serverwelt, rechnet `marketBig` unter `inRealm`, bucht `small = !big`; importiert `goods` nicht |
| `src/lib/market.functions.ts` | `small` bleibt optional im Schema, damit ältere Clients durchkommen, und wird nicht weitergegeben |
| `src/components/Game.tsx` | Knopf und Hinweis aus `marketBig(my, seeds, slow)`; der Client sendet keine Größe mehr |
| Texte | `goods.market`, `goods.marketNeed` in acht Sprachen, beide mit 15 Mark und samstags 20 Mark. Bei `goods.boons.surplus` entfällt der Zusatz „→ großer Marktverkauf möglich“; die Zeile bleibt reine Anzeige der Vorratskammer |

**Folge:** Jeder Verkauf, auch der kleine, liest jetzt die Serverwelt. Ändert sie sich während des Lesens dreimal
(`world_stale`, Migration 0189), antwortet der Server `fail`, und der Spieler kann es erneut versuchen.

## Tests

- `src/game/markttag.test.ts`:
  - kein Marktbau → klein;
  - erster fertiger Marktbau → groß, auch unter dem AP3-Plan;
  - Baustelle eine Stunde davor → klein;
  - 7, 13 und 23 Uhr Ortszeit liefern dieselbe Antwort;
  - Quelltext-Wächter: Server ohne `goods`, `small` wird ignoriert, Client sendet keine Größe.
  - Texttest: In allen acht Sprachen nennen `goods.market` und `goods.marketNeed` 15 und 20, `goods.smallMarket` 6. Die Zahlen liest der Test aus dem Lohnausdruck von `market_guard` (Migration 0114).
- `src/lib/markttag-g.pg.test.ts` (echtes PostgreSQL, vollständiges Schema):
  - großer Verkauf 15/20 mit `small = false`;
  - kleiner Verkauf 6 statt Ablehnung;
  - ein Verkauf je Tag;
  - unbekanntes Dorf: nichts gebucht.
  - **Jeder Marktbau einzeln auf dem Serverpfad** (`bookMarket` → `loadEconomyInput` → `economyWorldAt` → `marketBig`):
    feste Dörfer der Karte europe, je Fall eine eigene Datenbank, die Serveruhr auf den Zeitpunkt des Falls gestellt (nur
    `Date`; die Datenbank behält ihre Uhr, `market_guard` bucht Tag und Lohn von heute). Jeder Fall prüft zuerst die Welt,
    wie der Server sie sieht, dann die Buchung:
    - Wassermühle allein fertig → groß; Windmühle allein fertig → groß;
    - Bäckerei: in der echten Welt nie allein (Wasser- oder Windmühle entsteht bei 168 Wachstumsstunden, kann weder
      brennen noch überflutet werden; die Bäckerei folgt bei 360). Deshalb zwei Belege: echte Welt (Windmühle + Bäckerei
      fertig → groß) und **kontrollierte Welt** (Windmühle aus dem Ergebnis von `townTiles` ausgeblendet → nur die
      Bäckerei → groß), mit Gegenprobe (dieselbe Ausblendung ohne Bäckerei → klein);
    - Baustelle (Wassermühle im Bau) → klein;
    - unfertiger Wiederaufbau: abgebrannte Bäckerei steht unter den Baustellen, nicht unter den fertigen Bauten (groß nur
      wegen der Windmühle); allein (kontrollierte Welt) → klein;
    - Windmühlenreihe fertig, sonst nichts → klein; kein Marktbau → klein.
  - **Alte Clients:** `holdMarketSale` an seiner echten Grenze (zod-Eingabeprüfung, Middleware, Handler, `bookMarket`) mit
    `small: true` und `small: false`, je für ein Dorf mit und ohne fertigen Marktbau: entscheidend ist allein der Gebäude-
    bestand. Dazu: fremdes Dorf → `Forbidden`, falscher Typ von `small` und ungültige Dorfkennung → abgelehnt, nichts gebucht.
    Zwei Stellvertreter, sonst nichts: Der TanStack-Compiler läuft in vitest nicht, deshalb erhält `.handler(fn)` die
    Serverfunktion so, wie das kompilierte Server-Bundle sie übergibt; die Supabase-Middleware reicht statt eines JWT den
    Testspieler und einen Datenbankclient mit der Rolle `authenticated` weiter.
- Angepasst:
  - `realm-isolation.pg.test.ts`, `strassenarchiv-0189.pg.test.ts`: neue Signatur;
  - B9: auch der kleine Verkauf liest jetzt die Welt.
