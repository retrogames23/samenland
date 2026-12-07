// The main guard (scripts/main-guard.cjs, .github/workflows/main-guard.yml, docs/main-guard.md) against real git
// repositories built in a temporary folder. No network: the two lookups the guard makes at GitHub (is this commit the
// merge commit of a merged pull request? whom does GitHub attribute it to?) are stand-ins here.
//   E  allowed: a pull request merge; Lovable's migration run (file, snapshot, journal), also several in one push
//   W  the one exception: generated types changed directly — allowed, reported as a warning
//   V  violations: every other direct change, mixed pushes, several commits, deletions, renames, existing migrations
//      and snapshots, the journal, the guard's own files, the identity, force pushes
//   S  the guard never passes because it could not look; the report; the workflow file
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

type Api = { author: string | null; committer: string | null; verified: boolean };
type Result = {
  violations: string[];
  warnings: string[];
  commits: { sha: string; via: string; files: string[]; problems: string[] }[];
};
type Opts = {
  cwd: string;
  before: string;
  after: string;
  forced?: boolean;
  mergedPr: (sha: string) => Promise<number | null>;
  apiCommit: (sha: string) => Promise<Api | null>;
};
const guard = createRequire(import.meta.url)(join(process.cwd(), "scripts/main-guard.cjs")) as {
  judge: (o: Opts) => Promise<Result>;
  judgeSafely: (o: Opts) => Promise<Result>;
  report: (p: { before: string; after: string }, r: Result, who?: string) => string;
  main: (
    env: Record<string, string | undefined>,
    opts?: { since?: number; now?: number },
  ) => Promise<boolean>;
  GUARD_SINCE: number;
  GUARD_FILES: string[];
};

const BOT = {
  name: "gpt-engineer-app[bot]",
  email: "159125892+gpt-engineer-app[bot]@users.noreply.github.com",
};
const HUMAN = { name: "Jemand", email: "jemand@example.com" };
const ZERO = "0".repeat(40);
const JOURNAL = "drizzle/migrations/meta/_journal.json";
const TYPES = "src/integrations/supabase/types.ts";
type Entry = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
const entry = (idx: number, name: string, when = 1000 + idx): Entry => ({
  idx,
  version: "7",
  when,
  tag: `${String(idx).padStart(4, "0")}_${name}`,
  breakpoints: true,
});
const journal = (entries: Entry[]) =>
  JSON.stringify({ version: "7", dialect: "postgresql", entries }, null, 2) + "\n";
const BASE = [entry(0, "start"), entry(1, "zwei"), entry(2, "drei")];
const sql = (e: Entry) => `drizzle/migrations/${e.tag}.sql`;
const snap = (idx: number) =>
  `drizzle/migrations/meta/${String(idx).padStart(4, "0")}_snapshot.json`;

