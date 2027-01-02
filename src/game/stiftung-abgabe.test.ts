/** Stiftung with a lasting levy (stiftungszeit.ts, docs/stiftung-abgabe.md): switched off; no limit and no waiting time (decision A, 2027-01-02); nothing paid for growth is lost. */
import { afterEach, describe, expect, it } from "vitest";
import { chestBook, type Purchase } from "./economy";
import { economyChapter } from "./economy-notice";
import { GELDPAKET_TEST } from "./geldpaket";
import { ABGABE, abgabeMark, handelsabgabe } from "./handelsabgabe";
import { HANDELSABGABE_TEST } from "./handelsabgabe-ab";
import { LANGS } from "./i18n";
import { STIFT_ABGABE_T } from "./lang/stiftabgabe";
import { prosperityAt } from "./prosperity";
import { STIFT_MS, stiftAbgabe, stiftAbgabeSince, stiftCloseAllowed, stiftEndowed, stiftGrowthHours, stiftMarker, stiftOpenLock, stiftPrice, stiftSpans, stiftTeuer, stiftWirksam, type StiftBau, type StiftRow } from "./stiftung";
import { setRealm } from "./time";
import { effAge, effAgeBound, type Seed } from "./world";

const D = 864e5, H = 3.6e6, R = "europe", NEU = Date.UTC(2027, 0, 9), AB = Date.UTC(2027, 4, 1), T0 = Date.UTC(2026, 9, 1);
const m = (bau: StiftBau, nr: number, at: number) => ({ item: stiftMarker(bau, nr), at });
const dorf = (bought: { item: string; at: number }[], path = "farm") => ({ id: "s", name: "s", owner: "s", user_id: "s", x: 500, y: 500, hue: 0, realm: R, created_at: new Date(T0).toISOString(), charter: { path, at: T0 + D }, roads: [], bought: [{ item: "spital1", at: T0 + 5 * D }, { item: "waage1", at: T0 + 5 * D }, ...bought].sort((a, b) => a.at - b.at) }) as unknown as Seed;
const an = () => { GELDPAKET_TEST[R] = NEU; HANDELSABGABE_TEST[R] = AB; };
afterEach(() => { for (const t of [GELDPAKET_TEST, HANDELSABGABE_TEST]) for (const k of Object.keys(t)) delete t[k]; });
setRealm(R);
const reihe = (n: number, ab: number, bau: StiftBau = "spital") => Array.from({ length: n }, (_, i) => m(bau, i + 1, ab + i * 14 * D));

describe("switched off", () => {
  it("no instant on any map: seven daily taxes, growth, no levy, the texts of the Geldpaket; pause, rest limit and 28 days as before", () => {
    GELDPAKET_TEST[R] = NEU; expect(stiftAbgabeSince(R)).toBeNull(); expect(stiftAbgabe(R, 8e15)).toBe(false); expect(stiftAbgabe(null, 8e15)).toBe(false);
    const s = dorf(reihe(8, AB)), t = AB + 200 * D; expect(stiftWirksam(s, t)).toBe(0); expect(abgabeMark(s, t, 1000)).toBe(0); expect(stiftPrice(500, stiftTeuer(R, t))).toBe(3500); expect(stiftGrowthHours(s, t)).toBeCloseTo(8 * 33.6, 6);
    expect(stiftOpenLock({ realm: R, seed: s, bau: "waage", rows: [], civic: [], civicPaid: 0, lastTax: 500, now: t })).toBeNull(); expect(economyChapter("de", R, t)[1].some(([, x]) => x.includes("0,02") || x.includes(STIFT_ABGABE_T.de.saving))).toBe(false);
    const row = (auf: number) => [{ bau: "waage", nr: 1, price: 1, paid: 1, opened_at: new Date(auf).toISOString(), funded_at: "x", done_at: new Date(auf).toISOString(), until_at: null, kontor: 0 }] as StiftRow[], grund = (bought: { item: string; at: number }[], auf: number) => stiftOpenLock({ realm: R, seed: dorf(bought), bau: "waage", rows: row(auf), civic: [], civicPaid: 0, lastTax: 500, now: t })?.why;
    expect(grund([], t - 6 * D)).toBe("pause"); expect(grund([m("waage", 1, t - 9 * D), m("waage", 2, t - 8 * D)], t - 8 * D)).toBe("full"); expect(stiftCloseAllowed(t, t + 15 * D)).toBe(false);
  });
});

