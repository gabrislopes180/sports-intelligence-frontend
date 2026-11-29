import { lineMargin, type Side } from "./stats"

/** Mercados sim/não decididos por contagem (≥ 1 = sim). */
const COUNT_YES_NO = new Set(["anytime_td"])

/** Resultado determinístico a partir do valor real (o modelo nunca decide acerto/erro). */
export function decide(
  side: Side | null,
  line: number | string | null,
  market: string | null,
  actual: number
): "hit" | "miss" | "push" | null {
  if (side === "over" || side === "under") {
    const m = lineMargin(side, line, actual)
    if (m === null) return null
    return m > 0 ? "hit" : m < 0 ? "miss" : "push"
  }
  if ((side === "yes" || side === "no") && market && COUNT_YES_NO.has(market)) {
    const happened = actual >= 1
    return (side === "yes") === happened ? "hit" : "miss"
  }
  return null
}
