// @vitest-environment jsdom
import type { ReactElement } from "react";
import { render } from "@react-email/render";
import { describe, expect, it, vi } from "vitest";
import { LANGS } from "@/game/i18n";
import { AUTH_MAIL, type AuthMailKind } from "@/game/lang/auth-mail";
import { authReturn, langOfAuthUrl } from "./auth-mail-lang";

type Def = (data: Record<string, unknown>) => { subject: string; element: ReactElement };
const seen = vi.hoisted(() => ({ options: null as null | { from: unknown; emails: Record<string, unknown> } }));
vi.mock("@lovable.dev/email-js", () => ({ createAuthEmailHandler: (o: typeof seen.options) => { seen.options = o; return () => new Response("ok"); } }));
import { Route } from "@/routes/lovable/email/auth/webhook";

const KINDS: AuthMailKind[] = ["signup", "invite", "magiclink", "recovery", "email_change", "reauthentication"];
const link = (back: string) => `https://db.example.test/auth/v1/verify?token=abc&type=signup&redirect_to=${encodeURIComponent(back)}`;
function emails() {
  const handlers = (Route.options as unknown as { server: { handlers: { POST: (c: { request: Request }) => unknown } } }).server.handlers;
  handlers.POST({ request: new Request("https://samenland.app") });
  return seen.options!.emails as Record<AuthMailKind, Def>;
}
const data = (url: string) => ({ url, email: "a@example.test", old_email: "alt@example.test", new_email: "neu@example.test", token: "482913" });

describe("account mails", () => {
  it("the language travels in the return address of the link", () => {
    for (const l of LANGS) expect(langOfAuthUrl(link(authReturn("https://samenland.app", l)))).toBe(l);
    expect(langOfAuthUrl(authReturn("https://samenland.app", "fr"))).toBe("fr");
    for (const bad of [link("https://samenland.app"), link("https://samenland.app/?lang=xx"), link("kaputt"), "", null, undefined]) expect(langOfAuthUrl(bad)).toBeNull();
  });
  it("every mail is written in the player's language, names Samenland and keeps its link or code", async () => {
    const all = emails();
    for (const l of LANGS) for (const k of KINDS) {
      const url = link(authReturn("https://samenland.app", l)), { subject, element } = all[k](data(url)), m = AUTH_MAIL[l][k];
      expect(subject).toBe(m.subject);
      expect(subject).toContain("Samenland");
      const html = await render(element), doc = new DOMParser().parseFromString(html, "text/html");
      expect(doc.documentElement.lang).toBe(l);
      expect(doc.documentElement.dir).toBe(l === "ar" ? "rtl" : "ltr");
      expect(doc.body.textContent).toContain(m.body);
      expect(doc.body.textContent).toContain(m.note);
      if (k === "reauthentication") expect(doc.body.textContent).toContain("482913");
      else { expect([...doc.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual([url]); expect(doc.querySelector("a")!.textContent).toContain(m.cta); }
      expect(doc.body.textContent!.includes("alt@example.test") && doc.body.textContent!.includes("neu@example.test")).toBe(k === "email_change");
    }
  });
  it("without a known language the mail is German and English", async () => {
    const { subject, element } = emails().signup(data(link("https://samenland.app")));
    expect(subject).toBe(`${AUTH_MAIL.de.signup.subject} / ${AUTH_MAIL.en.signup.subject}`);
    const html = await render(element);
    expect(html).toContain(AUTH_MAIL.de.signup.body); expect(html).toContain(AUTH_MAIL.en.signup.body);
  });
});
