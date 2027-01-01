// Paket C: every way the browser client can change something in the database directly (RPC with the anon key + the
// player's JWT, or a table write through PostgREST), with what it does to money/resources and what protects it.
// Two tests keep this list complete:
//   client-rpc-registry.test.ts  scans the client code: every RPC name and every table write must be listed here.
//   paket-c.pg.test.ts            reads the database: every VOLATILE function authenticated/anon may execute and every
//                                 table authenticated may write (privilege AND RLS policy) must be listed here — also
//                                 the ones the client code does not call, because a manipulated client can call them.
//                                 And (C-X): EVERY function anon or authenticated can execute — changing or only reading,
//                                 own right, PUBLIC or a membership — is in CLIENT_RPCS or in EXECUTABLE_NOT_CALLED.
// Server functions (*.functions.ts / *.server.ts, service_role) are not client paths; encounters, the wedding booking
// and the treasury settlement run only there.

/** geld: what the path does to the chest / resources. pending: can refuse with 'wedding settlement pending' (or
 *  report pending: true) — the client must never treat that as success. */
export type ClientPath = {
  geld: "ausgabe" | "einnahme" | "ressourcen" | "loeschung" | "keins" | "lesend" | "unbekannt";
  pending: boolean;
  schutz: string;
};

export const CLIENT_RPCS: Record<string, ClientPath> = {
  civic_raise_budget_v2: { geld: "ressourcen", pending: true,
    schutz: "Protokoll ≥ client_protocol_min() (_client), sonst 'client outdated'; resource_refresh_try vor jeder Änderung, pending → Ausnahme ohne Teilbuchung; Client: retryOnPending (settleTreasury, dann einmal neu)" },
  civic_raise_budget: { geld: "ressourcen", pending: true,
    schutz: "Altsignatur alter Clients: bis T−7d Weiterleitung an civic_raise_budget_v2 (dieselbe Prüfung), ab T−7d 'client outdated' vor jedem Zugriff" },
  resource_overview_v2: { geld: "ressourcen", pending: true,
    schutz: "Protokoll ≥ client_protocol_min(); bucht fällige Ressourcentage über resource_refresh_try, pending → bucht nichts und meldet pending: true (Client zeigt keinen Erfolg)" },
  resource_overview: { geld: "ressourcen", pending: true,
    schutz: "Altsignatur alter Clients: bis T−7d Weiterleitung an resource_overview_v2, ab T−7d 'client outdated'" },
  // P4 Stiftungen (migration 0165, useStiftung.ts). Aktiv erst ab stift_since(realm) — Platzhalter 2100 für lab und öffentlich.
  stift_open: { geld: "keins", pending: false,
    schutz: "Protokoll ≥ client_protocol_min(); Dorfsperre, nur Besitzer, erst ab stift_since; legt nur die Stufe mit festem Preis an (keine Kassenbuchung); Vorrang, eine offene Stufe je Bau, 7 Tage, höchstens 14 Tage Rest" },
  stift_deposit: { geld: "ausgabe", pending: true,
    schutz: "Protokoll ≥ client_protocol_min(); Dorfsperre, nur Besitzer; Zeile nur mit Server-Setting, purchase_guard → stift_row_price (Vorrang, Reihenfolge, Rest) → wedding_money_check (pending/zu wenig Geld); _n macht doppelte Anfragen wirkungslos; Client: prepareSpend, retryOnPending" },
  stift_close: { geld: "ausgabe", pending: true,
    schutz: "Protokoll ≥ client_protocol_min(); Dorfsperre, nur Besitzer; resource_refresh_try zuerst, pending → Ausnahme ohne Teilbuchung; Kontoranteil höchstens _max, als Geldzeile über purchase_guard → wedding_money_check; 28-Tage-Grenze; Client: prepareSpend, retryOnPending" },
  stift_overview: { geld: "lesend", pending: false, schutz: "STABLE, nur lesend, nur Besitzer; Protokoll ≥ client_protocol_min()" },
  civic_open: { geld: "keins", pending: false, schutz: "legt nur die Ausbaustufe mit Budget an (keine Kassenbuchung; gezahlt wird später über den Kontor in resource_refresh_try); erste Stufe einer Kette: löst das Platzierungszertifikat ein und legt den Standort an (0180)" },
  civic_place: { geld: "keins", pending: false, schutz: "nur Besitzer, Dorfsperre; löst ein Platzierungszertifikat des Servers ein (15 Minuten, einmalig) und legt den Standort einer schon geöffneten Kette an (0180); keine Kassenbuchung" },
  claim_visit: { geld: "einnahme", pending: false, schutz: "nur angemeldet (0163: anon/PUBLIC entzogen); Einnahme ohne Kassenprüfung, vom Kassendeckel begrenzt; kein pending" },
  claim_invite: { geld: "einnahme", pending: false, schutz: "nur angemeldet; nur mit geheimem Einladungscode (referral_codes, 0179); Einnahme ohne Kassenprüfung; kein pending" },
  referral_code: { geld: "keins", pending: false, schutz: "nur angemeldet, nur Besitzer; legt den geheimen Einladungscode an" },
  claim_wonder: { geld: "einnahme", pending: false, schutz: "nur angemeldet; Einnahme ohne Kassenprüfung; kein pending" },
  princely_audience: { geld: "einnahme", pending: false, schutz: "nur angemeldet; Belohnung (Einnahme), keine Kassenprüfung; kein pending" },
  princely_knight: { geld: "keins", pending: false, schutz: "nur angemeldet; keine Kassenbuchung" },
  princely_swap: { geld: "keins", pending: false, schutz: "nur angemeldet; keine Kassenbuchung" },
  princely_errand: { geld: "unbekannt", pending: false,
    schutz: "vom Client aufgerufen und in den generierten Typen vorhanden, aber in KEINER Migration des Repos — lokal nicht prüfbar (siehe Betriebsdoku, Live-Prüfung nur lesend)" },
  abandon_village: { geld: "loeschung", pending: false, schutz: "nur das eigene Dorf (auth.uid); Hochzeitsbelege und -nachweis gehen per FK CASCADE mit verloren (Entscheidung, dokumentiert)" },
  rename_seed: { geld: "keins", pending: false, schutz: "nur das eigene Dorf" },
  send_letter: { geld: "keins", pending: false, schutz: "nur angemeldet" },
  survey_submit: { geld: "keins", pending: false, schutz: "nur angemeldet" },
  touch_activity: { geld: "keins", pending: false, schutz: "nur angemeldet" },
  stroll_memory_keep: { geld: "keins", pending: false, schutz: "nur angemeldet, nur die eigene Zeile (auth.uid), höchstens 256 KB; reine Atmosphäre, nichts im Spiel rechnet damit (0239)" },
  update_mayor: { geld: "keins", pending: false, schutz: "nur das eigene Dorf" },
  survey_open: { geld: "lesend", pending: false, schutz: "STABLE, nur lesend" },
  village_last_seen: { geld: "lesend", pending: false, schutz: "STABLE, nur lesend" },
};

