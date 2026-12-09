# Tabellenrechte: der Bestand der 41 Tabellen mit Schreibrechten für `anon` oder `authenticated`

Stand: 06.12.2026 (Journal bis 0197). Dieses Verzeichnis erläutert die eingefrorene Liste `LEGACY_WRITE_GRANTS` in
`src/lib/table-write-grants.ts`. Regel und Zielbild: `docs/produktionsabweichungen.md`, Abschnitt 5, und `AGENTS.md`.
`src/lib/table-write-grants.pg.test.ts` hält Liste, Datenbank und diese Tabelle gleich (R2, R6).

## Wie die Rechte entstanden sind

Supabase vergibt für jede Tabelle, die die Rolle `postgres` in `public` anlegt, automatisch alle Rechte an `anon`,
`authenticated` und `service_role`. Eine Migration, die nach `CREATE TABLE` kein `REVOKE` setzt, hinterlässt genau
diesen Zustand. Das ist bei den 41 Tabellen unten der Fall; einzelne haben später einen Teil verloren
(`encounters` und `market_sales` das Einfügen, `seeds` das Löschen und für `anon` das Einfügen, `plantings` das Einfügen für `anon`).

## Was die Spalten bedeuten

- **Privileg** – was die Rolle als Befehl überhaupt absetzen darf, einschließlich Rechten über PUBLIC, über
  Rollenmitgliedschaft und auf einzelnen Spalten. Buchstaben: `a` INSERT, `w` UPDATE, `d` DELETE, `D` TRUNCATE.
- **Wirksam** – was davon bei eingeschalteter Zeilensicherheit (RLS) tatsächlich möglich ist: nur Befehle, für die
  eine Richtlinie dieser Rolle existiert. Ohne Richtlinie trifft ein Befehl keine Zeile bzw. wird abgelehnt.
  Die Richtlinie begrenzt zusätzlich die Zeilen (in der Regel: nur das eigene Dorf); das steht hier nicht.
- **Wächter** – BEFORE-Trigger, die jede Zeile fachlich prüfen (Preis, Rang, Abstand, Takt).
- **Kassentabelle** – eine der 16 Tabellen, deren Zeilen seit Migration 0195 unveränderlich sind (UPDATE, DELETE und
  TRUNCATE für jede Rolle abgelehnt).

TRUNCATE ist von RLS nicht erfasst, über die Datenschnittstelle aber nicht erreichbar (sie kennt den Befehl nicht).
Auf allen 41 Tabellen ist RLS eingeschaltet (Test R4).

## Die 41 Tabellen

