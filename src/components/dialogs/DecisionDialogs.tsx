// Parchment decision windows split out of Game.tsx (behaviour unchanged).
import { Parchment } from "@/components/hud/Parchment";
import { Button } from "@/components/ui/button";
import { ART } from "@/game/decisions";
import type { DecisionKind } from "@/game/decision-order";
import { DICT, TOWN_CHARACTER, type Lang } from "@/game/i18n";
import { clock } from "@/game/time";
import { townRank } from "@/game/rank";
import { townOf, poseOf, jobKey, type Person } from "@/game/people";
import { BOON_LIMIT, ENCOUNTERS, activeBoons, answerAt, boonOf, boonsFull, encounterPack, pauseBis, resOf, type Decision } from "@/game/encounters";
import { FREUDE_PUNKTE, ersatzActive, ersatzAt, freudeBis, gesundBis } from "@/game/ersatzwirkung";
import { ERSATZ_T } from "@/game/lang/ersatzwirkung";
import { ENCOUNTER_PACK } from "@/game/lang/encounter-pack";
import { DORFFRAGEN_T } from "@/game/lang/dorffragen";
import { pendingAll, isCommons, commonsVoices, adviceIdx, bakeCost } from "@/game/commons";
import { COMMONS_TEXT } from "@/game/lang/commons";
import { fillLife } from "@/game/lang/village-life";
import { townCharacter, type TownWay } from "@/game/character";
import {
  effAge, roadCandidates, roadHours, roadBuilding, charterReady, CHARTER_PATHS, PACTS,
  type Seed, type CharterPath, type PactKind,
} from "@/game/world";

type T = (typeof DICT)["de"];
type Later = (k: DecisionKind, ms?: number) => void;

export const PATH_ICON: Record<string, string> = { trade: "⚖️", craft: "🔨", culture: "📜", farm: "🌾" };
export const CHAR_ICON: Record<TownWay, string> = { grain: "🌾", workshop: "⚒", gateway: "⚓" };
const wayOf = (p: { x: number; y: number }) => townCharacter(p).main;
/** How much of a delivery fits into the free room of the store. */
const fitting = (r: { wood: number; stone: number }, room: { wood: number; stone: number }) => Math.max(0, Math.min(r.wood, room.wood)) + Math.max(0, Math.min(r.stone, room.stone));
/** An answer is refused on the spot only when it costs more than the confirmed chest (free and gaining answers always pass). */
export const answerBlocked = (cost: number, cash: number) => cost > cash;

