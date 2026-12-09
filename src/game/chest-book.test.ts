// Truhenbuch: the chest book against hand-calculated bookings and against treasury() for the same inputs.
import { describe, it, expect } from "vitest";
import { chestBook, treasury, chestCap, CAP_ALL_SINCE, type ChestLine, type Purchase } from "./economy";
import type { Gift } from "./gifts";
import type { QuestClaim } from "./quests";
import { raids } from "./disasters";
import { weddingDates } from "./weddings";
import { bookDays, bookKind, bookRecent, bookTotals, type BookKind } from "./chest-book";
import { bookItemName, bookLabel } from "./chest-book-names";
import { CHEST_BOOK } from "./lang/chest-book";
import { LANGS } from "./i18n";
import type { Seed } from "./world";

const DAY = 864e5, T0 = CAP_ALL_SINCE, iso = (t: number) => new Date(t).toISOString();
const seed = (created: number, extra: Partial<Seed> = {}) => ({ id: "c", name: "T", owner: "o", hue: 0, x: 306, y: 420, created_at: iso(created), user_id: "u", bought: [], ...extra }) as unknown as Seed;
const buy = (d: number, item: string, cost: number): Purchase => ({ id: `p-${item}`, seed_id: "c", item, cost, created_at: iso(T0 + d * DAY) });
const claim = (d: number, quest: string, reward: number): QuestClaim => ({ id: `q-${quest}`, seed_id: "c", quest, reward, created_at: iso(T0 + d * DAY) });
const gift = (d: number, from: string | null, to: string | null, kind: string, amount: number): Gift => ({ id: `g${d}`, from_seed: from, to_seed: to, kind, amount, note: 0, created_at: iso(T0 + d * DAY) });
const names = { village: (id: string) => ({ n1: "Lindau", n2: "Kranichfeld" })[id] };
const de = (l: ChestLine) => bookLabel("de", l, names);

/**
 * Three and a half days of a village founded at the start of the walk: start 160 Mark (START_TALER), chest holds 1200,
 * daily tax 100 (receipts). No raid falls into the first days; the one wedding that does is read from weddingDates()
 * (the same source the walk reads). Every balance below is calculated by hand.
 */
const s = seed(T0, {
  decisions: [{ event: "journeyman", choice: "host", at: T0 + 1.7 * DAY, cost: 30 }, { event: "boundary", choice: "award", at: T0 + 1.71 * DAY, cost: -20 }],
  works: [{ partner: "n1", work: "bridge", cost: 40, at: T0 + 1.8 * DAY }],
  moves: [{ item: "herbs", x: 1, y: 1, at: T0 + 1.81 * DAY, cost: 10 }, { item: "herbs", x: 2, y: 2, at: T0 + 1.82 * DAY }],
} as Partial<Seed>);
const purchases = [
  buy(0.2, "backhaus", 100), buy(1.2, "stift:spital:1:r1", 50), buy(1.25, "stift:spital:1:k", 10), buy(1.26, "stift:spital:1", 0),
  buy(1.3, "spital1:r1", 60), buy(1.31, "spital1:k20261113", 20), buy(1.4, "cathedral1:r1", 30), buy(1.5, "nothilfe-f123", 80),
  buy(1.6, "ankauf:20261113", -45), buy(2.7, "healer", 300),
];
const gifts = [
  gift(0.3, "n1", "c", "gift", 25), gift(0.35, "n2", "c", "aid", 40), gift(0.4, "c", "n1", "gift", 25),
  gift(0.45, "c", "n1", "thanks", 0), gift(0.5, "n1", "c", "thanks", 0), gift(1.1, "c", "n2", "aid", 40),
];
const claims = [
  claim(0.1, "firstfield", 200), claim(1.9, "ref:n1", 50), claim(1.91, "visit:n2", 5), claim(1.92, "prince:1", 30), claim(1.93, "wonder:a", 100), claim(1.94, "market:3", 20),
  claim(2.5, "big", 1000), claim(2.6, "more", 50),
];
const receipts = { 1: 100, 2: 100, 3: 100 };
const now = T0 + 3.5 * DAY;
const book = chestBook(s, purchases, now, gifts, claims, T0, undefined, receipts);

