/** The server's answer for the own village's chest, as settleTreasury returns it (the only source of a spendable balance). */
export type ConfirmedTreasury = {
  seed: string;
  balance: number;
  settled: boolean;
  pending: boolean;
};

/**
 * The balance a purchase may rely on: only a server answer for this village that is settled and has nothing pending.
 * Anything else (no answer yet, a failed sync, another village, an unfinished settlement) is unknown and returns null.
 * A local forecast is never a balance: callers must treat null as "no money to spend".
 */
export function confirmedBalance(
  a: ConfirmedTreasury | null | undefined,
  seed: string | null | undefined,
): number | null {
  if (!a || !seed || a.seed !== seed || !a.settled || a.pending) return null;
  return Number.isFinite(a.balance) ? a.balance : null;
}

/** A decision answer that costs chest money (cost > 0) must pass the confirmed-balance gate first; free (0) and gaining (< 0) answers never wait for the chest. */
export function paysFromChest(cost: number): boolean {
  return cost > 0;
}
