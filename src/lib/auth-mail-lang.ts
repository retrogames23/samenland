import { LANGS, type Lang } from "@/game/i18n";

/** The auth mail webhook is told no language. The player's choice therefore travels in the address the mail's link
 *  returns to, which is part of that link. */
const PARAM = "lang";

const asLang = (v: string | null | undefined): Lang | null => (v && (LANGS as string[]).includes(v) ? (v as Lang) : null);

/** Address to return to after a click in an account mail; `lang` decides the language of that mail. */
export const authReturnUrl = (lang: Lang) => `${window.location.origin}/?${PARAM}=${lang}`;

/** Language of an account mail, read from its link. German without a hint, as in the other letters. */
export function langOfAuthLink(link: string | null | undefined): Lang {
  try {
    const q = new URL(link ?? "").searchParams, back = q.get("redirect_to");
    return asLang(back && new URL(back).searchParams.get(PARAM)) ?? asLang(q.get(PARAM)) ?? "de";
  } catch { return "de"; }
}
