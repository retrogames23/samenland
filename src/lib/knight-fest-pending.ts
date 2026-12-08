// The accolade parchment is owed from the moment the database has knighted the mayor until the player has closed it.
// The scene before it takes up to a minute (walk and ceremony); a reload in that time used to lose the parchment for
// good. So the debt is noted in the browser and paid at the next start. Display only — the knighthood is in the database.
const KEY = "samenland-knight-fest";
export type KnightFestNote = { seedId: string; female: boolean };

/** Notes the owed parchment, or clears the note (null). Browser storage may be blocked: then nothing is noted. */
export function noteKnightFest(v: KnightFestNote | null): void {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify({ seedId: v.seedId, female: !!v.female }));
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked or full */ }
}

/** The parchment still owed to this village's player, or null. A note for another village (another account in this browser) is left alone. */
export function owedKnightFest(seedId: string | null | undefined): KnightFestNote | null {
  if (!seedId) return null;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<KnightFestNote> | null;
    return v && v.seedId === seedId ? { seedId, female: v.female === true } : null;
  } catch { return null; }
}