// [label (de), kind, amount, booked, lost, balance after] — calculated by hand from start 160 and cap 1200
const EXPECT: [string, BookKind, number, number, number, number][] = [
  ["Anliegen erfüllt", "quest", 200, 200, 0, 360],
  ["Gemeindebackhaus", "build", -100, -100, 0, 260],
  ["Geschenk erhalten: Lindau", "giftIn", 25, 25, 0, 285],
  ["Nothilfe erhalten: Kranichfeld", "aidIn", 40, 40, 0, 325],
  ["Geschenk verschickt: Lindau", "giftOut", -25, -25, 0, 300],
  ["Tagessteuer", "tax", 100, 100, 0, 400],
  ["Nothilfe geleistet: Kranichfeld", "aidOut", -40, -40, 0, 360],
  ["Stiftung: Spital", "stift", -50, -50, 0, 310],
  ["Stiftung, Material vom Kontor: Spital", "stiftKontor", -10, -10, 0, 300],
  ["Rate: Spital: Krankensaal", "instalment", -60, -60, 0, 240],
  ["Material vom Kontor: Spital: Krankensaal", "kontor", -20, -20, 0, 220],
  ["Rate: Dom", "instalment", -30, -30, 0, 190],
  ["Zimmerleute-Nothilfe: Brandruine", "carpenters", -80, -80, 0, 110],
  ["Verkauf von Überschuss", "sale", 45, 45, 0, 155],
  ["Wegbegegnung: Der Geselle auf der Walz", "encounter", -30, -30, 0, 125],
  ["Wegbegegnung: Streit am Grenzstein", "encounter", 20, 20, 0, 145],
  ["Gemeinsames Bauwerk: Torhaus", "work", -40, -40, 0, 105],
  ["Bau versetzt: Kräuterhütte", "move", -10, -10, 0, 95],
  ["Geworbenes Dorf: Lindau", "referral", 50, 50, 0, 145],
  ["Besuch: Kranichfeld", "visit", 5, 5, 0, 150],
  ["Fürstenauftrag", "prince", 30, 30, 0, 180],
  ["Wunder entdeckt", "wonder", 100, 100, 0, 280],
  ["Markttag", "market", 20, 20, 0, 300],
  ["Tagessteuer", "tax", 100, 100, 0, 400],
  ["Mitgift", "dowry", 38, 38, 0, 438],
  ["Anliegen erfüllt", "quest", 1000, 762, 238, 1200], // room for 762 only: 238 lost
  ["Anliegen erfüllt", "quest", 50, 0, 50, 1200], // full chest: all 50 lost
  ["Heiler(in)", "build", -300, -300, 0, 900], // spending frees room, the lost money does not come back
  ["Tagessteuer", "tax", 100, 100, 0, 1000],
];

