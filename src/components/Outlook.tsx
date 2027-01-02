import { RANK_NEED, rankInput } from "@/game/rank";
import { LANDMARKS, STAGES, MONUMENT_KEYS, careMissing, type Seed } from "@/game/world";
import { ITEMS, MONUMENTS, MONUMENT_RANK, canBuy, canBuyWay, monumentRank, type Item } from "@/game/economy";
import { ITEM_RANK } from "@/game/disasters";
import { OUTLOOK } from "@/game/lang/outlook";
import type { DICT, Lang } from "@/game/i18n";
import type { TownWay } from "@/game/character";

type T = (typeof DICT)["de"];

/** What grows by itself in a growth era: organic landmarks follow the town's (time-driven) growth age. Display only, never a purchase gate. */
export function growthUnlocks(stage: number) {
  const lo = STAGES[stage]?.from ?? Infinity, hi = STAGES[stage + 1]?.from ?? Infinity;
  return [...new Set(LANDMARKS.filter((l) => l.at >= lo && l.at < hi && (stage === 0 ? true : l.at > 0)).map((l) => l.kind))];
}
/** What a settlement rank opens in the build menu — rank alone (ITEM_RANK/MONUMENT_RANK), never the town's age. `wann`: map and instant, for the rule of grossbau-ab.ts. Pure. */
export function rankUnlocks(rank: number, charter: string | null | undefined, way: TownWay | undefined, wann?: { realm: string | null | undefined; at: number }) {
  const items = (Object.keys(ITEMS) as Item[]).filter((it) => (ITEM_RANK[it] ?? 0) === rank && canBuy(it, charter as never) && canBuyWay(it, way));
  const monuments = MONUMENT_KEYS.filter((k) => (wann ? monumentRank(k, wann.realm, wann.at) : MONUMENT_RANK[k]) === rank && (!MONUMENTS[k].way || MONUMENTS[k].way === way));
  return { items, monuments };
}
/** Both views side by side for one level: growth (time) and purchases (rank) are computed separately. */
export function stageUnlocks(stage: number, charter: string | null | undefined, way: TownWay | undefined) {
  return { grows: growthUnlocks(stage), ...rankUnlocks(stage, charter, way) };
}

export function Outlook({ t, lang, my, seeds, now, rank, charter, way }: { t: T; lang: Lang; my: Seed; seeds: Seed[]; now: number; rank: number; charter: string | null | undefined; way: TownWay | undefined }) {
  const o = OUTLOOK[lang];
  const inp = rankInput(my, seeds, now);
  const need = RANK_NEED[rank];
  const care = careMissing(my, now);
  const kn = (k: string) => (t as unknown as { kind: Record<string, string> }).kind[k] ?? k;
  const names = (s: number) => {
    const u = rankUnlocks(s, charter, way, { realm: my.realm, at: now });
    return {
      grows: growthUnlocks(s).map(kn),
      unlocks: [...u.items.map((it) => t.items[it]?.[0] ?? it), ...u.monuments.map((k) => t.items[`${k}1`]?.[0] ?? k)],
    };
  };
  const Bar = ({ label, have, want }: { label: string; have: number; want: number }) => want <= 0 ? null : (
    <div>
      <div className="flex justify-between"><span>{label}</span><span>{Math.min(have, want)} / {want}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink/10"><div className={`h-full ${have >= want ? "bg-primary" : "bg-brass"}`} style={{ width: `${Math.min(1, have / want) * 100}%` }} /></div>
    </div>
  );
  const List = ({ s }: { s: number }) => {
    const n = names(s);
    return (
      <div className="space-y-0.5">
        {n.grows.length > 0 && <div><span className="text-muted-foreground">🌱 {o.grows}:</span> {n.grows.join(", ")}</div>}
        {n.unlocks.length > 0 && <div><span className="text-muted-foreground">🔨 {o.unlocks}:</span> {n.unlocks.join(", ")}</div>}
      </div>
    );
  };
  return (
    <div className="rounded-md border border-brass/60 bg-brass/10 p-2 text-xs">
      <div className="font-semibold">🧭 {o.title}</div>
      {!need ? <div className="mt-1 text-primary">{o.max}</div> : (
        <div className="mt-1 space-y-1.5">
          <div className="font-semibold text-wood">{o.next(t.stages[rank + 1] ?? "")}</div>
          <Bar label={o.cit} have={inp.citizens} want={need[0]} />
          <Bar label={o.homes} have={inp.homes} want={need[1]} />
          <Bar label={o.roads} have={inp.roads} want={need[2]} />
          {need[2] > 0 && <div className="text-[11px] text-muted-foreground">⚓ {o.sea}</div>}
          <List s={rank + 1} />
          {care && care.stage <= rank + 1 && (care.food > 0 || care.health > 0) && (
            <div className="rounded border border-wood/40 bg-parchment/40 p-1.5">
              <div className="font-semibold text-wood">🍞 {o.care}</div>
              {care.food > 0 && <div>• {o.food(care.food)} <span className="text-muted-foreground">({o.pick}: {care.foodItems.map((i) => t.items[i]?.[0] ?? i).join(", ")})</span></div>}
              {care.health > 0 && <div>• {o.health(care.health)} <span className="text-muted-foreground">({o.pick}: {care.healthItems.map((i) => t.items[i]?.[0] ?? i).join(", ")})</span></div>}
            </div>
          )}
        </div>
      )}
      <details className="mt-2 border-t border-brass/40 pt-1.5">
        <summary className="cursor-pointer font-semibold">{o.all}</summary>
        <ol className="mt-1 space-y-1.5">
          {STAGES.map((_, s) => {
            const nd = s > 0 ? RANK_NEED[s - 1]! : null;
            return (
              <li key={s} className={s <= rank ? "opacity-70" : ""}>
                <div className="font-semibold">{s <= rank ? "✓" : "○"} {t.stages[s]}{s === rank ? ` · ${o.now}` : ""}</div>
                {nd && <div className="text-muted-foreground">{nd[0]} {o.cit} · {nd[1]} {o.homes}{nd[2] ? ` · ${nd[2]} ${o.roads}` : ""}</div>}
                <List s={s} />
              </li>
            );
          })}
        </ol>
      </details>
    </div>
  );
}
