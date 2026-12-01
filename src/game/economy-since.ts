/**
 * Public start of the new economy (P6, migration 0182; Stephan's D7): wood and stone with Kontor and Ankauf,
 * Gemeindebauten, Gemeinwesen and Stiftungen begin together on every public map at this instant. It is a UTC day start
 * that lay ahead when the migration was applied, so nothing is booked backwards and every tax and resource day runs
 * entirely under the old or entirely under the new rules. DB mirrors: resources_since, ankauf_since, stift_since
 * (Gemeinwesen is TypeScript only). The lab map keeps its own earlier dates. Never move the date after it has passed.
 */
export const ECONOMY_PUBLIC_SINCE = Date.UTC(2026, 11, 3);
/** "Never": a seed without a map (fixtures, simulation) stays on it. */
export const ECONOMY_NEVER = Date.UTC(2100, 0, 4);