describe("chest book: three hand-calculated days with every booking kind", () => {
  it("the fixture's premises hold: start 160, cap 1200, one wedding and no raid in the window", () => {
    expect(book.start).toBe(160);
    expect(chestCap("c", purchases, now)).toBe(1200);
    expect(weddingDates(s, now).map((w) => w.dowry)).toEqual([38]);
    expect(raids(s, now)).toEqual([]);
  });
  it("lists exactly the hand-calculated lines: label, kind, amount, booked, lost, balance after", () => {
    expect(book.lines.map((l) => [de(l), bookKind(l).kind, l.amount, l.booked, l.lost, l.balance])).toEqual(EXPECT);
    expect(book.balance).toBe(1000);
  });
  it("ends on exactly what treasury() computes for the same inputs, at every moment of the window", () => {
    expect(treasury(s, purchases, now, gifts, claims, T0, undefined, receipts)).toBe(1000);
    for (let d = 0; d <= 3.5; d += 0.05) { const at = T0 + d * DAY; expect(chestBook(s, purchases, at, gifts, claims, T0, undefined, receipts).balance, `day ${d}`).toBe(treasury(s, purchases, at, gifts, claims, T0, undefined, receipts)); }
  });
  it("emergency aid is its own kind in both directions and never reads as a gift", () => {
    const aid = book.lines.filter((l) => l.src === "gift" && l.sub === "aid"), plain = book.lines.filter((l) => l.src === "gift" && l.sub === "gift");
    expect(aid.map((l) => bookKind(l).kind)).toEqual(["aidIn", "aidOut"]);
    expect(plain.map((l) => bookKind(l).kind)).toEqual(["giftIn", "giftOut"]);
    expect(aid.map((l) => l.amount)).toEqual([40, -40]);
    for (const lang of LANGS) {
      const k = CHEST_BOOK[lang].kinds;
      expect(new Set([k.giftIn, k.giftOut, k.aidIn, k.aidOut, k.carpenters]).size, lang).toBe(5);
    }
    // the same amount and direction with another stored kind is another booking kind
    expect(bookKind({ src: "gift", ref: "n1", sub: "aid", amount: 25 }).kind).toBe("aidIn");
    expect(bookKind({ src: "gift", ref: "n1", sub: "gift", amount: 40 }).kind).toBe("giftIn");
  });
  it("thank-you letters move no money: no line, and the balance is the same with and without them", () => {
    expect(gifts.filter((g) => g.kind === "thanks")).toHaveLength(2);
    expect(book.lines.filter((l) => l.src === "gift")).toHaveLength(4);
    expect(book.lines.some((l) => l.sub === "thanks")).toBe(false);
    const without = chestBook(s, purchases, now, gifts.filter((g) => g.kind !== "thanks"), claims, T0, undefined, receipts);
    expect(without.lines).toEqual(book.lines);
  });
  it("rows without money are no lines: the Stiftung marker (0 Mark) and a free move", () => {
    expect(book.lines.some((l) => l.ref === "stift:spital:1")).toBe(false);
    expect(book.lines.filter((l) => l.src === "move")).toHaveLength(1);
  });
  it("the balance after each booking follows from the one before it; several bookings on one day stay in order", () => {
    let bal = book.start;
    for (const l of book.lines) { bal += l.booked; expect(l.balance).toBe(bal); expect(l.booked + l.lost).toBe(l.amount); }
    const dayOf = (t: number) => T0 + Math.floor((t - T0) / DAY) * DAY, days = bookDays(book.lines, dayOf);
    expect(days.map((d) => [(d.day - T0) / DAY, d.lines.length, d.income, d.spent, d.lost])).toEqual([[3, 1, 100, 0, 0], [2, 5, 900, 300, 288], [1, 18, 370, 370, 0], [0, 5, 265, 125, 0]]);
    // newest first inside the day: each line's balance is the next (older) line's balance plus its own booking
    for (const d of days) for (let i = 0; i + 1 < d.lines.length; i++) expect(d.lines[i]!.balance).toBe(d.lines[i + 1]!.balance + d.lines[i]!.booked);
    expect(book.start + days.reduce((a, d) => a + d.income - d.spent, 0)).toBe(book.balance);
  });
  it("lost money: only credits lose, exactly what found no room below the cap, and totals name it", () => {
    expect(book.lines.filter((l) => l.lost > 0).map((l) => [l.amount, l.booked, l.lost])).toEqual([[1000, 762, 238], [50, 0, 50]]);
    expect(bookTotals(book.lines)).toEqual({ income: 1635, spent: 795, lost: 288 });
    expect(160 + 1635 - 795).toBe(1000);
    expect(bookRecent(book.lines, now, 1)).toEqual({ income: 100, spent: 300, lost: 50 });
  });
  it("filters keep every line's own amount, lost part and balance", () => {
    const dayOf = (t: number) => Math.floor(t / DAY) * DAY;
    const ins = bookDays(book.lines, dayOf, "in").flatMap((d) => d.lines), outs = bookDays(book.lines, dayOf, "out").flatMap((d) => d.lines);
    expect(ins.length + outs.length).toBe(book.lines.length);
    expect(ins.every((l) => l.amount > 0) && outs.every((l) => l.amount < 0)).toBe(true);
    for (const l of [...ins, ...outs]) expect(book.lines).toContain(l);
  });
});

describe("chest book: forty days with raids and weddings", () => {
  const v = seed(T0), end = T0 + 40 * DAY, rc: Record<number, number> = {}; for (let d = 1; d <= 40; d++) rc[d] = 60;
  const spend = [buy(10.5, "herbs", 400), buy(20.5, "backhaus", 700), buy(30.5, "healer", 900)];
  const b = chestBook(v, spend, end, [], [], T0, undefined, rc);
  it("every raid with a loss and every dowry of the sources appears once, at its time", () => {
    const rs = raids(v, end).filter((r) => r.loss > 0), ws = weddingDates(v, end).filter((w) => w.at > T0);
    expect(rs.length).toBeGreaterThan(0); expect(ws.length).toBeGreaterThan(0);
    expect(b.lines.filter((l) => l.src === "raid").map((l) => [l.t, l.amount])).toEqual(rs.map((r) => [r.at, -r.loss]));
    expect(b.lines.filter((l) => l.src === "dowry").map((l) => [l.t, l.amount])).toEqual(ws.map((w) => [w.at, w.dowry]));
    expect(b.lines.filter((l) => l.src === "tax")).toHaveLength(40);
  });
  it("a raid takes at most what is in the chest and never loses 'at the cap'", () => {
    let bal = b.start;
    for (const l of b.lines) {
      const cap = chestCap("c", spend, l.t);
      const want = l.src === "raid" ? -Math.min(-l.amount, bal) : l.amount > 0 ? Math.min(l.amount, Math.max(0, cap - bal)) : l.amount;
      expect(l.booked, `${l.src} at ${l.t}`).toBe(want);
      expect(l.lost).toBe(l.amount > 0 ? l.amount - want : 0);
      bal += want; expect(l.balance).toBe(bal);
    }
    expect(bal).toBe(b.balance);
    expect(b.balance).toBe(treasury(v, spend, end, [], [], T0, undefined, rc));
    expect(bookKind(b.lines.find((l) => l.src === "raid")!).kind).toBe("raid");
    expect(bookKind(b.lines.find((l) => l.src === "dowry")!).kind).toBe("dowry");
  });
});

