// T52: how the PINNED realtime library reports a channel's life — the behaviour lib/realtime-supervisor.ts is built on.
// The real client of @supabase/realtime-js runs here against a scripted connection (the `transport` option), no network
// and no extra dependency. If a version change alters what is reported, this file fails — then the supervisor's rules
// must be checked again before the new version is used.
//
// Limits: this shows the CLIENT's behaviour under Node. It does not show when the hosted realtime service sends which
// message, nor a browser's own handling of sockets in background tabs.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RealtimeClient } from "@supabase/supabase-js";
import { REBUILD_FIRST_MS, superviseChannel } from "./realtime-supervisor";

type Frame = [string | null, string | null, string, string, Record<string, unknown>];
/** How the scripted server answers the next join. */
type JoinMode = "ok" | "error" | "silent";

/** A WebSocket as far as the library uses one; the "server" is the script below. */
class ScriptedSocket {
  static all: ScriptedSocket[] = [];
  static joinMode: JoinMode = "ok";
  static joins = 0;
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  readyState = 0;
  binaryType = "";
  timeout = 0;
  onopen: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number; reason: string; wasClean: boolean }) => void) | null = null;
  constructor(public url: string) {
    ScriptedSocket.all.push(this);
    setTimeout(() => {
      if (this.readyState === 0) {
        this.readyState = 1;
        this.onopen?.();
      }
    }, 0);
  }
  send(raw: string) {
    const m = JSON.parse(raw) as Frame;
    const [joinRef, ref, topic, event, payload] = m;
    const reply = (status: string, response: Record<string, unknown>) =>
      this.toClient([joinRef, ref, topic, "phx_reply", { status, response }]);
    if (event === "heartbeat") return reply("ok", {});
    if (event === "phx_leave") return reply("ok", {});
    if (event !== "phx_join") return;
    ScriptedSocket.joins++;
    if (ScriptedSocket.joinMode === "silent") return;
    if (ScriptedSocket.joinMode === "error") return reply("error", { reason: "script refuses" });
    const wanted =
      (payload["config"] as { postgres_changes?: Record<string, unknown>[] } | undefined)
        ?.postgres_changes ?? [];
    reply("ok", { postgres_changes: wanted.map((f, i) => ({ ...f, id: i + 1 })) });
  }
  close(code = 1000, reason = "") {
    if (this.readyState === 3) return;
    this.readyState = 3;
    setTimeout(() => this.onclose?.({ code, reason, wasClean: true }), 0);
  }
  /** server → client */
  toClient(frame: Frame) {
    setTimeout(() => {
      if (this.readyState === 1) this.onmessage?.({ data: JSON.stringify(frame) });
    }, 0);
  }
  /** the network drops the connection */
  drop() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code: 1006, reason: "", wasClean: false });
  }
  static get live() {
    return ScriptedSocket.all[ScriptedSocket.all.length - 1]!;
  }
}

const TOPIC = "realtime:world-test";
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
let client: RealtimeClient;
const newClient = () =>
  new RealtimeClient("ws://scripted.test/socket", {
    transport: ScriptedSocket as never,
    params: { apikey: "test" },
    timeout: 1500,
    heartbeatIntervalMs: 500,
    reconnectAfterMs: () => 200,
  });
/** One channel like the map's: postgres_changes bindings and a status callback. */
const openChannel = (c: RealtimeClient, name: string, onStatus: (s: string, e?: unknown) => void) =>
  c
    .channel(name)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "seeds" }, () => {})
    .on("postgres_changes", { event: "*", schema: "public", table: "signposts" }, () => {})
    .subscribe(onStatus);

beforeEach(() => {
  vi.useFakeTimers();
  ScriptedSocket.all = [];
  ScriptedSocket.joinMode = "ok";
  ScriptedSocket.joins = 0;
  client = newClient();
});
afterEach(async () => {
  await client.removeAllChannels().catch(() => {});
  await pass(50);
  vi.useRealTimers();
});

describe("die festgeschriebene Version", () => {
  it("ist @supabase/realtime-js 2.118.0 mit @supabase/phoenix 0.4.5 – installiert und in bun.lock", () => {
    const pkg = (name: string) =>
      JSON.parse(
        readFileSync(resolve(process.cwd(), `node_modules/${name}/package.json`), "utf8"),
      ) as { version: string };
    expect(pkg("@supabase/realtime-js").version).toBe("2.118.0");
    expect(pkg("@supabase/phoenix").version).toBe("0.4.5");
    const lock = readFileSync(resolve(process.cwd(), "bun.lock"), "utf8");
    expect(lock).toContain('"@supabase/realtime-js": ["@supabase/realtime-js@2.118.0"');
    expect(lock).toContain('"@supabase/phoenix": ["@supabase/phoenix@0.4.5"');
  });
});