describe("the lasting levy", () => {
  it("2 hundredths per completed Stiftung, both Bauten together, every one counts without a limit; lasting, whatever the Stiftungszeit does", () => {
    an(); for (const n of [0, 1, 2, 5, 6, 8, 40]) { const s = dorf([...reihe(Math.ceil(n / 2), AB), ...reihe(Math.floor(n / 2), AB + D, "waage")]), t = AB + 900 * D; expect(stiftWirksam(s, t)).toBe(n); expect(handelsabgabe(s, t).stiftung).toBe(2 * n); expect(abgabeMark(s, t, 1000)).toBe(20 * n); expect(stiftEndowed(s, "spital", t)).toBe(false); }
    expect(ABGABE.stiftung).toBe(2); const s = dorf([m("spital", 1, AB + D)]); expect(abgabeMark(s, AB + D - 1, 1000)).toBe(0); expect(abgabeMark(s, AB + D, 1000)).toBe(20);
  });
  it("one sum with charter and trade buildings, rounded down once: 0.29 Mark per inhabitant and 0.02 for every Stiftung", () => {
    an(); const alles = ["lighthouse1", "lighthouse2", "lighthouse3", "exchange1", "exchange2", "exchange3", "exchange4", "opera1", "opera2", "opera3", "opera4", "markethall"].map((item, i) => ({ item, at: AB - 200 * D + i })), s = dorf([...alles, ...reihe(7, AB)], "trade"), t = AB + 300 * D;
    for (let n = 0; n < 4000; n += 13) expect(abgabeMark(s, t, n)).toBe(Number((43n * BigInt(n)) / 100n)); const klein = dorf([m("waage", 1, AB)], "trade"); expect(abgabeMark(klein, t, 106)).toBe(18);
  });
  it("no prosperity, no growth, no household effect from a Stiftung closed after the instant", () => {
    an(); const mit = dorf(reihe(5, AB)), ohne = dorf([]); for (const t of [AB, AB + 7 * D, AB + 300 * D]) { expect(stiftGrowthHours(mit, t)).toBe(0); expect(effAge(mit, [mit], t)).toBe(effAge(ohne, [ohne], t)); expect(prosperityAt(mit, t, 800)).toBe(prosperityAt(ohne, t, 800)); }
  });
});

