// Direct write privileges of the API roles on tables — the ratchet (decision Stephan 2026-12-06).
//
// Rule (AGENTS.md, docs/produktionsabweichungen.md): a new or reworked table gets least privilege —
//   REVOKE ALL ON TABLE … FROM PUBLIC, anon, authenticated;  then only the grants it really needs.
// Rows are written through SECURITY DEFINER functions or the server; a table that the client must write directly needs
// an explicit, reasoned entry in APPROVED_WRITE_GRANTS and Stephan's release.
//
// LEGACY_WRITE_GRANTS is the stock of 2026-12-06 (journal up to 0197): 41 tables created with Supabase's default
// privileges whose protection is RLS plus guard triggers, not the grant. It is frozen: it may only SHRINK, table by
// table, when a table is reviewed and hardened — never grow, and no entry may get a further letter.
// table-write-grants.pg.test.ts compares both lists with the database letter for letter.
//
// Letters: a = INSERT, w = UPDATE, d = DELETE, D = TRUNCATE — the EFFECTIVE privilege of the role: granted to it, to PUBLIC,
// to a role it is a member of, or (a, w) on single columns. The 41 tables one by one, with what row level security
// really lets a client write: docs/tabellenrechte-bestand.md.
export type WriteGrant = { anon: string; authenticated: string };

/** Frozen stock of 2026-12-06. Do not add a table and do not add a letter — only remove what a migration has revoked. */
export const LEGACY_WRITE_GRANTS: Readonly<Record<string, WriteGrant>> = {
  blessings: { anon: "awdD", authenticated: "awdD" },
  boon_effects: { anon: "awdD", authenticated: "awdD" },
  bug_reports: { anon: "awdD", authenticated: "awdD" },
  build_mail_outbox: { anon: "awdD", authenticated: "awdD" },
  building_moves: { anon: "awdD", authenticated: "awdD" },
  charters: { anon: "awdD", authenticated: "awdD" },
  chat_blocks: { anon: "awdD", authenticated: "awdD" },
  chat_messages: { anon: "awdD", authenticated: "awdD" },
  chat_reads: { anon: "awdD", authenticated: "awdD" },
  chest_mail: { anon: "awdD", authenticated: "awdD" },
  encounters: { anon: "wdD", authenticated: "wdD" },
  feast_reads: { anon: "awdD", authenticated: "awdD" },
  first_roads: { anon: "awdD", authenticated: "awdD" },
  gift_reads: { anon: "awdD", authenticated: "awdD" },
  gifts: { anon: "awdD", authenticated: "awdD" },
  knighthoods: { anon: "awdD", authenticated: "awdD" },
  letter_bodies: { anon: "awdD", authenticated: "awdD" },
  letters: { anon: "awdD", authenticated: "awdD" },
  market_sales: { anon: "wdD", authenticated: "wdD" },
  plantings: { anon: "wdD", authenticated: "awdD" },
  princely_tasks: { anon: "awdD", authenticated: "awdD" },
  purchases: { anon: "awdD", authenticated: "awdD" },
  quest_claims: { anon: "awdD", authenticated: "awdD" },
  rank_certificates: { anon: "awdD", authenticated: "awdD" },
  referral_codes: { anon: "awdD", authenticated: "awdD" },
  referrals: { anon: "awdD", authenticated: "awdD" },
  seeds: { anon: "wD", authenticated: "awD" },
  signposts: { anon: "awdD", authenticated: "awdD" },
  supporter_rewards: { anon: "awdD", authenticated: "awdD" },
  survey_answers: { anon: "awdD", authenticated: "awdD" },
  tax_cutover: { anon: "awdD", authenticated: "awdD" },
  tax_receipts: { anon: "awdD", authenticated: "awdD" },
  twin_votes: { anon: "awdD", authenticated: "awdD" },
  twin_works: { anon: "awdD", authenticated: "awdD" },
  user_activity: { anon: "awdD", authenticated: "awdD" },
  user_days: { anon: "awdD", authenticated: "awdD" },
  user_roles: { anon: "awdD", authenticated: "awdD" },
  village_dogs: { anon: "awdD", authenticated: "awdD" },
  village_visits: { anon: "awdD", authenticated: "awdD" },
  wonder_finds: { anon: "awdD", authenticated: "awdD" },
  wonder_sites: { anon: "awdD", authenticated: "awdD" },
};

/** New tables the client may write directly: every entry needs the reason and the release it rests on. */
export const APPROVED_WRITE_GRANTS: Readonly<
  Record<string, WriteGrant & { reason: string; released: string }>
> = {};