describe("chest book: a village older than the walk", () => {
  const old = seed(T0 - 60 * DAY, { decisions: [{ event: "journeyman", choice: "host", at: T0 - 5 * DAY, cost: 30 }] } as Partial<Seed>);
  const pur = [buy(-20, "herbs", 90), buy(-0.001, "backhaus", 260), buy(0, "granary", 50), buy(2.2, "healer", 100)];
  const gf = [gift(-3, "n1", "c", "gift", 25), gift(1.1, "n1", "c", "aid", 40)];
  const cl = [claim(-10, "firstfield", 200), claim(1.5, "visit:n2", 5)];
  const end = T0 + 4 * DAY, rc: Record<number, number> = {}; for (let d = 1; d <= 70; d++) rc[d] = 50;
  const b = chestBook(old, pur, end, gf, cl, T0, undefined, rc);
  it("lists only bookings from the start of the walk on; everything earlier is in the opening balance", () => {
    expect(b.lines.every((l) => l.t >= T0 && l.t <= end)).toBe(true);
    const refs = b.lines.filter((l) => l.src !== "tax" && l.src !== "dowry" && l.src !== "raid").map((l) => `${l.src}:${l.ref}`);
    expect(refs).toEqual(["purchase:granary", "gift:n1", "claim:visit:n2", "purchase:healer"]);
    // the opening balance is what the earlier rules give at that instant from the earlier rows alone
    expect(b.start).toBe(chestBook(old, pur.slice(0, 2), T0, gf.slice(0, 1), cl.slice(0, 1), T0, undefined, rc).balance);
    expect(b.start).toBe(treasury(old, pur.slice(0, 2), T0 - 1, gf.slice(0, 1), cl.slice(0, 1), T0, undefined, rc));
  });
  it("ends on treasury() and adds up from the opening balance", () => {
    expect(b.balance).toBe(treasury(old, pur, end, gf, cl, T0, undefined, rc));
    expect(b.start + b.lines.reduce((a, l) => a + l.booked, 0)).toBe(b.balance);
  });
  it("before the walk starts there is nothing to list and the balance is still treasury()", () => {
    const pre = chestBook(old, pur, T0 - DAY, gf, cl, T0, undefined, rc);
    expect(pre.lines).toEqual([]);
    expect(pre.balance).toBe(treasury(old, pur, T0 - DAY, gf, cl, T0, undefined, rc));
  });
});

describe("chest book: kinds from the rows' own sources", () => {
  const k = (src: ChestLine["src"], ref: string, amount: number, sub?: string) => bookKind({ src, ref, amount, ...(sub === undefined ? {} : { sub }) });
  it("purchase rows are told apart by the game's own row rules, not by look-alike names", () => {
    expect(k("purchase", "spital1:r3", -5)).toEqual({ kind: "instalment", item: "spital1" });
    expect(k("purchase", "waage2:k20261201", -5)).toEqual({ kind: "kontor", item: "waage2" });
    expect(k("purchase", "opera3:r12", -5)).toEqual({ kind: "instalment", item: "opera3" });
    expect(k("purchase", "stift:waage:2:r4", -5)).toEqual({ kind: "stift", item: "waage" });
    expect(k("purchase", "stift:waage:2:k", -5)).toEqual({ kind: "stiftKontor", item: "waage" });
    expect(k("purchase", "ankauf:20261201", 45)).toEqual({ kind: "sale" });
    expect(k("purchase", "nothilfe-w1765000000000", -80)).toEqual({ kind: "carpenters", item: "w" });
    // not rows of those kinds: they stay the thing bought
    expect(k("purchase", "ankauf:2026", -5)).toEqual({ kind: "build", item: "ankauf:2026" });
    expect(k("purchase", "backhaus:r1", -5)).toEqual({ kind: "build", item: "backhaus:r1" });
    expect(k("purchase", "nothilfe-x1", -5)).toEqual({ kind: "build", item: "nothilfe-x1" });
    expect(k("purchase", "freimarkt2", -200)).toEqual({ kind: "build", item: "freimarkt2" });
    expect(k("purchase", "healer", 30)).toEqual({ kind: "refund", item: "healer" });
  });
  it("reward rows by their table's prefix; a partner village that is gone has no name", () => {
    expect(k("claim", "ref:n1", 50)).toEqual({ kind: "referral", item: "n1" });
    expect(k("claim", "ref:gone", 50)).toEqual({ kind: "referral", item: "" });
    expect(k("claim", "visit:gone", 5)).toEqual({ kind: "visit", item: "" });
    expect(k("claim", "prince:2", 5).kind).toBe("prince");
    expect(k("claim", "wonder:x", 5).kind).toBe("wonder");
    expect(k("claim", "market:12", 5).kind).toBe("market");
    expect(k("claim", "hamlet", 5).kind).toBe("quest");
    expect(bookLabel("de", { src: "gift", ref: "", sub: "aid", amount: -40 }, names)).toBe("Nothilfe geleistet");
    expect(bookLabel("de", { src: "claim", ref: "visit:gone", amount: 5 }, names)).toBe("Besuch");
  });
});

