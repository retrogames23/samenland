/**
 * Content comparison for small display answers of the database (resource overview, Gemeindebau rows): a hook keeps its
 * previous object when a fresh answer says the same, so nothing that depends on the object's identity runs again.
 * The text is canonical — object keys in sorted order, arrays in their given order — so it does not depend on the key
 * order a driver or the database happens to deliver. Plain JSON values only (no Date, Map, undefined in arrays).
 */
export function stableJson(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`)
    .join(",")}}`;
}

export const sameContent = (a: unknown, b: unknown): boolean =>
  a === b || stableJson(a) === stableJson(b);

/** `next` unless it says the same as `prev` — then `prev` itself, so its identity is kept. */
export const keepSame = <T>(prev: T, next: T): T => (sameContent(prev, next) ? prev : next);