describe("the change at the common instant", () => {
  const voll = (s: Seed) => stiftGrowthHours(s, AB + 1000 * D);
  it("closed before it, at every age: the hours earned stay, the open rest is credited at once, never more than paid for, and no levy", () => {
    for (const alter of [0.01, 1, 6.9, 13.99, 14, 15, 40]) for (const zwei of [false, true]) {
      const zeilen = [m("spital", 1, AB - alter * D), ...(zwei ? [m("waage", 1, AB - (alter + 3) * D)] : [])], s = dorf(zeilen); GELDPAKET_TEST[R] = NEU; const alteRegel = (t: number) => stiftGrowthHours(s, t), davor = alteRegel(AB - 1), ganz = alteRegel(AB + 400 * D);
      an(); expect(stiftGrowthHours(s, AB - 1)).toBe(davor); for (const t of [AB, AB + D, AB + 400 * D]) expect(stiftGrowthHours(s, t), `${alter}`).toBeCloseTo(ganz, 9); expect(ganz).toBeCloseTo((zwei ? 2 : 1) * 33.6, 6); expect(abgabeMark(s, AB + D, 1000)).toBe(0); expect(stiftWirksam(s, AB + D)).toBe(0);
      const t = AB + D; expect(effAgeBound(s, [s], t)).toBeGreaterThanOrEqual(effAge(s, [s], t)); for (const k of [GELDPAKET_TEST, HANDELSABGABE_TEST]) delete k[R];
    }
  });
  it("a stage in store and one running at the start of the Geldpaket: exactly the hours the old rule would have given in the end", () => {
    const s = dorf([m("spital", 1, AB - 15 * D), m("spital", 2, AB - 2 * D), m("waage", 1, NEU - 5 * D)]); GELDPAKET_TEST[R] = NEU; const ganz = voll(s); an(); expect(stiftGrowthHours(s, AB)).toBeCloseTo(ganz, 9); expect(voll(s)).toBeCloseTo(ganz, 9); expect(ganz).toBeCloseTo(33.6 * 2 + 9 * 2.4, 6);
  });
  it("one closed before and one right after: the earlier one keeps its growth, the later one brings the levy; the growth hours never fall on any hour around the instant", () => {
    an(); const s = dorf([m("spital", 1, AB - 3 * D), m("spital", 2, AB + D)]); expect(voll(s)).toBeCloseTo(33.6, 6); expect(stiftWirksam(s, AB + 2 * D)).toBe(1); expect(stiftEndowed(s, "spital", AB + 20 * D)).toBe(true);
    let v = 0; for (let t = AB - 5 * D; t < AB + 30 * D; t += H) { const n = stiftGrowthHours(s, t); expect(n).toBeGreaterThanOrEqual(v); v = n; }
  });
  it("price four daily taxes from the instant; no number, no opening a moment ago and no Stiftungszeit in store locks a Bau; only its own open stage does", () => {
    an(); expect(stiftPrice(500, stiftTeuer(R, AB - 1))).toBe(3500); expect(stiftPrice(500, stiftTeuer(R, AB))).toBe(2000); expect(stiftPrice(500, stiftTeuer(R, NEU - 1))).toBe(2000);
    const t = AB + 90 * D, row = (bau: StiftBau, nr: number, auf: number, zu: number | null): StiftRow => ({ bau, nr, price: 2000, paid: 2000, opened_at: new Date(auf).toISOString(), funded_at: new Date(auf).toISOString(), done_at: zu === null ? null : new Date(zu).toISOString(), until_at: null, kontor: 0 }) as unknown as StiftRow;
    const zu = Array.from({ length: 60 }, (_, i) => t - (60 - i) * H), rows = zu.map((z, i) => row("waage", i + 1, z - H / 2, z)), seed = dorf(zu.map((z, i) => m("waage", i + 1, z)));
    const grund = (r: StiftRow[], x: Partial<Parameters<typeof stiftOpenLock>[0]> = {}) => stiftOpenLock({ realm: R, seed, bau: "waage", rows: r, civic: [], civicPaid: 0, lastTax: 500, now: t, ...x })?.why ?? null;
    expect(grund(rows)).toBeNull(); expect(grund([...rows, row("waage", 61, t - H, null)])).toBe("open"); expect(grund([...rows, row("spital", 1, t - H, null)])).toBeNull();
    // what stays: Baustellen-Vorrang, a booked daily tax, a paid first stage
    expect(grund(rows, { civic: [{ item: "spital2", price: 3000, funded_at: null }] })).toBe("vorrang"); expect(grund(rows, { lastTax: null })).toBe("tax"); expect(grund([], { seed: { bought: [] } })).toBe("bau");
    // the Stiftungszeit adds up, 14 days each, without an end 28 days ahead; the effect stays the one factor
    const sp = stiftSpans(seed, "waage"); expect(sp).toHaveLength(60); expect(sp.at(-1)!.until - sp[0]!.at).toBe(60 * STIFT_MS); expect(stiftCloseAllowed(t, sp.at(-1)!.until, true)).toBe(true); expect(stiftWirksam(seed, t)).toBe(60); expect(stiftEndowed(seed, "waage", t + 800 * D)).toBe(true);
  });
});

it("a credited overpayment reaches even a full chest, and the chest book names it Stiftung; any other income is still capped", () => {
  an(); const s = dorf([]), t = AB + 10 * D, p = (item: string, cost: number, at: number) => ({ id: `${item}${at}`, seed_id: "s", user_id: "s", item, cost, created_at: new Date(at).toISOString() }) as unknown as Purchase;
  const basis = [p("geld", -90000, AB + D)], buch = (z: Purchase[]) => chestBook(s, [...basis, ...z], t, [], [], undefined, [s]), gut = buch([p("stift:spital:1:r3", -1500, AB + 2 * D)]), sonst = buch([p("geld2", -1500, AB + 2 * D)]);
  const zeile = (b: typeof gut, ref: string) => b.lines.find((l) => l.ref === ref)!; expect(zeile(gut, "geld").lost).toBeGreaterThan(0); expect(zeile(gut, "stift:spital:1:r3")).toMatchObject({ booked: 1500, lost: 0 }); expect(zeile(sonst, "geld2")).toMatchObject({ booked: 0, lost: 1500 });
});

it("eight languages: amount, no limit, price and the advice to hold money back for larger buildings; no promise of growth for new ones", () => {
  an(); for (const l of LANGS) { const t = STIFT_ABGABE_T[l]; expect(t.intro, l).toMatch(/0[.,]02/); expect(t.levy(3), l).toMatch(/3/); expect(t.levy(3), l).not.toMatch(/5|cinq|cinco/); expect(t.guide[1], l).not.toMatch(/0[.,]10|28/); expect(t.intro, l).not.toContain("28"); expect(t.saving.length, l).toBeGreaterThan(30); expect(new Set(LANGS.map((k) => STIFT_ABGABE_T[k].saving)).size).toBe(LANGS.length); expect(t.priceHint, l).toContain("4"); expect(economyChapter(l, R, AB)[1].some(([h, x]) => h === t.guide[0] && x === `${t.guide[1]} ${t.saving}`), l).toBe(true); }
});