export function EncounterDialog({ t, lang, my, seeds, slow, cash, store, later, decide, focus, setWho }: {
  t: T; lang: Lang; my: Seed; seeds: Seed[]; slow: number; cash: number;
  /** free room in the own store (wood, stone), null while unknown or where wood and stone do not run */
  store: { wood: number; stone: number } | null;
  later: Later; decide: (event: string, choice: string, cost: number) => void;
  focus: (x: number, y: number) => void; setWho: (p: Person) => void;
}) {
  const ev = pendingAll(my, my.decisions ?? [], clock(), effAge(my, seeds, clock()), townRank(my, seeds, slow));
  // Begegnungspaket: price and effect as offered to this village now (encounters.ts answerAt), the limit of six
  // running boons and the pause between resource deals — the same refusals the server and the database give
  const nowE = clock(), pt = ENCOUNTER_PACK[lang], ft = DORFFRAGEN_T[lang], ds = my.decisions ?? [];
  const full = boonsFull(ds, my.realm, nowE), running = activeBoons(ds, my.realm, nowE);
  // Ersatzwirkungen (ersatzwirkung.ts, switched off): material, Wohlstand and health instead of growth
  const et = ERSATZ_T[lang], neu = ersatzActive(my.realm, nowE), freude = freudeBis(my, nowE), gesund = gesundBis(my, nowE);
  const gabe = (r: { wood: number; stone: number }) => (r.stone ? (r.wood ? pt.res(r.wood, r.stone) : et.stein(r.stone)) : ft.wood(r.wood));
  const beigabe = (a: { freude?: number; gesund?: number } | undefined) => [a?.freude ? et.freude(FREUDE_PUNKTE, a.freude / 24) : "", a?.gesund ? et.gesund(a.gesund / 24) : ""];
  const fxText = (e: string, c: string) => {
    const a = answerAt(e, c, my.realm, nowE)!;
    if (a.res || a.freude || a.gesund) return [a.res ? gabe(a.res) : "", ...beigabe(a)].filter(Boolean).join(" · ");
    return a.fx ? `${t.enc.growth(Math.round(a.fx.growth * 100))} · ${t.enc.lasts(a.fx.h)}` : "";
  };
  /** Why an answer is closed (null: open). */
  const closed = (e: string, c: string): string | null => {
    const a = answerAt(e, c, my.realm, nowE)!;
    if (a.fx && full) return pt.full;
    const p = pauseBis(e, c, ds, my.realm, nowE);
    if (p !== null) return (ersatzAt(e, c, my.realm, nowE) ? et : pt).pause(Math.max(1, Math.ceil((p - nowE) / 864e5)));
    if (a.res && a.cost > 0 && store && fitting(a.res, store) <= 0) return pt.storeFull; // a free gift is never refused, what does not fit is lost
    return null;
  };
  /** A delivery that fits only in part says so before the answer. */
  const partly = (e: string, c: string): string | null => {
    const a = answerAt(e, c, my.realm, nowE)!;
    if (!a.res || !store || (store.wood >= a.res.wood && store.stone >= a.res.stone)) return null;
    const w = Math.max(0, Math.min(a.res.wood, store.wood)), s = Math.max(0, Math.min(a.res.stone, store.stone));
    return w + s <= 0 ? pt.storeFull : a.res.stone ? pt.fits(w, s) : ft.fits(w);
  };
  /** What an answer cost and brought, for the chronicle. */
  const outcome = (d: Decision): string => {
    const b = boonOf(d, my.realm), r = resOf(d, my.realm);
    return [d.cost > 0 ? ft.paid(t.taler(d.cost)) : d.cost < 0 ? t.enc.gain(-d.cost) : "", b ? `${t.enc.growth(Math.round(b.growth * 100))}, ${t.enc.lasts(b.h)}` : "", r ? ft.upTo(gabe(r)) : "", ...beigabe(ersatzAt(d.event, d.choice, my.realm, d.at))].filter(Boolean).join(" · ");
  };
  const created = Date.parse(my.created_at);
  return (
    <Parchment image={ev ? ART[ev] : undefined} title={ev ? t.enc.events[ev]![0] : t.enc.title} later={t.enc.later} onLater={() => later("encounter")}>
      {!ev ? <p className="mt-2 text-sm text-muted-foreground">{t.enc.decided}</p> : (
        <>
          {(() => {
            const w = ev === "wedding" ? townOf(my, seeds, clock()).weddings.filter((x) => x.at <= clock()).pop() : undefined;
            const live = w && clock() - w.at < 3 * 3600e3;
            return <>
              <p className="mt-2 text-center font-display text-xl leading-snug">{live ? t.enc.couple(`${w.a.first} ${w.a.last}`, `${w.b.first} ${w.b.maiden ?? w.b.last}`) : isCommons(ev) ? (() => { const v = commonsVoices(ev, townOf(my, seeds, clock()).people, (my.decisions ?? []).filter((d) => isCommons(d.event)).length); const nm = (p: Person | null) => p ? `${p.first} ${p.last}` : null; return fillLife(t.enc.events[ev]![1], nm(v.asker), nm(v.other), lang); })() : t.enc.events[ev]![1]}</p>
              {isCommons(ev) && (() => {
                const ct = COMMONS_TEXT[lang], nw = clock(), tw = townOf(my, seeds, nw);
                const n = (my.decisions ?? []).filter((d) => isCommons(d.event)).length;
                const v = commonsVoices(ev, tw.people, n);
                const jobOf = (p: Person) => t.job[jobKey(p)]?.[p.sex === "f" ? 0 : 1] ?? p.job;
                const show = (p: Person) => { const tw2 = townOf(my, seeds, clock()), q = tw2.people.find((x) => x.id === p.id); const z = q ? poseOf(q, tw2, seeds, clock()) : null; later("encounter", 6e4); if (z) focus(z.x, z.y); if (q) setWho(q); };
                return <>
                  {v.asker && <p className="mt-2 text-center text-xs text-muted-foreground">{ct.asks(`${v.asker.first} ${v.asker.last}`, jobOf(v.asker))} <button type="button" className="hit relative underline decoration-dotted" onClick={() => show(v.asker!)}>{ct.find}</button></p>}
                  {v.advisor && <div className="mt-3 rounded-md border border-brass/50 bg-brass/10 p-2 text-sm">
                    <div className="text-xs font-semibold text-wood">{ct.counsel(`${v.advisor.first} ${v.advisor.last}`, v.herb ? ct.roles.herb : ct.roles.elder)}</div>
                    <div className="italic">{ct.advice[ev]?.[adviceIdx(nw)]}</div>
                  </div>}
                </>;
              })()}
              {live && <div className="mt-2 text-center"><button type="button" className="rounded-md border-2 border-brass px-3 py-1 text-sm font-semibold text-wood hover:bg-brass/20" onClick={() => { const nw = clock(), tw = townOf(my, seeds, nw), p = tw.people.find((q) => q.id === w.a.id); const z = p ? poseOf(p, tw, seeds, nw) : null; later("encounter", 6e4); if (z) focus(z.x, z.y); if (p) setWho(p); }}>{t.enc.look}</button></div>}
            </>;
          })()}
          <div className="mt-4 grid gap-2">
            {Object.keys(ENCOUNTERS[ev]).map((c) => {
              const cost = bakeCost(my, ev, c, answerAt(ev, c, my.realm, nowE)!.cost), poor = answerBlocked(cost, cash), fx = fxText(ev, c), shut = closed(ev, c), part = shut ? null : partly(ev, c);
              return (
                <button key={c} type="button" disabled={poor || !!shut} onClick={() => decide(ev, c, cost)} className="rounded-md border-2 border-border p-2 text-left hover:border-brass hover:bg-brass/20 disabled:opacity-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-wood">{t.enc.choices[`${ev}:${c}`]}</span>
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums">{cost > 0 ? t.taler(cost) : cost < 0 ? t.enc.gain(-cost) : t.enc.free}</span>
                  </div>
                  {(fx || poor || shut) && <div className="text-xs text-muted-foreground">{shut ? `${fx ? `${fx} – ` : ""}${shut}` : poor ? t.enc.poor : fx}</div>}
                  {part && <div className="text-xs text-muted-foreground">{part}</div>}
                </button>
              );
            })}
          </div>
        </>
      )}
      {neu && (freude !== null || gesund !== null) && <ul className="mt-4 rounded-md border border-brass/50 bg-brass/10 p-2 text-xs text-muted-foreground">
        {freude !== null && <li>{et.laeuftFreude(FREUDE_PUNKTE, pt.left((freude - nowE) / 3.6e6))}</li>}
        {gesund !== null && <li>{et.laeuftGesund(pt.left((gesund - nowE) / 3.6e6))}</li>}
      </ul>}
      {!neu && (running.length > 0 || encounterPack(my.realm, nowE)) && <div className="mt-4 rounded-md border border-brass/50 bg-brass/10 p-2 text-xs">
        <div className="font-semibold text-wood">{encounterPack(my.realm, nowE) ? pt.running(running.length, BOON_LIMIT) : pt.running(running.length, running.length)}</div>
        {running.length === 0 ? <div className="text-muted-foreground">{pt.none}</div> : (
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {running.map((d) => { const b = boonOf(d, my.realm)!; return (
              <li key={d.at}>{t.enc.choices[`${d.event}:${d.choice}`]}: {t.enc.growth(Math.round(b.growth * 100))} · {pt.left((d.at + b.h * 3.6e6 - nowE) / 3.6e6)}</li>
            ); })}
          </ul>
        )}
      </div>}
      <h3 className="mt-5 font-display text-2xl text-wood">{t.enc.chronicle}</h3>
      {(my.decisions ?? []).length === 0 ? <p className="text-xs text-muted-foreground">{t.enc.none}</p> : (
        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          {[...(my.decisions ?? [])].reverse().slice(0, 8).map((d) => (
            <li key={d.at}>{t.enc.dayN(Math.floor((d.at - created) / 86400000) + 1)}: {t.enc.events[d.event]?.[0]} – {t.enc.choices[`${d.event}:${d.choice}`]}{outcome(d) && <span className="block ps-3">{outcome(d)}</span>}</li>
          ))}
        </ul>
      )}
    </Parchment>
  );
}

