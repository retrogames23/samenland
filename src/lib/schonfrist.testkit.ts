// Tests of booking and carrying on work with villages a few days old. They run without the Schonfrist (FT4 E1, migration 0225): the
// code side by its test switch, the database side by the official rollbacks docs/sql/0228 and 0225 (ruecknahme.sql). The rule itself, 45 days on
// both sides, is tested in ft4-e1-schonfrist.pg.test.ts.
import { readFileSync } from "node:fs";
import type postgres from "postgres";
import { schonfristCfg } from "@/game/versorgung/versorgungstag";

export async function ohneSchonfrist(sql: postgres.Sql) {
  schonfristCfg.tage = 0;
  for (const n of ["0228", "0225"]) await sql.unsafe(readFileSync(new globalThis.URL(`../../docs/sql/${n}/ruecknahme.sql`, import.meta.url), "utf8"));
}
