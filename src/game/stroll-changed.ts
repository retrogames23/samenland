/** Told whenever something the mayor did on the stroll was kept in this browser; useStrollMemory.ts listens and keeps it on the account. */
let listener: (() => void) | null = null;
export const onStrollChange = (f: (() => void) | null): void => { listener = f; };
let quiet = false;
export const strollChanged = (): void => { if (!quiet) listener?.(); };
/** For what comes from the account itself: no news for anyone. */
export function quietly(f: () => void): void { quiet = true; try { f(); } finally { quiet = false; } }