describe("chest book: texts in all eight languages", () => {
  const KINDS: BookKind[] = ["tax", "dowry", "raid", "build", "instalment", "kontor", "stift", "stiftKontor", "sale", "carpenters", "refund", "encounter", "work", "move", "giftIn", "giftOut", "aidIn", "aidOut", "referral", "visit", "prince", "wonder", "market", "quest"];
  it("every kind and every other text exists in every language; kinds are told apart", () => {
    expect(LANGS).toHaveLength(8);
    for (const lang of LANGS) {
      const t = CHEST_BOOK[lang];
      expect(Object.keys(t.kinds).sort(), lang).toEqual([...KINDS].sort());
      expect(new Set(Object.values(t.kinds)).size, lang).toBe(KINDS.length);
      for (const v of [t.title, t.week, t.income, t.spent, t.lost, t.all, t.older, t.empty, t.wait, t.start, t.after, t.lostPart("5"), t.note("1.1."), t.differs("1", "2"), t.balance("7"), ...Object.values(t.kinds)]) expect(v.trim().length, lang).toBeGreaterThan(0);
      expect(t.note("12.11.")).toContain("12.11.");
      expect(t.differs("111", "222")).toContain("111"); expect(t.differs("111", "222")).toContain("222");
      expect(t.lostPart("444")).toContain("444"); expect(t.balance("555")).toContain("555");
    }
  });
  it("every line of the hand-calculated book has a full label in every language, never a raw row id", () => {
    for (const lang of LANGS) for (const l of book.lines) {
      const label = bookLabel(lang, l, names), kind = bookKind(l).kind;
      expect(label.startsWith(CHEST_BOOK[lang].kinds[kind]) || kind === "build", `${lang} ${l.ref}`).toBe(true);
      if (/[:0-9-]/.test(l.ref) && l.src !== "claim") expect(label, `${lang} ${l.ref}`).not.toContain(l.ref);
      if (["build", "instalment", "kontor", "stift", "stiftKontor", "carpenters", "encounter", "work", "move", "giftIn", "giftOut", "aidIn", "aidOut", "referral", "visit"].includes(kind)) expect(label.length, `${lang} ${kind} ${l.ref}`).toBeGreaterThan(CHEST_BOOK[lang].kinds[kind].length - (kind === "build" ? 99 : 0));
    }
  });
  it("every purchasable thing has a name in every language", async () => {
    const { ITEMS, MONUMENT_PRICE, CHEST_STEPS, TITLE_STEPS } = await import("./economy");
    const { CIVIC_STAGES } = await import("./civic");
    const { AUSBAU_STEPS } = await import("./ausbau");
    const { FOUNTAIN_STEPS } = await import("./civic-fountain");
    const ids = [...Object.keys(ITEMS), ...Object.keys(MONUMENT_PRICE), ...CHEST_STEPS, ...TITLE_STEPS, "rank2", "rank3", ...CIVIC_STAGES, ...Object.values(AUSBAU_STEPS).flat(), ...FOUNTAIN_STEPS, "steingrube", "freimarkt1", "bauhuette1"];
    expect(ids.length).toBeGreaterThan(60);
    for (const lang of LANGS) for (const id of ids) expect(bookItemName(lang, id).length, `${lang} ${id}`).toBeGreaterThan(1);
    expect(bookItemName("de", "no-such-thing")).toBe("");
    expect(bookLabel("de", { src: "purchase", ref: "no-such-thing", amount: -5 })).toBe("Kauf");
  });
});
