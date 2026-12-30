// Test support: the two supply migrations 0227 (public switch date) and 0228 (45 days of Schonfrist). They are set aside until the knight run is
// done (docs/versorgung-zurueckgestellt.md) and come back under new numbers with the same content. The tests find them in either place, so they
// guard the files while they wait and need no change when scripts/versorgung-einreihen.cjs puts them back into the journal.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { journalTags, migration } from "./full-schema.testkit";

const ABLAGE = new globalThis.URL("../../docs/sql/0227-0228/zurueckgestellt/", import.meta.url);
export const STICHTAG = "0227_ft4_e1_oeffentlicher_stichtag", FRIST_45 = "0228_ft4_e1_schonfrist_45";
/** the tag under which the migration stands in the journal, undefined while it is set aside */
export const imJournal = (t: string) => journalTags().find((x) => x.slice(5) === t.slice(5));
export const versorgungsSql = (t: string) => { const tag = imJournal(t); return tag ? migration(tag) : readFileSync(new globalThis.URL(`${t}.sql`, ABLAGE), "utf8"); };
/** brings a complete schema to the state after the supply run, whatever the journal holds */
export async function mitVersorgungslauf(url: string) {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try { for (const t of [STICHTAG, FRIST_45]) if (!imJournal(t)) await sql.unsafe(versorgungsSql(t)); } finally { await sql.end(); }
  return url;
}
