// P4 Stiftungen: the card is read again after EVERY action, a refusal included (stiftAttempt).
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
