/** Steht im Lasttest an der Stelle des Datenbankzugangs des Servers: dieselben Aufrufe, gegen das lokale PostgreSQL, mit Rechten von service_role. */
import type postgres from "postgres";
import { pgSupabase, type PgBefore } from "@/lib/pg-supabase.testkit";

export const zugang = { sql: null as unknown as postgres.Sql, before: null as PgBefore | null };
export const supabaseAdmin = pgSupabase(zugang).supabaseAdmin;