export const CLIENT_TABLE_WRITES: Record<string, ClientPath> = {
  purchases: { geld: "ausgabe", pending: true, schutz: "purchase_guard → wedding_money_check (pending/zu wenig Geld); Client: prepareSpend → settleTreasury (ab T−7d Gate für alte Clients)" },
  gifts: { geld: "ausgabe", pending: true, schutz: "gift_guard → wedding_money_check; Client: prepareSpend" },
  twin_works: { geld: "ausgabe", pending: true, schutz: "twin_work_guard → wedding_money_check; Client: prepareSpend" },
  building_moves: { geld: "ausgabe", pending: true, schutz: "building_move_guard → wedding_money_check; Client: prepareSpend" },
  quest_claims: { geld: "einnahme", pending: false, schutz: "quest_guard; Einnahme ohne Kassenprüfung, kein pending" },
  seeds: { geld: "keins", pending: false, schutz: "RLS auth.uid() = user_id; Gründung" },
  charters: { geld: "keins", pending: false, schutz: "charter_guard (keine Kassenbuchung)" },
  blessings: { geld: "keins", pending: false, schutz: "blessing_cooldown (keine Kassenbuchung)" },
  first_roads: { geld: "keins", pending: false, schutz: "first_road_guard (keine Kassenbuchung)" },
  plantings: { geld: "keins", pending: false, schutz: "sapling_guard (keine Kassenbuchung)" },
  twin_votes: { geld: "keins", pending: false, schutz: "twin_vote_guard (keine Kassenbuchung)" },
  signposts: { geld: "keins", pending: false, schutz: "RLS eigenes Dorf" },
  village_dogs: { geld: "keins", pending: false, schutz: "RLS eigenes Dorf" },
  chat_messages: { geld: "keins", pending: false, schutz: "chat_guard / chat_edit_guard" },
  chat_blocks: { geld: "keins", pending: false, schutz: "RLS eigener Nutzer" },
  chat_reads: { geld: "keins", pending: false, schutz: "RLS eigener Nutzer" },
  feast_reads: { geld: "keins", pending: false, schutz: "RLS eigener Nutzer" },
  gift_reads: { geld: "keins", pending: false, schutz: "RLS eigener Nutzer" },
  chest_mail: { geld: "keins", pending: false, schutz: "RLS eigener Nutzer" },
  build_mail: { geld: "keins", pending: false,
    schutz: "vom Client beschrieben und in den generierten Typen vorhanden, aber in KEINER Migration des Repos angelegt — lokal nicht prüfbar" },
  bug_reports: { geld: "keins", pending: false, schutz: "bug_report_guard" },
};
/** In the client code and the generated types, but created by no migration of this repository (schema drift). */
export const NOT_IN_MIGRATIONS = ["princely_errand", "build_mail"] as const;

