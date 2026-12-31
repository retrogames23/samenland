// P4 Stiftungen: the card is read again after EVERY action, a refusal included (stiftAttempt).
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { stiftAttempt } from "./useStiftung";

describe("stiftAttempt: nach jeder Stiftungsaktion wird die Karte neu gelesen", () => {
  it("Erfolg: Rückmeldung, danach neu lesen", async () => {
    const order: string[] = [];
    const ok = await stiftAttempt(async () => { order.push("run"); return true; }, () => order.push("ok"), async () => { order.push("refresh"); });
    expect(ok).toBe(true);
    expect(order).toEqual(["run", "ok", "refresh"]);
  });
  it("Ablehnung (z. B. «price changed»): keine Erfolgsrückmeldung, aber neu lesen – sonst bliebe das veraltete Angebot stehen", async () => {
    const onOk = vi.fn(), refresh = vi.fn(async () => {});
    expect(await stiftAttempt(async () => false, onOk, refresh)).toBe(false);
    expect(onOk).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalledTimes(1);
  });
  it("Fehler in der Aktion: wird weitergereicht, gelesen wird trotzdem", async () => {
    const refresh = vi.fn(async () => {});
    await expect(stiftAttempt(async () => { throw new Error("offline"); }, () => {}, refresh)).rejects.toThrow("offline");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

// The three handlers live in Game.tsx, which no component test mounts. This reads its source so the wiring cannot be
// lost unnoticed: every Stiftung action runs through stiftAttempt, and the re-read books the open days first.
describe("Verdrahtung in Game.tsx: jede Stiftungsaktion läuft über stiftAttempt", () => {
  const src = readFileSync(new URL("../Game.tsx", import.meta.url), "utf8");
  const stiftDo = /const stiftDo = booking\(async \(run: \(\) => Promise<boolean>\) => \{([\s\S]*?)\n  \}\);/.exec(src)?.[1] ?? "";
  it("stiftDo ruft stiftAttempt; neu gelesen wird außerhalb der Erfolgsbedingung, erst Ressourcen, dann Stiftungsübersicht", () => {
    expect(stiftDo).toContain("await stiftAttempt(run,");
    const refresh = /stiftAttempt\(run, [^,]+, async \(\) => \{([^}]*)\}\)/.exec(stiftDo)?.[1] ?? "";
    const calls = [...refresh.matchAll(/await (\w+)\(\)/g)].map((m) => m[1]);
    expect(calls).toEqual(["refreshResources", "refreshCivic", "refreshStiftung"]);
    // no second, success-only path beside it
    expect(stiftDo).not.toMatch(/if \(await run\(\)\)/);
    expect(src.match(/refreshStiftung\(\)/g)?.length).toBe(1);
  });
  it("Öffnen, Einzahlen und Stiften gehen alle durch stiftDo und melden eine Ablehnung mit false", () => {
    for (const name of ["stiftOpenNow", "stiftPay", "stiftCloseNow"]) {
      const body = new RegExp(`const ${name} = \\([^)]*\\) => stiftDo\\(async \\(\\) => \\{([\\s\\S]*?)\\n  \\}\\);`).exec(src)?.[1];
      expect(body, name).toBeTruthy();
      expect(body, name).toMatch(/stiftErr\([^)]*\); return false;/);
      expect(body!.trimEnd().endsWith("return true;"), name).toBe(true);
    }
    // the card is wired to exactly these three
    expect(src).toContain("onOpen={(bau) => void stiftOpenNow(bau)} onDeposit={(bau, n, amount) => void stiftPay(bau, n, amount)} onClose={(bau, max) => void stiftCloseNow(bau, max)}");
  });
});
