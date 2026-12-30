/**
 * Kern der Serverfunktion (src/lib/story.server.ts): Er nimmt die Absicht des Clients entgegen, schlägt den Übergang in
 * der eigenen Regeldefinition nach und gibt ihn an den Speicher. Kein HTTP, keine Anmeldung, keine Datenbank.
 */
import { resolve, uplift, type AnyRule } from "./rules";
import type { StoreCommand, StoryResult, StoryRow, StoryStore } from "./store";

/** Alles, was ein Client senden darf. Fakten, Schritt, Folgeschritt, Zeit und Kartentag gehören nicht dazu. */
export type ActionRequest = {
  readonly village: string;
  readonly story: string;
  readonly version: number;
  readonly action: string;
  readonly outcome: string;
  readonly actionId: string;
  readonly rev: number;
};
const FIELDS = {
  village: "string",
  story: "string",
  version: "number",
  action: "string",
  outcome: "string",
  actionId: "string",
  rev: "number",
} as const satisfies Record<keyof ActionRequest, "string" | "number">;

/** Streng: Fehlende, falsch getippte oder zusätzliche Felder machen die ganze Anfrage ungültig. */
export function parseRequest(raw: unknown): ActionRequest | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (Object.keys(o).length !== Object.keys(FIELDS).length) return null;
  for (const [k, type] of Object.entries(FIELDS)) {
    if (!Object.hasOwn(o, k) || typeof o[k] !== type) return null;
    if (type === "number" ? !Number.isSafeInteger(o[k]) || (o[k] as number) < 0 : o[k] === "")
      return null;
  }
  return { ...o } as ActionRequest;
}

/** `user` stammt später aus der geprüften Anmeldung, nie aus der Anfrage. */
export type StoryService = {
  /** null: keine Berechtigung, unbekannte Geschichte oder noch nicht begonnen; nicht unterscheidbar. */
  load(user: string, village: string, story: string): Promise<StoryRow | null>;
  act(user: string, raw: unknown): Promise<StoryResult>;
};

export function storyService(rules: readonly AnyRule[], store: StoryStore): StoryService {
  const byKey = new Map(rules.map((r) => [r.story, r]));
  return {
    async load(user, village, story) {
      const rule = byKey.get(story);
      return rule ? store.load({ user, village, story, access: rule.access }) : null;
    },
    async act(user, raw) {
      const q = parseRequest(raw);
      const rule = q && byKey.get(q.story);
      if (!q || !rule) return { code: "denied", row: null };
      const answer = async (code: "reload" | "denied") => ({
        code,
        row: await store.load({ user, village: q.village, story: q.story, access: rule.access }),
      });
      if (q.version !== rule.version) return answer("reload");
      const transition = resolve(rule, q.action, q.outcome);
      if (!transition) return answer("denied");
      const cmd: StoreCommand = {
        user,
        village: q.village,
        story: rule.story,
        version: rule.version,
        access: rule.access,
        pace: rule.pace,
        first: rule.first,
        actionId: q.actionId,
        rev: q.rev,
        transition,
      };
      const r = await store.apply(cmd);
      // Zeile einer älteren Fassung: überführen und in derselben Transaktion handeln. Nur dieser seltene Fall fragt zweimal.
      const moved = r.code === "reload" && r.row && uplift(rule, r.row.version, r.row);
      return moved ? store.apply({ ...cmd, basis: { ...moved, version: r.row!.version } }) : r;
    },
  };
}