/** A function of schema public that anon or authenticated can EXECUTE although the client code never calls it.
 *  A manipulated client can call it all the same, so each one is classified here (decision Stephan 2026-12-06):
 *    trigger      a trigger function — PostgreSQL refuses the direct call ("trigger functions can only be called as triggers")
 *    rechenregel  a formula or fixed switch that reads no table
 *    lesend       reads tables and returns a value; `definer` tells whether with the caller's rights (RLS applies) or the owner's
 *  rollen: "anon" = anon and authenticated, "authenticated" = authenticated only. */
export type ExecutableOnly = { art: "trigger" | "rechenregel" | "lesend"; rollen: "anon" | "authenticated"; definer: boolean; grund: string };

/** The stock (journal up to 0200): 46 functions anon or authenticated can execute although the client never calls them.
 *  It was 48 on 2026-12-06; migrations 0199 and 0200 took the right from village_estate_tax (a reader that gave every
 *  signed-in player the tax total of any village) and from tax_receipt_start (anon's default privilege had stayed).
 *  Where the remaining rights come from differs (audit of 2026-12-07):
 *    - 40 were never touched: PostgreSQL's EXECUTE for PUBLIC plus Supabase's default privileges for anon and
 *      authenticated (the 24 trigger functions, the 11 formulas, resource_cap/_rate/_stock, road_done, village_raids);
 *    - 6 had PUBLIC and anon revoked and authenticated granted on purpose by their migrations (has_role,
 *      princely_road_open, realm_day_start, village_civic_wealth, village_estate_tax_legacy, village_tax_pop) —
 *      `rollen: "authenticated"`.
 *  Only has_role needs its right (an RLS policy calls it with the caller's rights); for the other 45 the right is
 *  unnecessary — every caller is a SECURITY DEFINER function, the server (service_role) or nothing. Revoking them is a
 *  migration with its own release. Together with CLIENT_RPCS this is EVERY function anon or
 *  authenticated can execute — paket-c.pg.test.ts (C-X) compares both lists with the database, name by name and role by
 *  role. A new function fails that test until it is entered in CLIENT_RPCS (the client calls it) or here (with its
 *  reason) — or, better, until its migration revokes what nobody needs:
 *    REVOKE ALL ON FUNCTION … FROM PUBLIC, anon, authenticated;
 *  Never add a VOLATILE function here: what changes something and is reachable belongs in CLIENT_RPCS. */