describe("T52 was realtime-js 2.118.0 über das Leben eines Kanals meldet", () => {
  const watch = () => {
    const seen: string[] = [];
    const ch = openChannel(client, "world-test", (s) => seen.push(s));
    return { seen, ch };
  };

  it("erster Beitritt: genau ein SUBSCRIBED", async () => {
    const { seen } = watch();
    await pass(100);
    expect(seen).toEqual(["SUBSCRIBED"]);
    await pass(5000); // heartbeats alone report nothing
    expect(seen).toEqual(["SUBSCRIBED"]);
  });

  it("die Verbindung reißt ab: sofort CHANNEL_ERROR, nach dem Wiederverbinden erneut SUBSCRIBED – einmal", async () => {
    const { seen } = watch();
    await pass(100);
    ScriptedSocket.live.drop();
    await pass(0);
    expect(seen).toEqual(["SUBSCRIBED", "CHANNEL_ERROR"]);
    await pass(3000);
    expect(seen).toEqual(["SUBSCRIBED", "CHANNEL_ERROR", "SUBSCRIBED"]);
    expect(ScriptedSocket.all.length).toBe(2); // a new connection, the same channel object
  });

  it("der Server meldet einen Kanalfehler: CHANNEL_ERROR, dann tritt die Bibliothek selbst wieder bei und meldet SUBSCRIBED", async () => {
    const { seen } = watch();
    await pass(100);
    ScriptedSocket.live.toClient([null, null, TOPIC, "phx_error", {}]);
    await pass(10);
    expect(seen).toEqual(["SUBSCRIBED", "CHANNEL_ERROR"]);
    await pass(5000);
    expect(seen).toEqual(["SUBSCRIBED", "CHANNEL_ERROR", "SUBSCRIBED"]);
    expect(ScriptedSocket.all.length).toBe(1); // same connection
  });

  it("der Beitritt wird abgelehnt: CHANNEL_ERROR bei jedem Versuch; sobald er gelingt, SUBSCRIBED", async () => {
    const { seen } = watch();
    await pass(100);
    ScriptedSocket.joinMode = "error";
    ScriptedSocket.live.drop();
    await pass(4000);
    const errors = seen.filter((s) => s === "CHANNEL_ERROR").length;
    expect(errors).toBeGreaterThanOrEqual(3); // the drop itself and at least two refused joins
    expect(seen.filter((s) => s === "SUBSCRIBED")).toHaveLength(1);
    ScriptedSocket.joinMode = "ok";
    await pass(12_000);
    expect(seen.filter((s) => s === "SUBSCRIBED")).toHaveLength(2);
    expect(seen[seen.length - 1]).toBe("SUBSCRIBED");
    expect(seen).not.toContain("CLOSED");
  });

  it("der Beitritt bleibt ohne Antwort: TIMED_OUT bei jedem Versuch; sobald er gelingt, SUBSCRIBED", async () => {
    const { seen } = watch();
    await pass(100);
    ScriptedSocket.joinMode = "silent";
    ScriptedSocket.live.drop();
    await pass(6000);
    expect(seen.filter((s) => s === "TIMED_OUT").length).toBeGreaterThanOrEqual(2);
    expect(seen.filter((s) => s === "SUBSCRIBED")).toHaveLength(1);
    ScriptedSocket.joinMode = "ok";
    await pass(15_000);
    expect(seen.filter((s) => s === "SUBSCRIBED")).toHaveLength(2);
    expect(seen).not.toContain("CLOSED");
  });

  it("der Server schließt den Kanal: einmal CLOSED, danach kein Beitritt mehr – der Kanal bleibt geschlossen und verlässt die Liste des Clients", async () => {
    const { seen, ch } = watch();
    await pass(100);
    const joinsBefore = ScriptedSocket.joins;
    ScriptedSocket.live.toClient([null, null, TOPIC, "phx_close", {}]);
    await pass(10);
    expect(seen).toEqual(["SUBSCRIBED", "CLOSED"]);
    await pass(60_000);
    expect(seen).toEqual(["SUBSCRIBED", "CLOSED"]); // nothing heals by itself
    expect(ScriptedSocket.joins).toBe(joinsBefore);
    expect(ch.state).toBe("closed");
    expect(client.getChannels()).not.toContain(ch);
  });

  it("removeChannel (der eigene Abbau) meldet ebenfalls CLOSED – von einem unerwarteten nur durch den eigenen Merker zu unterscheiden", async () => {
    const { seen, ch } = watch();
    await pass(100);
    void client.removeChannel(ch);
    await pass(100);
    expect(seen).toEqual(["SUBSCRIBED", "CLOSED"]);
  });
});