describe("Main Guard (echte Git-Repositorys, ohne Netz)", () => {
  let dir = "",
    base = "";
  const merged = new Map<string, number>();
  const attributed = new Map<string, Api>();
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, encoding: "utf8" }).trim();
  /** Writes (string) or deletes (null) files and commits them; returns the commit. */
  const commit = (
    files: Record<string, string | null>,
    who = BOT,
    committer = who,
    message = "x",
  ) => {
    for (const [p, text] of Object.entries(files)) {
      if (text === null) git("rm", "-q", p);
      else {
        mkdirSync(dirname(join(dir, p)), { recursive: true });
        writeFileSync(join(dir, p), text);
      }
    }
    git("add", "-A");
    execFileSync("git", ["commit", "-q", "--allow-empty", "-m", message], {
      cwd: dir,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: who.name,
        GIT_AUTHOR_EMAIL: who.email,
        GIT_COMMITTER_NAME: committer.name,
        GIT_COMMITTER_EMAIL: committer.email,
      },
    });
    return git("rev-parse", "HEAD");
  };
  const reset = () => git("checkout", "-q", "--detach", base);
  /** Lovable's run for migration `idx`: the file, its snapshot, the journal entry. */
  const run = (idx: number, name: string, prev: Entry[] = BASE) => {
    const e = entry(idx, name);
    return { [sql(e)]: "SELECT 1;", [snap(idx)]: "{}\n", [JOURNAL]: journal([...prev, e]) };
  };
  const login = (email: string) =>
    /gpt-engineer-app\[bot\]@users\.noreply\.github\.com$/.test(email)
      ? "lovable-dev[bot]"
      : "jemand";
  const judge = (before: string, after: string, forced = false) =>
    guard.judge({
      cwd: dir,
      before,
      after,
      forced,
      mergedPr: async (sha) => merged.get(sha) ?? null,
      apiCommit: async (sha) => {
        if (attributed.has(sha)) return attributed.get(sha)!;
        const [ae, ce] = git("show", "-s", "--format=%ae%x00%ce", sha).split("\0");
        return { author: login(ae!), committer: login(ce!), verified: false };
      },
    });
  /** One direct commit on top of the base state, judged as its own push. */
  const direct = async (files: Record<string, string | null>, who = BOT, committer = who) => {
    reset();
    const c = commit(files, who, committer);
    return judge(base, c);
  };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "main-guard-"));
    git("init", "-q", "-b", "main");
    git("config", "commit.gpgsign", "false");
    const files: Record<string, string> = {
      [JOURNAL]: journal(BASE),
      [TYPES]: "export type Database = {};\n",
      "src/game/world.ts": "export const MAP = 1024;\n",
      "README.md": "# x\n",
      ".github/workflows/main-guard.yml": "name: Main Guard\n",
      ".github/workflows/tests.yml": "name: Tests\n",
      "scripts/main-guard.cjs": "// guard\n",
    };
    for (const e of BASE) {
      files[sql(e)] = "SELECT 1;";
      files[snap(e.idx)] = "{}\n";
    }
    base = commit(files, HUMAN);
  });
  afterAll(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  // ---------------------------------------------------------------- E allowed ----------------------------------------------------------------
  it("E1 a pull request merge is allowed, whatever it changes — recognised by the merge commit GitHub names for a merged pull request, not by who pushed", async () => {
    reset();
    git("checkout", "-q", "-b", "feature-e1");
    commit(
      {
        "src/game/world.ts": "export const MAP = 2048;\n",
        ".github/workflows/tests.yml": "name: T\n",
      },
      HUMAN,
    );
    commit({ "README.md": "# y\n" }, HUMAN);
    const tip = git("rev-parse", "HEAD");
    git("checkout", "-q", "--detach", base);
    execFileSync("git", ["merge", "-q", "--no-ff", "-m", "Merge pull request #7", tip], {
      cwd: dir,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "S",
        GIT_AUTHOR_EMAIL: "s@example.com",
        GIT_COMMITTER_NAME: "GitHub",
        GIT_COMMITTER_EMAIL: "noreply@github.com",
      },
    });
    const m = git("rev-parse", "HEAD");
    merged.set(m, 7);
    const r = await judge(base, m);
    expect(r.violations).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.commits.map((c) => c.via)).toEqual(["PR #7"]); // one first-parent commit: the merge; the branch commits are its content
    // the very same merge commit pushed by hand, without a merged pull request behind it, is a direct push of everything in it
    merged.delete(m);
    const d = await judge(base, m);
    expect(d.commits[0]!.via).toBe("Direktpush");
    expect(d.violations.join("\n")).toMatch(/unzulässig geändert: src\/game\/world\.ts/);
    expect(d.violations.join("\n")).toMatch(
      /Workflow-Bereich geändert: \.github\/workflows\/tests\.yml/,
    );
    expect(d.violations.join("\n")).toMatch(/Direktpush nicht vom Lovable-Bot/);
  });
  it("E2 Lovable's migration run — new file, new snapshot, journal entry appended — is allowed", async () => {
    const r = await direct(run(3, "apply_drei"));
    expect(r.violations).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.commits[0]!.files.sort()).toEqual(
      [`A ${snap(3)}`, "A drizzle/migrations/0003_apply_drei.sql", `M ${JOURNAL}`].sort(),
    );
  });
  it("E3 several commits in one push, each a correct run, are allowed; so are two migrations in one commit", async () => {
    reset();
    const a = commit(run(3, "fach"));
    const b = commit(run(4, "apply_fach", [...BASE, entry(3, "fach")]));
    expect((await judge(base, b)).violations).toEqual([]);
    expect((await judge(base, b)).commits.map((c) => c.sha)).toEqual([a, b]);
    const e3 = entry(3, "eins"),
      e4 = entry(4, "zwei_b");
    const both = await direct({
      [sql(e3)]: "SELECT 1;",
      [snap(3)]: "{}\n",
      [sql(e4)]: "SELECT 1;",
      [snap(4)]: "{}\n",
      [JOURNAL]: journal([...BASE, e3, e4]),
    });
    expect(both.violations).toEqual([]);
  });

  // ---------------------------------------------------------------- W the exception ----------------------------------------------------------------
  it("W1 generated types changed directly: allowed, and reported as a warning — alone and together with a migration run", async () => {
    const alone = await direct({ [TYPES]: "export type Database = { a: 1 };\n" });
    expect(alone.violations).toEqual([]);
    expect(alone.warnings).toHaveLength(1);
    expect(alone.warnings[0]).toMatch(
      /src\/integrations\/supabase\/types\.ts wurde direkt geändert \(zugelassene Ausnahme\)/,
    );
    const withRun = await direct({
      ...run(3, "apply_drei"),
      [TYPES]: "export type Database = { b: 2 };\n",
    });
    expect(withRun.violations).toEqual([]);
    expect(withRun.warnings).toHaveLength(1);
  });
  it("W2 the exception is narrow: only a CHANGE of exactly that file — deleting it, a new file beside it or another generated file is a violation", async () => {
    expect((await direct({ [TYPES]: null })).violations.join("\n")).toMatch(
      /unzulässig gelöscht: src\/integrations\/supabase\/types\.ts/,
    );
    expect(
      (await direct({ "src/integrations/supabase/types2.ts": "x\n" })).violations.join("\n"),
    ).toMatch(/unzulässig angelegt: src\/integrations\/supabase\/types2\.ts/);
    expect(
      (await direct({ "src/integrations/supabase/client.ts": "x\n" })).violations.join("\n"),
    ).toMatch(/unzulässig angelegt/);
    // and the bot identity is required for it as for everything else
    expect(
      (await direct({ [TYPES]: "export type Database = { c: 3 };\n" }, HUMAN)).violations.join(
        "\n",
      ),
    ).toMatch(/Direktpush nicht vom Lovable-Bot/);
  });

  // ---------------------------------------------------------------- V violations ----------------------------------------------------------------
  it("V1 a direct change of game code, documentation, dependencies or configuration is a violation", async () => {
    for (const [path, text] of [
      ["src/game/world.ts", "export const MAP = 1;\n"],
      ["README.md", "# z\n"],
      ["package.json", "{}\n"],
      [".env", "A=1\n"],
      ["docs/neu.md", "x\n"],
    ] as const) {
      const r = await direct({ [path]: text });
      expect(r.violations.join("\n"), path).toMatch(
        new RegExp(`unzulässig (geändert|angelegt): ${path.replace(/\./g, "\\.")}`),
      );
    }
  });
  it("V2 a mixed push fails: a correct migration run with one forbidden file in the same commit", async () => {
    const r = await direct({
      ...run(3, "apply_drei"),
      "src/game/world.ts": "export const MAP = 3;\n",
    });
    expect(r.violations).toEqual([
      expect.stringMatching(/unzulässig geändert: src\/game\/world\.ts/),
    ]);
  });
  it("V3 several commits in one push: one forbidden commit among correct ones fails the push, and the report names that commit", async () => {
    reset();
    commit(run(3, "gut"));
    const bad = commit({ "README.md": "# schlecht\n" });
    const last = commit(run(4, "apply_gut", [...BASE, entry(3, "gut")]));
    const r = await judge(base, last);
    expect(r.commits).toHaveLength(3);
    expect(r.violations).toEqual([`${bad.slice(0, 7)}: unzulässig geändert: README.md`]);
    // a forbidden change that a later commit of the same push takes back is still found: every commit is judged
    reset();
    const c1 = commit({ "src/game/world.ts": "export const MAP = 9;\n" });
    const c2 = commit({ "src/game/world.ts": "export const MAP = 1024;\n" });
    expect(git("diff", "--name-only", base, c2)).toBe("");
    const back = await judge(base, c2);
    expect(back.violations.map((v) => v.slice(0, 7)).sort()).toEqual(
      [c1.slice(0, 7), c2.slice(0, 7)].sort(),
    );
  });
  it("V4 an existing migration or snapshot must not be changed, deleted or renamed", async () => {
    expect((await direct({ [sql(BASE[1]!)]: "SELECT 2;" })).violations.join("\n")).toMatch(
      /bestehende Migration geändert: drizzle\/migrations\/0001_zwei\.sql/,
    );
    expect((await direct({ [sql(BASE[1]!)]: null })).violations.join("\n")).toMatch(
      /bestehende Migration gelöscht: drizzle\/migrations\/0001_zwei\.sql/,
    );
    expect((await direct({ [snap(1)]: '{"x":1}\n' })).violations.join("\n")).toMatch(
      /bestehender Snapshot geändert: drizzle\/migrations\/meta\/0001_snapshot\.json/,
    );
    expect((await direct({ [snap(1)]: null })).violations.join("\n")).toMatch(
      /bestehender Snapshot gelöscht/,
    );
    // a rename is a deletion plus an addition: the old path is reported, and the new file has no journal entry
    reset();
    git("mv", sql(BASE[1]!), "drizzle/migrations/0001_umbenannt.sql");
    const c = commit({});
    const r = await judge(base, c);
    expect(r.violations.join("\n")).toMatch(
      /bestehende Migration gelöscht: drizzle\/migrations\/0001_zwei\.sql/,
    );
    expect(r.violations.join("\n")).toMatch(/Migrationsdatei oder Snapshot ohne Journaländerung/);
    // a rename together with a journal that points to the new name: an old entry was changed
    reset();
    git("mv", sql(BASE[1]!), "drizzle/migrations/0001_umbenannt.sql");
    const c2 = commit({ [JOURNAL]: journal([BASE[0]!, entry(1, "umbenannt"), BASE[2]!]) });
    expect((await judge(base, c2)).violations.join("\n")).toMatch(
      /Journal: bestehender Eintrag 1 \(0001_zwei\) wurde verändert/,
    );
  });
  it("V5 the journal: only appended, consecutive, later entries that match the files added in the same commit", async () => {
    const e3 = entry(3, "neu");
    const files = (j: Entry[], extra: Record<string, string | null> = {}) => ({
      [sql(e3)]: "SELECT 1;",
      [snap(3)]: "{}\n",
      [JOURNAL]: journal(j),
      ...extra,
    });
    const cases: [string, Record<string, string | null>, RegExp][] = [
      [
        "old entry changed",
        files([BASE[0]!, { ...BASE[1]!, when: 5 }, BASE[2]!, e3]),
        /bestehender Eintrag 1 \(0001_zwei\) wurde verändert/,
      ],
      [
        "old entry removed",
        files([BASE[0]!, BASE[1]!, e3]),
        /bestehender Eintrag 2 \(0002_drei\) wurde verändert|bestehende Einträge wurden entfernt|keinen neuen Eintrag/,
      ],
      [
        "order changed",
        files([BASE[1]!, BASE[0]!, BASE[2]!, e3]),
        /bestehender Eintrag 0 \(0000_start\) wurde verändert/,
      ],
      ["journal emptied", { [JOURNAL]: journal([]) }, /3 bestehende Einträge wurden entfernt/],
      [
        "idx gap",
        {
          [sql(entry(4, "neu"))]: "SELECT 1;",
          [snap(4)]: "{}\n",
          [JOURNAL]: journal([...BASE, entry(4, "neu")]),
        },
        /hat idx 4, erwartet 3/,
      ],
      [
        "when not later",
        files([...BASE, { ...e3, when: BASE[2]!.when }]),
        /hat kein späteres when/,
      ],
      [
        "tag and idx differ",
        {
          "drizzle/migrations/0009_neu.sql": "SELECT 1;",
          [snap(3)]: "{}\n",
          [JOURNAL]: journal([...BASE, { ...e3, tag: "0009_neu" }]),
        },
        /Tag 0009_neu passt nicht zu idx 3/,
      ],
      [
        "entry without file",
        { [snap(3)]: "{}\n", [JOURNAL]: journal([...BASE, e3]) },
        /zu 0003_neu wurde in diesem Commit keine Migrationsdatei angelegt/,
      ],
      [
        "entry without snapshot",
        { [sql(e3)]: "SELECT 1;", [JOURNAL]: journal([...BASE, e3]) },
        /zu 0003_neu wurde in diesem Commit kein Snapshot angelegt/,
      ],
      [
        "file without entry",
        files([...BASE, e3], { "drizzle/migrations/0004_extra.sql": "SELECT 1;" }),
        /Migrationsdatei drizzle\/migrations\/0004_extra\.sql ohne Journaleintrag/,
      ],
      [
        "snapshot without entry",
        files([...BASE, e3], { [snap(7)]: "{}\n" }),
        /Snapshot drizzle\/migrations\/meta\/0007_snapshot\.json ohne Journaleintrag/,
      ],
      [
        "journal touched without a new entry",
        {
          [JOURNAL]: journal(BASE).replace(
            '"version": "7",\n  "dialect"',
            '"version": "8",\n  "dialect"',
          ),
        },
        /Journal hat keinen neuen Eintrag/,
      ],
      [
        "journal not readable",
        { [sql(e3)]: "SELECT 1;", [snap(3)]: "{}\n", [JOURNAL]: "{ kaputt" },
        /Journal nicht lesbar/,
      ],
      [
        "files without journal",
        { [sql(e3)]: "SELECT 1;", [snap(3)]: "{}\n" },
        /Migrationsdatei oder Snapshot ohne Journaländerung/,
      ],
      ["journal deleted", { [JOURNAL]: null }, /Journal gelöscht/],
    ];
    for (const [name, f, re] of cases)
      expect((await direct(f)).violations.join("\n"), name).toMatch(re);
    // names outside the pattern are not migration files at all
    expect(
      (await direct({ "drizzle/migrations/neu.sql": "SELECT 1;" })).violations.join("\n"),
    ).toMatch(/unzulässig angelegt: drizzle\/migrations\/neu\.sql/);
    expect(
      (await direct({ "drizzle/migrations/0003_Neu.SQL": "SELECT 1;" })).violations.join("\n"),
    ).toMatch(/unzulässig angelegt/);
    expect(
      (await direct({ "drizzle/migrations/sub/0003_neu.sql": "SELECT 1;" })).violations.join("\n"),
    ).toMatch(/unzulässig angelegt/);
    expect((await direct({ "drizzle/schema.ts": "x\n" })).violations.join("\n")).toMatch(
      /unzulässig angelegt/,
    );
  });
  it("V6 the guard's own files and every workflow file: a direct change, deletion or addition is a violation and named as such", async () => {
    expect(guard.GUARD_FILES).toEqual([
      ".github/workflows/main-guard.yml",
      "scripts/main-guard.cjs",
    ]);
    expect(
      (await direct({ ".github/workflows/main-guard.yml": "name: aus\n" })).violations.join("\n"),
    ).toMatch(/Guard-Datei geändert: \.github\/workflows\/main-guard\.yml/);
    expect(
      (await direct({ ".github/workflows/main-guard.yml": null })).violations.join("\n"),
    ).toMatch(/Guard-Datei gelöscht: \.github\/workflows\/main-guard\.yml/);
    expect((await direct({ "scripts/main-guard.cjs": "// leer\n" })).violations.join("\n")).toMatch(
      /Guard-Datei geändert: scripts\/main-guard\.cjs/,
    );
    expect(
      (await direct({ ".github/workflows/tests.yml": "name: x\n" })).violations.join("\n"),
    ).toMatch(/Workflow-Bereich geändert: \.github\/workflows\/tests\.yml/);
    expect(
      (await direct({ ".github/workflows/neu.yml": "name: x\n" })).violations.join("\n"),
    ).toMatch(/Workflow-Bereich angelegt: \.github\/workflows\/neu\.yml/);
    // hidden in an otherwise correct run
    const r = await direct({ ...run(3, "apply_drei"), "scripts/main-guard.cjs": "// leer\n" });
    expect(r.violations).toEqual([
      expect.stringMatching(/Guard-Datei geändert: scripts\/main-guard\.cjs/),
    ]);
  });
  it("V7 identity: author AND committer must be the Lovable bot, by the address in the commit and by GitHub's attribution — allowed paths alone are not enough", async () => {
    expect((await direct(run(3, "apply_drei"), HUMAN)).violations).toEqual([
      expect.stringMatching(/Direktpush nicht vom Lovable-Bot: Autor Jemand/),
    ]);
    expect((await direct(run(3, "apply_drei"), BOT, HUMAN)).violations).toEqual([
      expect.stringMatching(/Committer Jemand <jemand@example\.com>/),
    ]);
    expect((await direct(run(3, "apply_drei"), HUMAN, BOT)).violations).toEqual([
      expect.stringMatching(/Autor Jemand <jemand@example\.com>/),
    ]);
    // the right address in the commit, but GitHub attributes the commit to someone else — or to nobody
    reset();
    const c = commit(run(3, "apply_drei"));
    attributed.set(c, { author: "jemand", committer: "lovable-dev[bot]", verified: false });
    expect((await judge(base, c)).violations).toEqual([
      expect.stringMatching(/GitHub: Autor jemand, Committer lovable-dev\[bot\]/),
    ]);
    attributed.set(c, { author: null, committer: null, verified: false });
    expect((await judge(base, c)).violations).toEqual([
      expect.stringMatching(/Direktpush nicht vom Lovable-Bot/),
    ]);
    attributed.delete(c);
    expect((await judge(base, c)).violations).toEqual([]);
    // a similar-looking address does not count
    const near = {
      name: BOT.name,
      email: "gpt-engineer-app[bot]@users.noreply.github.com.example.org",
    };
    expect((await direct(run(3, "apply_drei"), near)).violations.join("\n")).toMatch(
      /Direktpush nicht vom Lovable-Bot/,
    );
  });
  it("V8 a force push, a deleted and a newly created main are violations; so is an empty direct commit", async () => {
    reset();
    const a = commit(run(3, "eins"));
    reset();
    const b = commit(run(3, "zwei_b"));
    const forced = await judge(a, b, true);
    expect(forced.violations[0]).toMatch(/^Force-Push: .* ist kein Vorgänger von /);
    expect((await judge(a, b, false)).violations[0]).toMatch(/^Force-Push/); // recognised from the history, not only from the event's flag
    expect((await judge(base, ZERO)).violations).toEqual(["main wurde gelöscht"]);
    expect((await judge(ZERO, base)).violations).toEqual([
      expect.stringMatching(/main wurde neu angelegt/),
    ]);
    expect((await direct({})).violations).toEqual([expect.stringMatching(/leerer Direktcommit/)]);
    expect((await judge(base, base)).violations).toEqual(["Push ohne neuen Commit"]);
  });

  // ---------------------------------------------------------------- S safety and report ----------------------------------------------------------------
  it("S1 the guard never passes because it could not look: a failing lookup or an unknown commit is a violation", async () => {
    reset();
    const c = commit(run(3, "apply_drei"));
    const boom = await guard.judgeSafely({
      cwd: dir,
      before: base,
      after: c,
      mergedPr: async () => {
        throw new Error("GET /pulls: 503");
      },
      apiCommit: async () => null,
    });
    expect(boom.violations).toEqual(["Der Guard konnte den Push nicht prüfen: GET /pulls: 503"]);
    const boom2 = await guard.judgeSafely({
      cwd: dir,
      before: base,
      after: c,
      mergedPr: async () => null,
      apiCommit: async () => {
        throw new Error("GET /commits: 500");
      },
    });
    expect(boom2.violations).toEqual(["Der Guard konnte den Push nicht prüfen: GET /commits: 500"]);
    const unknown = await guard.judgeSafely({
      cwd: dir,
      before: base,
      after: "1".repeat(40),
      mergedPr: async () => null,
      apiCommit: async () => null,
    });
    expect(unknown.violations.length).toBeGreaterThan(0);
  });
  it("S2 the report names every commit, its way onto main, its files and the finding", async () => {
    reset();
    const good = commit(run(3, "gut"));
    const bad = commit({ "README.md": "# r\n", [TYPES]: "export type Database = { r: 1 };\n" });
    const r = await judge(base, bad);
    const text = guard.report({ before: base, after: bad }, r, "github.actor=x");
    expect(text).toContain(`## Main Guard: ${base.slice(0, 7)}..${bad.slice(0, 7)}`);
    expect(text).toContain(`| ${good.slice(0, 7)} | Direktpush |`);
    expect(text).toContain("in Ordnung");
    expect(text).toContain("unzulässig geändert: README.md");
    expect(text).toContain("- WARNUNG:");
    expect(text).toContain("**1 Verstoß/Verstöße:**");
    expect(text).toContain("macht ihn nicht rückgängig");
    expect(guard.report({ before: base, after: good }, await judge(base, good))).toContain(
      "**Kein Verstoß.**",
    );
  });
  // ---- the workflow's entry point, with GitHub's API replaced by a stand-in over the same repository ----
  type Body = { title: string; body: string; assignees: string[] };
  type Call = { method: string; path: string; body?: Body | undefined };
  /** GitHub's API over the test repository. `activity` is the list of main's activity (newest first) or its pages. */
  const api = (o: {
    activity?: unknown;
    pages?: unknown[][];
    issues?: string[];
    down?: RegExp;
  }) => {
    const calls: Call[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: { method?: string; body?: string }) => {
      const path = url.replace("https://api.github.com", "");
      const method = init?.method ?? "GET";
      calls.push({ method, path, ...(init?.body ? { body: JSON.parse(init.body) as Body } : {}) });
      const res = (status: number, body: unknown, link = "") => ({
        ok: status < 300,
        status,
        json: async () => body,
        headers: { get: (h: string) => (h.toLowerCase() === "link" ? link : null) },
      });
      if (o.down?.test(path)) return res(503, {});
      if (method === "POST") return res(201, { html_url: "https://example.invalid/1" });
      if (path.includes("/activity")) {
        if (!o.pages) return res(200, o.activity ?? []);
        const n = Number(/[?&]page=(\d+)/.exec(path)?.[1] ?? 1);
        const next =
          n < o.pages.length
            ? `<https://api.github.com/repos/o/r/activity?ref=refs/heads/main&page=${n + 1}>; rel="next"`
            : "";
        return res(200, o.pages[n - 1] ?? [], next);
      }
      if (path.includes("/issues"))
        return res(
          200,
          (o.issues ?? []).map((title) => ({ title })),
        );
      const m = /\/commits\/([0-9a-f]{40})(\/pulls)?/.exec(path)!;
      if (m[2])
        return res(
          200,
          merged.has(m[1]!)
            ? [
                {
                  number: merged.get(m[1]!),
                  merged_at: "x",
                  merge_commit_sha: m[1],
                  base: { ref: "main", repo: { full_name: "o/r" } },
                },
              ]
            : [],
        );
      const [ae, ce] = git("show", "-s", "--format=%ae%x00%ce", m[1]!).split("\0");
      return res(200, {
        author: { login: login(ae!) },
        committer: { login: login(ce!) },
        commit: { verification: { verified: false } },
      });
    });
    return calls;
  };
  const env = (more: Record<string, string>) => ({
    REPO: "o/r",
    GITHUB_TOKEN: "t",
    GUARD_CWD: dir,
    GUARD_PR_WAIT_MS: "1",
    RUN_URL: "https://example.invalid/run",
    ...more,
  });
  afterEach(() => vi.unstubAllGlobals());

  it("S4 a push run: green for a correct run; red with ONE issue assigned to the owner for a violation; red without a second issue when it is already reported; red when GitHub cannot be asked", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      reset();
      const good = commit(run(3, "apply_drei"));
      let calls = api({});
      expect(
        await guard.main(env({ EVENT_NAME: "push", BEFORE: base, AFTER: good, FORCED: "false" })),
      ).toBe(false);
      expect(calls.filter((c) => c.method === "POST")).toEqual([]);
      // a direct commit is asked for three times before it counts as a direct push (a fresh merge may not be known yet)
      expect(
        calls.filter((c) => c.path.endsWith(`/commits/${good}/pulls?per_page=100`)),
      ).toHaveLength(3);

      reset();
      const bad = commit({ "README.md": "# s4\n" });
      calls = api({});
      expect(
        await guard.main(env({ EVENT_NAME: "push", BEFORE: base, AFTER: bad, FORCED: "false" })),
      ).toBe(true);
      const posts = calls.filter((c) => c.method === "POST");
      expect(posts).toHaveLength(1);
      expect(posts[0]!.path).toBe("/repos/o/r/issues");
      expect(posts[0]!.body!.title).toBe(
        `Main Guard: unzulässiger Push auf main (${bad.slice(0, 7)})`,
      );
      expect(posts[0]!.body!.assignees).toEqual(["o"]);
      expect(posts[0]!.body!.body).toContain("unzulässig geändert: README.md");
      expect(log.mock.calls.flat().join("\n")).toContain(
        "::error title=Main Guard – unzulässiger Push auf main::",
      );

      calls = api({ issues: [`Main Guard: unzulässiger Push auf main (${bad.slice(0, 7)})`] });
      expect(
        await guard.main(env({ EVENT_NAME: "push", BEFORE: base, AFTER: bad, FORCED: "false" })),
      ).toBe(true);
      expect(calls.filter((c) => c.method === "POST")).toEqual([]);

      api({ down: /\/commits\// });
      expect(
        await guard.main(env({ EVENT_NAME: "push", BEFORE: base, AFTER: good, FORCED: "false" })),
      ).toBe(true);
      // the warning for the allowed exception is written as a workflow warning
      reset();
      const types = commit({ [TYPES]: "export type Database = { s4: 1 };\n" });
      api({});
      log.mockClear();
      expect(
        await guard.main(env({ EVENT_NAME: "push", BEFORE: base, AFTER: types, FORCED: "false" })),
      ).toBe(false);
      expect(log.mock.calls.flat().join("\n")).toContain("::warning title=Main Guard – WARNUNG::");
    } finally {
      log.mockRestore();
    }
  });
  // ---- the follow-up run (schedule / by hand). Whether a push belongs to the time before the guard is decided by WHEN
  // it happened, never by what its commits contain: a force push can put any old commit before or after it. ----
  const SINCE = Date.parse("2026-01-10T00:00:00Z"),
    NOW = SINCE + 24 * 3600e3;
  const at = (minutes: number) => new Date(SINCE + minutes * 60e3).toISOString();
  const act = (type: string, before: string, after: string, minutes: number) => ({
    activity_type: type,
    before,
    after,
    timestamp: at(minutes),
    ref: "refs/heads/main",
    actor: { login: "retrogames23" },
  });
  const followUp = (o: Parameters<typeof api>[0], more: Record<string, string> = {}) => {
    const calls = api(o);
    return guard
      .main(env({ EVENT_NAME: "schedule", AUDIT_HOURS: "72", ...more }), { since: SINCE, now: NOW })
      .then((failed) => ({
        failed,
        issues: calls.filter((c) => c.method === "POST").map((c) => c.body!.title),
        bodies: calls.filter((c) => c.method === "POST").map((c) => c.body!.body),
        calls,
      }));
  };
  const issue = (sha: string) => `Main Guard: unzulässiger Push auf main (${sha.slice(0, 7)})`;
  /** An old commit from before the guard existed: the same tree as `base` without the guard's files. */
  const oldCommit = () => {
    reset();
    return commit(
      { ".github/workflows/main-guard.yml": null, "scripts/main-guard.cjs": null },
      HUMAN,
      HUMAN,
      "alter Stand ohne Guard",
    );
  };
  const quiet = async <T>(body: (out: () => string) => Promise<T>) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      return await body(() => log.mock.calls.flat().join("\n"));
    } finally {
      log.mockRestore();
    }
  };

  it("N1 follow-up run: a normal allowed push after the guard's introduction is judged and passes — and the fixed instant of the introduction is what the script uses by default", async () => {
    expect(new Date(guard.GUARD_SINCE).toISOString()).toBe("2026-12-07T14:00:00.000Z");
    await quiet(async (out) => {
      reset();
      const good = commit(run(3, "apply_drei"));
      const r = await followUp({ activity: [act("push", base, good, 10)] });
      expect(r).toMatchObject({ failed: false, issues: [] });
      expect(out()).toContain(
        "1 Aktivitäten auf main zu beurteilen, 0 aus der Zeit vor dem Guard ausgelassen, 0 älter als der Prüfzeitraum.",
      );
      expect(out()).toContain("Nachlauf: kein neuer Verstoß.");
      // it really looked: the commit was asked for
      expect(r.calls.some((c) => c.path.includes(`/commits/${good}/pulls`))).toBe(true);
    });
  });
  it("N2 follow-up run: a force push after the introduction onto an old commit WITHOUT the guard is a violation, and so is the push that follows on top of that old commit (its predecessor has no guard)", async () => {
    await quiet(async () => {
      const old = oldCommit();
      const evil = commit({ "src/game/world.ts": "export const MAP = 7;\n" }, BOT);
      reset();
      const tip = commit(run(3, "apply_drei")); // main as it stood, with the guard
      expect(git("ls-tree", "-r", "--name-only", old)).not.toContain("scripts/main-guard.cjs");
      const r = await followUp({
        activity: [
          act("push", old, evil, 30),
          act("force_push", tip, old, 20),
          act("push", base, tip, 10),
        ],
      });
      expect(r.failed).toBe(true);
      expect(r.issues).toEqual([issue(old), issue(evil)]);
      expect(r.bodies[0]).toMatch(/Force-Push: .* ist kein Vorgänger von /);
      expect(r.bodies[1]).toContain("unzulässig geändert: src/game/world.ts");
      // the same force push reported by GitHub as a plain push: recognised from the history all the same
      const plain = await followUp({ activity: [act("push", tip, old, 20)] });
      expect(plain.issues).toEqual([issue(old)]);
      expect(plain.bodies[0]).toMatch(/Force-Push/);
    });
  });
  it("N3 follow-up run: the same force push whose push run never happened because of the skip marker in the commit message is found — the follow-up run does not depend on the push event", async () => {
    await quiet(async () => {
      reset();
      const tip = commit(run(3, "apply_drei"));
      reset();
      const old = commit(
        { ".github/workflows/main-guard.yml": null, "scripts/main-guard.cjs": null },
        HUMAN,
        HUMAN,
        "zurück [skip ci]",
      );
      const evil = commit(
        { "src/game/world.ts": "export const MAP = 8;\n" },
        BOT,
        BOT,
        "heimlich [skip ci]",
      );
      expect(git("show", "-s", "--format=%B", evil)).toContain("[skip ci]");
      // no push run is simulated: only the scheduled run sees these two pushes
      const r = await followUp({
        activity: [act("push", old, evil, 30), act("force_push", tip, old, 20)],
      });
      expect(r.failed).toBe(true);
      expect(r.issues).toEqual([issue(old), issue(evil)]);
      // reported once: the next follow-up run finds the issues and stays green
      const again = await followUp({
        activity: [act("push", old, evil, 30), act("force_push", tip, old, 20)],
        issues: [issue(old), issue(evil)],
      });
      expect(again).toMatchObject({ failed: false, issues: [] });
    });
  });
  it("N4 follow-up run: a push that deletes the guard's files or disables the workflow is a violation, and every push after it is still judged", async () => {
    await quiet(async () => {
      reset();
      const gone = commit(
        { ".github/workflows/main-guard.yml": null, "scripts/main-guard.cjs": null },
        BOT,
      );
      const after = commit({ "README.md": "# nach dem Löschen\n" }, BOT);
      reset();
      const off = commit(
        { ".github/workflows/main-guard.yml": "name: Main Guard\non: workflow_dispatch\n" },
        BOT,
      );
      const r = await followUp({
        activity: [act("push", gone, after, 30), act("push", base, gone, 20)],
      });
      expect(r.failed).toBe(true);
      expect(r.issues).toEqual([issue(gone), issue(after)]);
      expect(r.bodies[0]).toContain("Guard-Datei gelöscht: .github/workflows/main-guard.yml");
      expect(r.bodies[0]).toContain("Guard-Datei gelöscht: scripts/main-guard.cjs");
      expect(r.bodies[1]).toContain("unzulässig geändert: README.md");
      const disabled = await followUp({ activity: [act("push", base, off, 20)] });
      expect(disabled.issues).toEqual([issue(off)]);
      expect(disabled.bodies[0]).toContain(
        "Guard-Datei geändert: .github/workflows/main-guard.yml",
      );
    });
  });
  it("N5 follow-up run: a push from before the guard's introduction is left out as historic — by its time, and the run says so; a push older than the window is counted apart", async () => {
    await quiet(async (out) => {
      reset();
      const before = commit({ "README.md": "# vor dem Guard\n" }, HUMAN); // would be a violation today
      const r = await followUp({ activity: [act("push", base, before, -5)] });
      expect(r).toMatchObject({ failed: false, issues: [] });
      expect(out()).toContain(
        "0 Aktivitäten auf main zu beurteilen, 1 aus der Zeit vor dem Guard ausgelassen, 0 älter als der Prüfzeitraum.",
      );
      expect(r.calls.some((c) => c.path.includes("/commits/"))).toBe(false); // not judged at all
      // one minute later it is the guard's business — whatever its commits contain
      const inside = await followUp({ activity: [act("push", base, before, 1)] });
      expect(inside.issues).toEqual([issue(before)]);
      // with a short window: after the introduction but older than the window
      const calls = api({ activity: [act("push", base, before, 60)] });
      expect(
        await guard.main(env({ EVENT_NAME: "schedule", AUDIT_HOURS: "2" }), {
          since: SINCE,
          now: NOW,
        }),
      ).toBe(false);
      expect(calls.filter((c) => c.method === "POST")).toEqual([]);
      expect(out()).toContain(
        "0 aus der Zeit vor dem Guard ausgelassen, 1 älter als der Prüfzeitraum.",
      );
    });
  });
  it("N6 follow-up run: missing or invalid time stamps and incomplete activity data fail the run — an entry that cannot be placed is reported, never skipped", async () => {
    await quiet(async () => {
      reset();
      const good = commit(run(3, "apply_drei"));
      const ok = act("push", base, good, 10);
      const broken: [string, unknown][] = [
        ["no time stamp", { ...ok, timestamp: undefined }],
        ["time stamp null", { ...ok, timestamp: null }],
        ["time stamp not a date", { ...ok, timestamp: "gestern" }],
        ["time stamp a number", { ...ok, timestamp: 1700000000 }],
        [
          "time stamp in the future",
          { ...ok, timestamp: new Date(NOW + 2 * 3600e3).toISOString() },
        ],
        ["no predecessor", { ...ok, before: undefined }],
        ["short commit id", { ...ok, after: good.slice(0, 7) }],
        ["no activity type", { ...ok, activity_type: undefined }],
        ["unknown activity type", { ...ok, activity_type: "etwas_neues" }],
        ["another ref", { ...ok, ref: "refs/heads/andere" }],
        ["no ref", { ...ok, ref: undefined }],
        ["not an object", null],
        ["a string", "push"],
      ];
      for (const [name, entry] of broken) {
        const r = await followUp({ activity: [entry, ok] });
        expect(r.failed, name).toBe(true);
        expect(r.issues, name).toHaveLength(1);
        expect(r.issues[0], name).toMatch(/^Main Guard: Aktivität auf main nicht auswertbar \(/);
      }
      // the list itself: not reachable, not a list, a full page without a following page
      expect((await followUp({ activity: [ok], down: /\/activity/ })).failed).toBe(true);
      expect((await followUp({ activity: { message: "Not Found" } })).failed).toBe(true);
      expect((await followUp({ activity: Array.from({ length: 100 }, () => ok) })).failed).toBe(
        true,
      );
      // an unusable window
      api({ activity: [ok] });
      expect(
        await guard.main(env({ EVENT_NAME: "schedule", AUDIT_HOURS: "abc" }), {
          since: SINCE,
          now: NOW,
        }),
      ).toBe(true);
      // several pages are read to the end: a violation on the second page is found
      reset();
      const bad = commit({ "README.md": "# seite zwei\n" }, BOT);
      const paged = await followUp({ pages: [[ok], [act("push", base, bad, 5)]] });
      expect(paged.issues).toEqual([issue(bad)]);
      expect(paged.calls.filter((c) => c.path.includes("/activity")).map((c) => c.path)).toEqual([
        "/repos/o/r/activity?ref=refs/heads/main&time_period=week&per_page=100",
        "/repos/o/r/activity?ref=refs/heads/main&page=2",
      ]);
    });
  });
  it("N8 follow-up run: a time stamp after now is never tolerated — one second and 59 minutes in the future fail the run and are reported; exactly now and the past are valid", async () => {
    await quiet(async (out) => {
      reset();
      const good = commit(run(3, "apply_drei"));
      const stamped = (ms: number) => ({
        ...act("push", base, good, 0),
        timestamp: new Date(ms).toISOString(),
      });
      const future: [string, number][] = [
        ["one second", NOW + 1000],
        ["59 minutes", NOW + 59 * 60e3],
        ["one hour", NOW + 3600e3],
        ["one day", NOW + 24 * 3600e3],
      ];
      for (const [name, ms] of future) {
        const r = await followUp({ activity: [stamped(ms)] });
        expect(r.failed, name).toBe(true);
        expect(r.issues, name).toEqual([
          `Main Guard: Aktivität auf main nicht auswertbar (${good.slice(0, 7)})`,
        ]);
        expect(r.bodies[0], name).toContain(new Date(ms).toISOString());
        // not judged as a push: the commit was never asked for
        expect(
          r.calls.some((c) => c.path.includes("/commits/")),
          name,
        ).toBe(false);
      }
      // valid: exactly now, one second ago, an hour ago — judged (the commit is asked for) and passed
      for (const [name, ms] of [
        ["now", NOW],
        ["one second ago", NOW - 1000],
        ["an hour ago", NOW - 3600e3],
      ] as [string, number][]) {
        const r = await followUp({ activity: [stamped(ms)] });
        expect(r, name).toMatchObject({ failed: false, issues: [] });
        expect(
          r.calls.some((c) => c.path.includes(`/commits/${good}/pulls`)),
          name,
        ).toBe(true);
      }
      expect(out()).toContain("1 Aktivitäten auf main zu beurteilen");
      // a future entry does not hide a valid one beside it: both are handled, the run fails for the future one only
      reset();
      const bad = commit({ "README.md": "# n8\n" }, BOT);
      const mixed = await followUp({ activity: [stamped(NOW + 1000), act("push", base, bad, 5)] });
      expect(mixed.failed).toBe(true);
      // entries that cannot be placed are reported while the list is read, the pushes afterwards
      expect(mixed.issues).toEqual([
        `Main Guard: Aktivität auf main nicht auswertbar (${good.slice(0, 7)})`,
        issue(bad),
      ]);
    });
  });
  it("N7 follow-up run: a newly created or restored main is never passed over — creation, deletion and deletion followed by re-creation are violations", async () => {
    await quiet(async () => {
      reset();
      const good = commit(run(3, "apply_drei"));
      const created = await followUp({ activity: [act("branch_creation", ZERO, good, 10)] });
      expect(created.failed).toBe(true);
      expect(created.issues).toEqual([issue(good)]);
      expect(created.bodies[0]).toContain("main wurde neu angelegt");
      const restored = await followUp({
        activity: [act("branch_creation", ZERO, good, 30), act("branch_deletion", base, ZERO, 20)],
      });
      expect(restored.failed).toBe(true);
      expect(restored.issues).toEqual([issue(ZERO), issue(good)]);
      expect(restored.bodies[0]).toContain("main wurde gelöscht");
      // a creation GitHub reports as a plain push (no predecessor) is the same
      const plain = await followUp({ activity: [act("push", ZERO, good, 10)] });
      expect(plain.bodies[0]).toContain("main wurde neu angelegt");
      // a pull request merge in the window passes as in the push run
      reset();
      git("checkout", "-q", "-b", "feature-n7");
      const tip = commit({ "README.md": "# n7\n" }, HUMAN);
      git("checkout", "-q", "--detach", base);
      execFileSync("git", ["merge", "-q", "--no-ff", "-m", "Merge pull request #9", tip], {
        cwd: dir,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "S",
          GIT_AUTHOR_EMAIL: "s@example.com",
          GIT_COMMITTER_NAME: "GitHub",
          GIT_COMMITTER_EMAIL: "noreply@github.com",
        },
      });
      const m = git("rev-parse", "HEAD");
      merged.set(m, 9);
      expect(await followUp({ activity: [act("pr_merge", base, m, 10)] })).toMatchObject({
        failed: false,
        issues: [],
      });
    });
  });
  it("S6 the workflow: runs on every push to main and on a schedule, uses no secret, may only read and write issues, and judges a push with the script from BEFORE it", () => {
    const yml = readFileSync(join(process.cwd(), ".github/workflows/main-guard.yml"), "utf8");
    expect(yml).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n/m);
    expect(yml).toMatch(/^ {2}schedule:\n {4}- cron: /m);
    expect(yml).toMatch(/^ {2}workflow_dispatch:$/m);
    expect(yml).toMatch(
      /^permissions:\n {2}contents: read\n {2}pull-requests: read\n {2}issues: write\n/m,
    );
    expect(yml).not.toMatch(/secrets\./);
    expect(yml).not.toMatch(/paths(-ignore)?:/); // no path filter: a push that avoids certain paths must not avoid the guard
    expect(yml).toContain('git show "$BEFORE:scripts/main-guard.cjs" > "$guard"');
    expect(yml).toContain("fetch-depth: 0");
    expect(yml).toContain("persist-credentials: false");
    // event data reaches the script through the environment only: no expression inside the shell text
    const runBlock = yml.slice(yml.indexOf("        run: |"));
    expect(runBlock).not.toContain("${{");
  });
});