| Tabelle | Privileg `anon` | Privileg `authenticated` | Wirksam `anon` | Wirksam `authenticated` | Wächter | Kassentabelle |
|---|---|---|---|---|---|---|
| `blessings` | `awdD` | `awdD` | – | `a` | blessings_cooldown | – |
| `boon_effects` | `awdD` | `awdD` | – | – | – | – |
| `bug_reports` | `awdD` | `awdD` | – | `a` | bug_report_guard | – |
| `build_mail_outbox` | `awdD` | `awdD` | – | – | – | – |
| `building_moves` | `awdD` | `awdD` | – | `a` | building_moves_guard | ja |
| `charters` | `awdD` | `awdD` | – | `a` | charter_guard | ja |
| `chat_blocks` | `awdD` | `awdD` | – | `ad` | – | – |
| `chat_messages` | `awdD` | `awdD` | – | `awd` | chat_edit_guard, chat_guard | – |
| `chat_reads` | `awdD` | `awdD` | – | `aw` | – | – |
| `chest_mail` | `awdD` | `awdD` | – | `aw` | – | – |
| `encounters` | `wdD` | `wdD` | – | – | encounter_guard | ja |
| `feast_reads` | `awdD` | `awdD` | – | `a` | – | – |
| `first_roads` | `awdD` | `awdD` | – | `a` | first_road_guard | ja |
| `gift_reads` | `awdD` | `awdD` | – | `a` | – | – |
| `gifts` | `awdD` | `awdD` | – | `a` | gifts_guard | ja |
| `knighthoods` | `awdD` | `awdD` | – | – | – | – |
| `letter_bodies` | `awdD` | `awdD` | – | – | – | – |
| `letters` | `awdD` | `awdD` | – | – | – | – |
| `market_sales` | `wdD` | `wdD` | – | – | market_guard | ja |
| `plantings` | `wdD` | `awdD` | – | `a` | sapling_guard | – |
| `princely_tasks` | `awdD` | `awdD` | – | – | – | ja |
| `purchases` | `awdD` | `awdD` | – | `a` | purchase_guard, purchase_material | ja |
| `quest_claims` | `awdD` | `awdD` | – | `a` | quest_guard | ja |
| `rank_certificates` | `awdD` | `awdD` | – | – | – | – |
| `referral_codes` | `awdD` | `awdD` | – | – | – | – |
| `referrals` | `awdD` | `awdD` | – | – | – | ja |
| `seeds` | `wD` | `awD` | – | `a` | seed_owner_guard, seeds_realm_full | ja |
| `signposts` | `awdD` | `awdD` | – | `awd` | – | – |
| `supporter_rewards` | `awdD` | `awdD` | – | – | – | – |
| `survey_answers` | `awdD` | `awdD` | – | – | – | – |
| `tax_cutover` | `awdD` | `awdD` | – | – | – | ja |
| `tax_receipts` | `awdD` | `awdD` | – | – | tax_receipts_sync_guard | ja |
| `twin_votes` | `awdD` | `awdD` | – | `a` | twin_vote_guard | – |
| `twin_works` | `awdD` | `awdD` | – | `a` | twin_work_guard | ja |
| `user_activity` | `awdD` | `awdD` | – | – | – | – |
| `user_days` | `awdD` | `awdD` | – | – | – | – |
| `user_roles` | `awdD` | `awdD` | – | – | – | – |
| `village_dogs` | `awdD` | `awdD` | – | `aw` | – | – |
| `village_visits` | `awdD` | `awdD` | – | – | – | ja |
| `wonder_finds` | `awdD` | `awdD` | – | – | – | ja |
| `wonder_sites` | `awdD` | `awdD` | – | – | – | – |

## Befund

- **`anon` kann in keiner der 41 Tabellen wirksam schreiben.** Es gibt keine einzige Schreibrichtlinie für `anon`.
- **`authenticated` kann in 20 Tabellen wirksam schreiben**, überall nur in den Befehlen der Spalte „Wirksam“ und nur
  in den Zeilen, die die Richtlinie zulässt. Das sind die Tabellen, die der Client tatsächlich direkt beschreibt.
- **In 21 Tabellen ist das Schreibprivileg wirkungslos:** Es gibt keine Schreibrichtlinie; geschrieben wird dort
  über SECURITY-DEFINER-Funktionen oder den Server. Diese Tabellen sind die ersten Kandidaten für eine Härtung,
  weil der Entzug nichts am Verhalten ändert.
- Der Schutz hängt bei allen 41 an RLS. Würde RLS auf einer dieser Tabellen abgeschaltet, wäre sie für beide Rollen
  vollständig schreibbar.

## Was hier nicht steht

- Die Produktion: Dort trägt zusätzlich `princely_errands` alle Rechte (Register, A6). Ob die übrigen Tabellenrechte
  der Produktion dem Neuaufbau entsprechen, hat der Schemaabgleich vom 06.12.2026 geprüft; neu gefunden wurde nur
  diese eine Abweichung.
- Lesende Rechte (SELECT) und die Rechte von `service_role`.
- Eine Bewertung, welche Tabelle zuerst gehärtet wird. Das ist je Tabelle eine eigene Entscheidung.
