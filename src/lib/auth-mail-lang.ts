import { LANGS, type Lang } from "@/game/i18n";

/** Where the links of account mails lead back to. The address carries the player's language, because Lovable's mail hook passes no other hint of it. */
export const authReturn = (origin: string, lang: Lang) => `${origin}/?lang=${lang}`;

/** The language from the return address inside a mail link (or of the return address itself); null when it carries none. */
export function langOfAuthUrl(url: string | null | undefined): Lang | null {
  try {
    const q = new URL(url ?? "").searchParams, back = q.get("redirect_to");
    const l = back ? new URL(back).searchParams.get("lang") : q.get("lang");
    return LANGS.find((x) => x === l) ?? null;
  } catch { return null; }
}
