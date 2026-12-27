import type { Lang } from "@/game/i18n";
import { NAHRUNG_LAGE } from "@/game/lang/nahrung-lage";
import type { Lage } from "@/lib/versorgungslage.server";
import { Bar, Card, KV } from "./primitives";

/** Dorf › Lage: the village's real food (FT5, docs/ft5-nahrung-sichtbar.md). Shows booked and computed values, derives nothing. */
export function FoodCard({
  lang,
  lage,
  fmt,
}: {
  lang: Lang;
  lage: NonNullable<Lage>;
  fmt: (n: number) => string;
}) {
  const u = NAHRUNG_LAGE[lang];
  if (lage.art === "schonfrist")
    return (
      <Card title={u.title}>
        <div style={{ lineHeight: 1.35 }}>{u.schonfrist(lage.tage)}</div>
      </Card>
    );
  const verdict =
    lage.neue > 0 || lage.grenzeZuzug === "kurve" ? u.verdict.frei : u.verdict[lage.grenzeZuzug];
  return (
    <Card title={u.title}>
      <div className="u-row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
        <span>{u.store}</span>
        <b>{u.sheaves(fmt(lage.getreide), fmt(lage.grenze))}</b>
      </div>
      <Bar value={lage.getreide} max={lage.grenze} tone="brass" />
      <div style={{ marginTop: 8 }}>
        {lage.mehl > 0 && <KV label={u.flour}>{fmt(lage.mehl)}</KV>}
        {lage.kaese > 0 && <KV label={u.cheese}>{fmt(lage.kaese)}</KV>}
        {lage.reichtTage !== 0 && (
          <KV label={u.lasts}>{lage.reichtTage === null ? u.year : u.days(lage.reichtTage)}</KV>
        )}
      </div>
      <div style={{ marginTop: 8, lineHeight: 1.35 }}>{verdict}</div>
      <div className="u-mut" style={{ marginTop: 6, fontSize: 13 }}>
        {u.note(lage.tag)}
      </div>
    </Card>
  );
}
