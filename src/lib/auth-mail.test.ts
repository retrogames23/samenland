import { createElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it, vi } from "vitest";
import { LANGS, type Lang } from "@/game/i18n";
import { AUTH_MAIL, type AuthMailKind } from "@/game/lang/auth-mail";
import { AuthMail } from "@/lib/email-templates/auth-mail";
import { authReturnUrl, langOfAuthLink } from "@/lib/auth-mail-lang";

const KINDS: AuthMailKind[] = ["signup", "invite", "magiclink", "recovery", "email_change", "reauthentication"];
const link = (back: string) => `https://example.supabase.co/auth/v1/verify?token=abc&type=signup&redirect_to=${encodeURIComponent(back)}`;

describe("account mails", () => {
  it("name Samenland in subject and title, in every language", () => {
    for (const l of LANGS) for (const k of KINDS) {
      const m = AUTH_MAIL[l][k];
      expect(m.subject, `${l} ${k}`).toContain("Samenland");
      expect(m.title, `${l} ${k}`).toContain("Samenland");
      expect(m.cta === "", `${l} ${k}`).toBe(k === "reauthentication");
      if (l !== "en") expect(m.subject).not.toBe(AUTH_MAIL.en[k].subject);
    }
  });

  it("take the language from the return address the game sends", () => {
    vi.stubGlobal("window", { location: { origin: "https://samenland.app" } });
    for (const l of LANGS) expect(langOfAuthLink(link(authReturnUrl(l)))).toBe(l);
    vi.unstubAllGlobals();
  });

  it("fall back to German without a usable hint", () => {
    for (const u of [null, "", "no link", link("https://samenland.app"), link("https://samenland.app/?lang=xx"), link("/relative")]) expect(langOfAuthLink(u)).toBe("de");
  });

  it("carry the link, or the code, in the letter", async () => {
    for (const lang of LANGS as Lang[]) for (const kind of KINDS) {
      const code = kind === "reauthentication";
      const html = await render(createElement(AuthMail, { kind, lang, ...(code ? { code: "123456" } : { url: "https://x.test/?a=1", email: "user@example.test" }) }));
      expect(html).toContain(`lang="${lang}"`);
      expect(html).toContain(`dir="${lang === "ar" ? "rtl" : "ltr"}"`);
      expect(html).toContain(code ? "123456" : 'href="https://x.test/?a=1"');
    }
  });
});
