// @vitest-environment jsdom
// Read marks of the tavern live on the account: what was read stays read in a browser without local storage.
// The real supabase-js client runs against a fake server, because its requests leave only when they are awaited.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ME = "11111111-1111-4111-8111-111111111111", PEER = "22222222-2222-4222-8222-222222222222";
const AT = "2026-12-01T10:00:00.000Z";
const server = vi.hoisted(() => ({ reads: new Map<string, string>(), letters: [] as unknown[], readsFail: false }));

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const fake = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input)), table = url.pathname.split("/").pop();
    if (table === "chat_reads") {
      if (init?.method === "POST") {
        const rows = [JSON.parse(String(init.body))].flat() as { channel: string; seen_at: string }[];
        for (const r of rows) server.reads.set(r.channel, r.seen_at);
        return new Response(null, { status: 201 });
      }
      return server.readsFail ? json({ message: "down", code: "X" }, 400) : json([...server.reads].map(([channel, seen_at]) => ({ channel, seen_at })));
    }
    if (table === "chat_messages") return json(url.searchParams.get("recipient_id") === "is.null" ? [] : server.letters);
    return json([]);
  };
  const client = createClient("http://127.0.0.1:9", "key", { global: { fetch: fake as typeof fetch } });
  const ch = { on: () => ch, subscribe: () => ch };
  return { supabase: { from: client.from.bind(client), channel: () => ch, removeChannel: () => {} } };
});

import { Tavern } from "./Tavern";
import { DICT } from "@/game/i18n";

const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
/** One page view: opens the letters of PEER if asked, and returns the last reported number of unread messages. */
async function visit(openPeer: boolean) {
  const host = document.createElement("div"); document.body.append(host);
  const root = createRoot(host);
  let unread = -1;
  const el = (open: boolean) => <Tavern t={DICT.de} open={open} peer={open ? PEER : null} onClose={() => {}} userId={ME} my={undefined} seeds={[]} realm="europe" lang="de" onUnread={(n) => { unread = n; }} overview />;
  await act(async () => root.render(el(false))); await wait();
  const before = unread;
  if (openPeer) { await act(async () => root.render(el(true))); await wait(); await act(async () => root.render(el(false))); await wait(); }
  const after = unread;
  await act(async () => root.unmount()); host.remove();
  return { before, after };
}

describe("Tavern: read marks", () => {
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    Element.prototype.scrollIntoView = () => {};
    localStorage.clear(); server.reads.clear(); server.readsFail = false;
    server.letters = [{ id: "m1", realm: "europe", sender_id: PEER, sender_seed: "s", recipient_id: ME, body: "hi", created_at: AT }];
  });
  afterEach(() => localStorage.clear());

  it("a letter read once stays read in a browser that remembers nothing", async () => {
    expect(await visit(true)).toEqual({ before: 1, after: 0 });
    expect(server.reads.get(PEER)).toBe(AT);
    localStorage.clear();
    expect((await visit(false)).before).toBe(0);
  });
  it("marks known only to this browser are made up for on the account, older ones never overwrite it", async () => {
    server.reads.set("tavern", "2026-12-05T00:00:00.000Z");
    localStorage.setItem(`samenland-chat-seen:${ME}`, JSON.stringify({ [PEER]: Date.parse(AT), tavern: Date.parse(AT) }));
    await visit(false);
    expect(server.reads.get(PEER)).toBe(AT);
    expect(server.reads.get("tavern")).toBe("2026-12-05T00:00:00.000Z");
  });
  it("a newer letter is still reported", async () => {
    server.reads.set(PEER, "2026-11-01T00:00:00.000Z");
    expect((await visit(false)).before).toBe(1);
  });
  it("no dot for every old letter when the account's marks cannot be read", async () => {
    server.readsFail = true;
    expect((await visit(false)).before).toBe(0);
  });
});