export function RoadDialog({ t, lang, my, seeds, now, charters, pick, setPick, later, focus, seal }: {
  t: T; lang: Lang; my: Seed; seeds: Seed[]; now: number; charters: { seed_id: string; path: string }[];
  pick: string | null; setPick: (id: string) => void; later: Later; focus: (x: number, y: number) => void; seal: () => void;
}) {
  const list = roadCandidates(my, seeds);
  return (
    <Parchment image={ART["road"]} title={t.road.title} later={t.enc.later} onLater={() => later("road")}>
      <p className="mt-2 text-sm text-center">{t.road.intro}</p>
      {list.length === 0 ? <p className="mt-4 text-sm font-semibold">{t.road.none}</p> : (
        <>
          <div className="mt-4 grid gap-2">
            {list.map((o) => {
              const c = wayOf(o), ch = charters.find((x) => x.seed_id === o.id)?.path;
              return (
                <div key={o.id} onClick={() => setPick(o.id)} className={`flex cursor-pointer items-center gap-2 rounded-md border-2 p-2 ${pick === o.id ? "border-brass bg-brass/20" : "border-border"}`}>
                  <button type="button" aria-pressed={pick === o.id} onClick={() => setPick(o.id)} className="flex-1 py-1 text-left">
                    <div className="font-semibold text-wood">{o.name}</div>
                    <div className="text-xs text-muted-foreground">{t.road.dist(Math.round(Math.hypot(o.x - my.x, o.y - my.y)))} · ⏳ {roadHours(my, o)} h · {CHAR_ICON[c]} {TOWN_CHARACTER[lang].names[c]}{ch ? ` · ${PATH_ICON[ch]} ${t.charter.paths[ch]![0]}` : ""}</div>
                  </button>
                  <Button size="sm" variant="secondary" onClick={() => { focus(o.x, o.y); later("road"); }}>{t.road.look}</Button>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{t.road.final}</span>
            <Button disabled={!pick || !!roadBuilding(my, now, seeds)} onClick={seal}>{t.road.seal}</Button>
          </div>
        </>
      )}
    </Parchment>
  );
}

export function PactDialog({ t, my, partner, pick, setPick, later, seal }: {
  t: T; my: Seed; partner: Seed; pick: PactKind | null; setPick: (p: PactKind) => void; later: Later; seal: () => void;
}) {
  const theirs = (partner.votes ?? []).filter((v) => v.partner === my.id).sort((a, b) => b.at - a.at)[0];
  return (
    <Parchment image={ART["charter"]} title={t.twin.title(my.name, partner.name)} later={t.enc.later} onLater={() => later("pact")}>
      <p className="mt-2 text-sm text-center">{t.twin.intro}</p>
      {theirs && <p className="mt-2 text-center text-sm font-semibold">{t.twin.partnerChose(t.twin.pacts[theirs.pact]![0])}</p>}
      <div className="mt-4 grid gap-2">
        {PACTS.map((p) => (
          <button key={p} type="button" aria-pressed={pick === p} onClick={() => setPick(p)}
            className={`rounded-md border-2 p-2 text-left ${pick === p ? "border-brass bg-brass/20" : "border-border hover:border-brass/60"}`}>
            <div className="font-semibold text-wood">{t.twin.pacts[p]![0]}</div>
            <div className="text-xs text-muted-foreground">{t.twin.pacts[p]![1]}</div>
          </button>
        ))}
      </div>
      <div className="mt-4 flex justify-end"><Button disabled={!pick} onClick={seal}>{t.twin.seal}</Button></div>
    </Parchment>
  );
}

export function CharterDialog({ t, my, now, pick, setPick, later, seal }: {
  t: T; my: Seed; now: number; pick: CharterPath | null; setPick: (p: CharterPath) => void; later: Later; seal: () => void;
}) {
  return (
    <Parchment wide image={ART["charter"]} title={`${t.charter.title} · ${my.name}`} later={t.enc.later} onLater={() => later("charter")}>
      <p className="mt-2 text-sm text-center">{t.charter.intro}</p>
      {!charterReady(my.created_at, now) ? (
        <p className="mt-4 text-sm font-semibold">{t.charter.locked}</p>
      ) : (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {CHARTER_PATHS.map((p) => {
              const [name, style, bonus, builds] = t.charter.paths[p]!;
              return (
                <button key={p} type="button" onClick={() => setPick(p)} aria-pressed={pick === p}
                  className={`rounded-md border-2 p-3 text-left transition ${pick === p ? "border-brass bg-brass/20" : "border-border hover:border-brass/60"}`}>
                  <div className="font-display text-2xl leading-none text-wood">{PATH_ICON[p]} {name}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{style}</div>
                  <div className="mt-2 text-xs"><b>+</b> {bonus}</div>
                  <div className="mt-1 text-xs"><b>{t.charter.buildings}:</b> {builds}</div>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-xs text-muted-foreground">{t.charter.final}</span>
            <Button disabled={!pick} onClick={seal}>{t.charter.sealBtn}</Button>
          </div>
        </>
      )}
    </Parchment>
  );
}
