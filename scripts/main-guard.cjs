// Main Guard – judges pushes to main AFTER they happened. Used by .github/workflows/main-guard.yml; notes: docs/main-guard.md.
//
// Rule: a commit that does not arrive on main as the merge commit of a merged pull request is a direct push.
// A direct push may only do what Lovable's migration run does:
//   add     drizzle/migrations/NNNN_name.sql
//   add     drizzle/migrations/meta/NNNN_snapshot.json
//   modify  drizzle/migrations/meta/_journal.json      (appended entries only, one per added migration)
//   modify  src/integrations/supabase/types.ts         (the one exception: allowed, reported as a WARNING)
// and must carry the Lovable bot as author AND committer. Everything else is a violation — also a push that mixes
// allowed and forbidden paths, and any commit of a push with several commits.
//
// The guard detects, it does not prevent: the push is on main when it runs, and a failed run reverts nothing.
// The bot identity is NOT proof of who pushed: Lovable's commits are unsigned, anyone with write access can set that
// author and committer, and GitHub attributes Lovable's pushes to the repository owner's account.
"use strict";
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

const ZERO = /^0+$/;
const MIGRATION = /^drizzle\/migrations\/(\d{4})_[a-z0-9_]+\.sql$/;
const SNAPSHOT = /^drizzle\/migrations\/meta\/(\d{4})_snapshot\.json$/;
const JOURNAL = "drizzle/migrations/meta/_journal.json";
const TYPES = "src/integrations/supabase/types.ts";
/** The guard's own files: a direct push that touches them is named as such (it is a violation by the path rule anyway). */
const GUARD_FILES = [".github/workflows/main-guard.yml", "scripts/main-guard.cjs"];
const LOVABLE = {
  login: "lovable-dev[bot]",
  email: /^\d+\+gpt-engineer-app\[bot\]@users\.noreply\.github\.com$/,
};