describe("der Wächter (superviseChannel) über dem echten Client", () => {
  const supervise = () => {
    const log: string[] = [];
    let n = 0;
    const s = superviseChannel({
      open: (onStatus) => openChannel(client, `world-${++n}`, onStatus),
      close: (c) => client.removeChannel(c),
      onReconnect: () => log.push("reload"),
      onStatus: (status, generation) => log.push(`${status}#${generation}`),
    });
    return { log, s, built: () => n };
  };

  it("T11/T47 Start: kein Neuladen; Verbindungsabriss mit mehreren Fehlern: genau ein Neuladen nach dem Wiederbeitritt, kein neuer Kanal", async () => {
    const { log, s, built } = supervise();
    await pass(100);
    expect(log).toEqual(["SUBSCRIBED#1"]);
    ScriptedSocket.joinMode = "error";
    ScriptedSocket.live.drop();
    await pass(4000);
    expect(log.filter((x) => x === "reload")).toHaveLength(0);
    ScriptedSocket.joinMode = "ok";
    await pass(12_000);
    expect(log.filter((x) => x === "reload")).toHaveLength(1);
    expect(built()).toBe(1);
    expect(s.rebuildPending).toBe(false);
    s.stop();
  });

  it("T48 ausbleibende Antworten, dann Erfolg: genau ein Neuladen", async () => {
    const { log, s, built } = supervise();
    await pass(100);
    ScriptedSocket.joinMode = "silent";
    ScriptedSocket.live.drop();
    await pass(6000);
    expect(log).not.toContain("reload");
    ScriptedSocket.joinMode = "ok";
    await pass(15_000);
    expect(log.filter((x) => x === "reload")).toHaveLength(1);
    expect(built()).toBe(1);
    s.stop();
  });

  it("T49 der Server schließt den Kanal: nach der Wartezeit entsteht ein neuer Kanal; sein Beitritt löst genau ein Neuladen aus – und Ereignisse kommen wieder an", async () => {
    const got: unknown[] = [];
    let n = 0;
    const log: string[] = [];
    const s = superviseChannel({
      open: (onStatus) =>
        client
          .channel(`world-${++n}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "seeds" }, (p) =>
            got.push(p.new),
          )
          .subscribe(onStatus),
      close: (c) => client.removeChannel(c),
      onReconnect: () => log.push("reload"),
    });
    await pass(100);
    ScriptedSocket.live.toClient([null, null, "realtime:world-1", "phx_close", {}]);
    await pass(REBUILD_FIRST_MS - 100);
    expect(n).toBe(1); // not before the pause is over
    expect(log).toEqual([]);
    await pass(300);
    expect(n).toBe(2);
    expect(log).toEqual(["reload"]);
    expect(client.getChannels().map((c) => c.topic)).toEqual(["realtime:world-2"]);
    // an insert on the map reaches the handler of the NEW channel
    ScriptedSocket.live.toClient([
      null,
      null,
      "realtime:world-2",
      "postgres_changes",
      {
        ids: [1],
        data: {
          type: "INSERT",
          schema: "public",
          table: "seeds",
          commit_timestamp: "2026-12-10T10:00:00Z",
          columns: [{ name: "id", type: "uuid" }],
          record: { id: "new-village" },
          errors: null,
        },
      },
    ]);
    await pass(10);
    expect(got).toEqual([{ id: "new-village" }]);
    s.stop();
  });

  it("T50 Abbau: der Kanal wird entfernt, sein CLOSED baut nichts neu und lädt nichts", async () => {
    const { log, s, built } = supervise();
    await pass(100);
    s.stop();
    await pass(120_000);
    expect(built()).toBe(1);
    expect(log).toEqual(["SUBSCRIBED#1"]); // the CLOSED of our own removal is not even reported
    expect(client.getChannels()).toHaveLength(0);
    expect(s.rebuildPending).toBe(false);
  });
});
