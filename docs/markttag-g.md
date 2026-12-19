# FT2-2 – Markttag Variante G

Stand 19.12.2026. Lokal umgesetzt nach Stephans Freigabe vom 19.12.2026. **Nicht gemergt, nicht veröffentlicht.** Ob G mit
der Veröffentlichung sofort wirkt oder einen eigenen Aktivierungszeitpunkt bekommt, ist noch offen und gesondert freizugeben.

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
- Angepasst:
  - `realm-isolation.pg.test.ts`, `strassenarchiv-0189.pg.test.ts`: neue Signatur;
  - B9: auch der kleine Verkauf liest jetzt die Welt.