export const EXECUTABLE_NOT_CALLED: Record<string, ExecutableOnly> = {
  blessing_cooldown: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf blessings" },
  bug_report_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf bug_reports" },
  building_move_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf building_moves" },
  charter_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf charters" },
  chat_edit_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf chat_messages" },
  chat_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf chat_messages" },
  encounter_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf encounters" },
  europe_full_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger-Funktion ohne Trigger (Vorgänger von realm_full_guard, hängt an keiner Tabelle mehr)" },
  first_road_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf first_roads" },
  gift_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf gifts" },
  market_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf market_sales" },
  purchase_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf purchases" },
  purchase_material: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf purchases" },
  purchase_material_book: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf purchases" },
  purge_chat_reads: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf user_activity" },
  quest_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf quest_claims" },
  ratsbuch_close: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf encounters" },
  realm_full_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf seeds" },
  resource_ledger_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf resource_ledger" },
  sapling_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf plantings" },
  seed_owner_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf seeds" },
  twin_vote_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf twin_votes" },
  twin_work_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf twin_works" },
  village_site_guard: { art: "trigger", rollen: "anon", definer: true, grund: "Trigger auf village_sites" },
  charter_tax: { art: "rechenregel", rollen: "anon", definer: false, grund: "Steuerformel aus Gründung, Stadtrecht und Zeitpunkt; liest keine Tabelle" },
  estate_assessment: { art: "rechenregel", rollen: "anon", definer: false, grund: "Schätzwert aus Einwohnerzahl und Wohlstand; liest keine Tabelle" },
  ft2_4_since: { art: "rechenregel", rollen: "anon", definer: false, grund: "Schalter FT2-4 je Karte (0211, NULL = kein Stichtag); liest keine Tabelle. Ausführbar, weil resource_cap (Aufruferrechte, anon) ihn liest" },
  move_price: { art: "rechenregel", rollen: "anon", definer: false, grund: "Umzugspreis je Gebäudeart; liest keine Tabelle" },
  princely_task_def: { art: "rechenregel", rollen: "anon", definer: false, grund: "Aufgabe und Belohnung je Stufe der Fürstenaufgaben; liest keine Tabelle" },
  ratsbuch_since: { art: "rechenregel", rollen: "anon", definer: false, grund: "fester Schalter des Ratsbuchs (2100-01-04); liest keine Tabelle" },
  resource_daily: { art: "rechenregel", rollen: "anon", definer: false, grund: "Tagesmenge aus Rate und Tag; liest keine Tabelle" },
  resources_since: { art: "rechenregel", rollen: "anon", definer: false, grund: "Schalter der Rohstoffwirtschaft je Karte; liest keine Tabelle" },
  village_dowry: { art: "rechenregel", rollen: "anon", definer: false, grund: "Mitgift aus Dorfalter (Altregel); liest keine Tabelle" },
  village_tax: { art: "rechenregel", rollen: "anon", definer: false, grund: "Steuer aus Dorfalter (Altregel); liest keine Tabelle" },
  visit_reward: { art: "rechenregel", rollen: "anon", definer: false, grund: "Besuchsbelohnung aus dem Alter des Dorfes; liest keine Tabelle" },
  wedding_switch_since: { art: "rechenregel", rollen: "anon", definer: false, grund: "Schalter der Hochzeitsumstellung je Karte; liest keine Tabelle. Nicht vom Client, aber vom Server mit service_role aufgerufen (treasury.server.ts), dazu von SECURITY-DEFINER-Funktionen" },
  has_role: { art: "lesend", rollen: "authenticated", definer: false, grund: "liest user_roles mit den Rechten des Aufrufers (RLS: nur die eigenen Rollen, 0168); von einer RLS-Richtlinie und von Wächter-Funktionen verwendet" },
  resource_cap: { art: "lesend", rollen: "anon", definer: false, grund: "Lagergrenze eines Dorfes; liest purchases mit den Rechten des Aufrufers (RLS gilt)" },
  resource_rate: { art: "lesend", rollen: "anon", definer: false, grund: "Tagesrate eines Dorfes; liest purchases und village_sites mit den Rechten des Aufrufers (RLS gilt)" },
  resource_stock: { art: "lesend", rollen: "anon", definer: false, grund: "Lagerbestand eines Dorfes; liest resource_ledger mit den Rechten des Aufrufers (RLS gilt)" },
  road_done: { art: "lesend", rollen: "anon", definer: true, grund: "Fertigstellungszeitpunkt der Straße zwischen zwei Dörfern; liest seeds und first_roads mit Eigentümerrechten, gibt nur einen Zeitpunkt zurück" },
  village_raids: { art: "lesend", rollen: "anon", definer: true, grund: "Überfallverlust eines Dorfes (Altregel); liest den Kauf der Wache aus purchases mit Eigentümerrechten, gibt nur eine Zahl zurück" },
  princely_road_open: { art: "lesend", rollen: "authenticated", definer: true, grund: "ob einem Dorf noch eine Straße offensteht; liest seeds und first_roads mit Eigentümerrechten, gibt nur ja/nein zurück" },
  realm_day_start: { art: "lesend", rollen: "authenticated", definer: true, grund: "Tagesbeginn auf der Karte eines Dorfes; liest die Karte aus seeds mit Eigentümerrechten" },
  village_civic_wealth: { art: "lesend", rollen: "authenticated", definer: true, grund: "Gemeinwohl-Kennzahl eines beliebigen Dorfes (Kassenrechnung); liest purchases, charters, first_roads, road_archive und seeds mit Eigentümerrechten, gibt nur eine Zahl zurück" },
  village_estate_tax_legacy: { art: "lesend", rollen: "authenticated", definer: true, grund: "Steuersumme eines beliebigen Dorfes vor der Umstellung (Kassenrechnung); liest purchases, charters und seeds mit Eigentümerrechten, gibt nur eine Zahl zurück" },
  village_tax_pop: { art: "lesend", rollen: "authenticated", definer: true, grund: "Steuer-Einwohnerzahl eines beliebigen Dorfes (Kassenrechnung); liest purchases und seeds mit Eigentümerrechten, gibt nur eine Zahl zurück" },
};