/** Did the commit already carry the guard script? */
function hasGuard(cwd, sha) {
  if (!sha || ZERO.test(sha)) return false;
  try {
    execFileSync("git", ["cat-file", "-e", `${sha}:scripts/main-guard.cjs`], {
      cwd,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

const gitIn =
  (cwd) =>
  (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** The journal of a direct commit: old entries untouched, new entries consecutive, later, matching the added files. */
function journalProblems(git, parent, commit, added) {
  const out = [];
  let a, b;
  try {
    a = JSON.parse(git("show", `${parent}:${JOURNAL}`)).entries;
    b = JSON.parse(git("show", `${commit}:${JOURNAL}`)).entries;
    if (!Array.isArray(a) || !Array.isArray(b)) throw new Error("entries fehlt");
  } catch (e) {
    return [`Journal nicht lesbar: ${String(e && e.message).split("\n")[0]}`];
  }
  const same = Math.min(a.length, b.length);
  for (let i = 0; i < same; i++)
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) {
      out.push(`Journal: bestehender Eintrag ${i} (${a[i].tag}) wurde verändert`);
      break;
    }
  if (b.length < a.length)
    out.push(`Journal: ${a.length - b.length} bestehende Einträge wurden entfernt`);
  if (b.length <= a.length)
    out.push(`Journal hat keinen neuen Eintrag (${a.length} -> ${b.length})`);
  const fresh = b.slice(a.length);
  let lastIdx = a.length ? a[a.length - 1].idx : -1,
    lastWhen = a.length ? a[a.length - 1].when : 0;
  for (const e of fresh) {
    const tag = String(e.tag);
    if (e.idx !== lastIdx + 1)
      out.push(`Journal: Eintrag ${tag} hat idx ${e.idx}, erwartet ${lastIdx + 1}`);
    if (!(typeof e.when === "number" && e.when > lastWhen))
      out.push(`Journal: Eintrag ${tag} hat kein späteres when`);
    if (!/^\d{4}_[a-z0-9_]+$/.test(tag) || Number(tag.slice(0, 4)) !== e.idx)
      out.push(`Journal: Tag ${tag} passt nicht zu idx ${e.idx}`);
    if (!added.includes(`drizzle/migrations/${tag}.sql`))
      out.push(`Journal: zu ${tag} wurde in diesem Commit keine Migrationsdatei angelegt`);
    if (!added.includes(`drizzle/migrations/meta/${tag.slice(0, 4)}_snapshot.json`))
      out.push(`Journal: zu ${tag} wurde in diesem Commit kein Snapshot angelegt`);
    lastIdx = e.idx;
    lastWhen = e.when;
  }
  for (const f of added) {
    if (MIGRATION.test(f) && !fresh.some((e) => `drizzle/migrations/${e.tag}.sql` === f))
      out.push(`Migrationsdatei ${f} ohne Journaleintrag`);
    const s = SNAPSHOT.exec(f);
    if (s && !fresh.some((e) => String(e.tag).slice(0, 4) === s[1]))
      out.push(`Snapshot ${f} ohne Journaleintrag`);
  }
  return out;
}

/**
 * Judges one push.
 * o: { cwd, before, after, forced, mergedPr(sha) -> Promise<number|null>, apiCommit(sha) -> Promise<{author, committer, verified}|null> }
 * Returns { violations: string[], warnings: string[], commits: [...] }.
 */
async function judge(o) {
  const git = gitIn(o.cwd || process.cwd());
  const violations = [],
    warnings = [],
    commits = [];
  if (ZERO.test(o.after)) return { violations: ["main wurde gelöscht"], warnings, commits };
  if (ZERO.test(o.before))
    return {
      violations: [
        "main wurde neu angelegt – der Push lässt sich nicht gegen einen Vorgänger prüfen",
      ],
      warnings,
      commits,
    };
  let ancestor = true;
  try {
    git("merge-base", "--is-ancestor", o.before, o.after);
  } catch {
    ancestor = false;
  }
  if (o.forced || !ancestor)
    violations.push(
      `Force-Push: ${o.before.slice(0, 7)} ist kein Vorgänger von ${o.after.slice(0, 7)}`,
    );
  const list = ancestor
    ? git("rev-list", "--first-parent", "--reverse", `${o.before}..${o.after}`)
        .trim()
        .split("\n")
        .filter(Boolean)
    : [o.after];
  if (ancestor && !list.length) violations.push("Push ohne neuen Commit");
  for (const c of list) {
    const [an, ae, cn, ce, parents] = git(
      "show",
      "-s",
      "--format=%an%x00%ae%x00%cn%x00%ce%x00%P",
      c,
    )
      .trim()
      .split("\0");
    const parent = (parents || "").split(" ")[0];
    const pr = await o.mergedPr(c);
    const entry = {
      sha: c,
      author: `${an} <${ae}>`,
      committer: `${cn} <${ce}>`,
      via: pr ? `PR #${pr}` : "Direktpush",
      files: [],
      problems: [],
    };
    commits.push(entry);
    if (pr) continue;
    if (!parent) {
      entry.problems.push("Commit ohne Vorgänger");
      violations.push(`${c.slice(0, 7)}: Commit ohne Vorgänger`);
      continue;
    }
    // --no-renames: a rename shows as a deletion plus an addition, so the old path is judged too
    const raw = git("diff", "--name-status", "--no-renames", "-z", parent, c)
      .split("\0")
      .filter(Boolean);
    const added = [];
    for (let i = 0; i + 1 < raw.length; i += 2) {
      const status = raw[i][0],
        path = raw[i + 1];
      entry.files.push(`${status} ${path}`);
      if (status === "A") added.push(path);
      if (status === "A" && (MIGRATION.test(path) || SNAPSHOT.test(path))) continue;
      if (status === "M" && path === JOURNAL) continue;
      if (status === "M" && path === TYPES) {
        warnings.push(
          `${c.slice(0, 7)}: ${TYPES} wurde direkt geändert (zugelassene Ausnahme) – bitte ansehen`,
        );
        continue;
      }
      const what =
        { A: "angelegt", M: "geändert", D: "gelöscht", T: "Typ geändert" }[status] ||
        `Status ${status}`;
      if (GUARD_FILES.includes(path)) entry.problems.push(`Guard-Datei ${what}: ${path}`);
      else if (path.startsWith(".github/"))
        entry.problems.push(`Workflow-Bereich ${what}: ${path}`);
      else if (MIGRATION.test(path)) entry.problems.push(`bestehende Migration ${what}: ${path}`);
      else if (SNAPSHOT.test(path)) entry.problems.push(`bestehender Snapshot ${what}: ${path}`);
      else if (path === JOURNAL) entry.problems.push(`Journal ${what}`);
      else entry.problems.push(`unzulässig ${what}: ${path}`);
    }
    if (!entry.files.length) entry.problems.push("leerer Direktcommit");
    if (entry.files.includes(`M ${JOURNAL}`))
      entry.problems.push(...journalProblems(git, parent, c, added));
    else if (added.some((p) => MIGRATION.test(p) || SNAPSHOT.test(p)))
      entry.problems.push("Migrationsdatei oder Snapshot ohne Journaländerung");
    // Lovable's bot as author and committer, by the address in the commit AND by GitHub's attribution. Not a proof.
    const api = await o.apiCommit(c);
    entry.identity = api
      ? `GitHub: Autor ${api.author}, Committer ${api.committer}, signiert ${api.verified ? "ja" : "nein"}`
      : "GitHub: keine Angabe";
    const byMail = LOVABLE.email.test(ae) && LOVABLE.email.test(ce);
    const byLogin = !!api && api.author === LOVABLE.login && api.committer === LOVABLE.login;
    if (!(byMail && byLogin))
      entry.problems.push(
        `Direktpush nicht vom Lovable-Bot: Autor ${an} <${ae}>, Committer ${cn} <${ce}>; ${entry.identity}`,
      );
    for (const p of entry.problems) violations.push(`${c.slice(0, 7)}: ${p}`);
  }
  return { violations, warnings, commits };
}

/** judge(), but a failure to look is a violation: the guard never passes because it could not check. */
async function judgeSafely(o) {
  try {
    return await judge(o);
  } catch (e) {
    return {
      violations: [
        `Der Guard konnte den Push nicht prüfen: ${String(e && e.message).split("\n")[0]}`,
      ],
      warnings: [],
      commits: [],
    };
  }
}

function report(push, result, who) {
  const lines = [`## Main Guard: ${push.before.slice(0, 7)}..${push.after.slice(0, 7)}`, ""];
  if (who) lines.push(`Angaben des Ereignisses: ${who}`, "");
  lines.push(
    "| Commit | Weg | Autor | Committer | Dateien | Befund |",
    "|---|---|---|---|---|---|",
  );
  for (const c of result.commits)
    lines.push(
      `| ${c.sha.slice(0, 7)} | ${c.via} | ${c.author} | ${c.committer} | ${c.files.length ? c.files.join("<br>") : "–"} | ${c.problems.length ? c.problems.join("<br>") : "in Ordnung"} |`,
    );
  if (result.warnings.length) lines.push("", ...result.warnings.map((w) => `- WARNUNG: ${w}`));
  lines.push(
    "",
    result.violations.length
      ? `**${result.violations.length} Verstoß/Verstöße:**\n${result.violations.map((v) => `- ${v}`).join("\n")}\n\nDer Push ist bereits auf main; dieser Lauf macht ihn nicht rückgängig.`
      : "**Kein Verstoß.**",
  );
  return lines.join("\n");
}

/** Entry point of the workflow; resolves to true when the run must fail. Event data comes from the environment, never
 *  from interpolated text. */
async function main(env = process.env) {
  const repo = env.REPO,
    API = env.GITHUB_API_URL || "https://api.github.com";
  const headers = {
    authorization: `Bearer ${env.GITHUB_TOKEN}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "main-guard",
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const get = async (path) => {
    const r = await fetch(`${API}${path}`, { headers });
    if (!r.ok) throw new Error(`GET ${path}: ${r.status}`);
    return r.json();
  };
  const tries = Number(env.GUARD_PR_TRIES || 3),
    wait = Number(env.GUARD_PR_WAIT_MS || 5000);
  // a merge is known to the API a moment after the push event: ask again before calling a commit a direct push
  const mergedPr = async (sha) => {
    for (let i = 0; i < tries; i++) {
      const prs = await get(`/repos/${repo}/commits/${sha}/pulls?per_page=100`);
      const hit = prs.find(
        (p) =>
          p.merged_at &&
          p.base &&
          p.base.ref === "main" &&
          p.base.repo &&
          p.base.repo.full_name === repo &&
          p.merge_commit_sha === sha,
      );
      if (hit) return hit.number;
      if (i < tries - 1) await sleep(wait);
    }
    return null;
  };
  const apiCommit = async (sha) => {
    const c = await get(`/repos/${repo}/commits/${sha}`);
    return {
      author: c.author ? c.author.login : null,
      committer: c.committer ? c.committer.login : null,
      verified: !!(c.commit && c.commit.verification && c.commit.verification.verified),
    };
  };

  // which pushes: the one of this event, or — scheduled / started by hand — every push of the last hours.
  // The second way does not depend on the push event: it also sees a push whose run was suppressed ("[skip ci]").
  let pushes = [];
  const audit = env.EVENT_NAME !== "push";
  if (!audit) pushes = [{ before: env.BEFORE, after: env.AFTER, forced: env.FORCED === "true" }];
  else {
    const hours = Number(env.AUDIT_HOURS || 72),
      since = Date.now() - hours * 3600e3;
    try {
      const acts = await get(
        `/repos/${repo}/activity?ref=refs/heads/main&time_period=week&per_page=100`,
      );
      pushes = acts
        .filter((a) => Date.parse(a.timestamp) >= since)
        .reverse()
        .map((a) => ({
          before: a.before,
          after: a.after,
          forced: a.activity_type === "force_push",
          actor: a.actor && a.actor.login,
          type: a.activity_type,
        }));
    } catch (e) {
      console.log(
        `::error title=Main Guard::Nachlauf: Aktivitätsliste nicht lesbar (${String(e && e.message)})`,
      );
      return true;
    }
    console.log(`Nachlauf über ${hours} Stunden: ${pushes.length} Pushes auf main.`);
  }

  const esc = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  let failed = false,
    known = null;
  const cwd = env.GUARD_CWD || process.cwd();
  let skipped = 0;
  for (const p of pushes) {
    // the follow-up run judges only pushes made while the guard existed: a push whose predecessor has no guard script
    // is older than the guard (or is the merge that introduced it)
    if (audit && !hasGuard(cwd, p.before)) {
      skipped++;
      continue;
    }
    const result = await judgeSafely({ cwd, ...p, mergedPr, apiCommit });
    const who = audit
      ? `Nachlauf; Aktivität: ${p.type}, Akteur ${p.actor}`
      : `github.actor=${env.ACTOR} · triggering_actor=${env.TRIGGERING_ACTOR} · sender=${env.SENDER} (${env.SENDER_TYPE}) · pusher=${env.PUSHER}`;
    const text = report(p, result, who);
    if (!audit || result.violations.length || result.warnings.length) {
      console.log(text);
      if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, text + "\n\n");
    }
    for (const w of result.warnings) console.log(`::warning title=Main Guard – WARNUNG::${esc(w)}`);
    if (!result.violations.length) continue;
    let fail = true;
    for (const v of result.violations.slice(0, 9))
      console.log(`::error title=Main Guard – unzulässiger Push auf main::${esc(v)}`);
    // a notification that does not depend on anyone watching the Actions tab: one issue per push, assigned to the owner
    const title = `Main Guard: unzulässiger Push auf main (${p.after.slice(0, 7)})`;
    try {
      if (!known)
        known = (await get(`/repos/${repo}/issues?state=all&per_page=100`)).map((i) => i.title);
      if (known.includes(title)) {
        // already reported. The push run fails all the same; a follow-up run does not turn red a second time for it.
        console.log(`Issue besteht bereits: ${title}`);
        if (audit) fail = false;
        failed = failed || fail;
        continue;
      }
      const owner = repo.split("/")[0];
      const r = await fetch(`${API}/repos/${repo}/issues`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({
          title,
          body: `${text}\n\nLauf: ${env.RUN_URL}\n\n@${owner}`,
          assignees: [owner],
        }),
      });
      if (r.ok) {
        known.push(title);
        console.log(`Issue angelegt: ${(await r.json()).html_url}`);
      } else
        console.log(`::warning title=Main Guard::Issue konnte nicht angelegt werden (${r.status})`);
    } catch (e) {
      console.log(
        `::warning title=Main Guard::Issue konnte nicht angelegt werden (${String(e && e.message)})`,
      );
    }
    failed = failed || fail;
  }
  if (audit && skipped)
    console.log(`Nachlauf: ${skipped} Pushes aus der Zeit vor dem Guard nicht beurteilt.`);
  if (!failed && audit) console.log("Nachlauf: kein Verstoß.");
  return failed;
}

module.exports = { judge, judgeSafely, report, main, GUARD_FILES };
if (require.main === module)
  main().then(
    (failed) => {
      if (failed) process.exitCode = 1;
    },
    (e) => {
      // never green because something broke
      console.log(`::error title=Main Guard::Der Guard ist abgebrochen: ${String(e && e.message)}`);
      process.exitCode = 1;
    },
  );
