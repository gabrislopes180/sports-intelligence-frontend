import type { Research, Store } from "@/entities/records"
import { normalize } from "@/shared/lib/format"

const STOP = new Set(
  "analise analisar faca pesquisa scouting principalmente sobre jogo jogos hoje com para dos das de da do e o a os as em no na x vs contra".split(
    " "
  )
)
const terms = (s: string) =>
  new Set(
    normalize(s)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2 && !STOP.has(t))
  )

/** Pesquisa recente (até 3 dias) com pedido parecido — para reaproveitar em vez de abrir outra. */
export function similarRecent(
  store: Store,
  text: string,
  now = Date.now()
): Research | null {
  const a = terms(text)
  if (!a.size) return null
  const cutoff = now - 3 * 86400000
  let best: { r: Research; s: number } | null = null
  for (const r of store.research) {
    if (
      r.is_test ||
      !r.session_id ||
      r.status === "failed" ||
      Date.parse(r.created_at) < cutoff
    )
      continue
    const b = terms(r.request)
    const inter = [...a].filter((t) => b.has(t)).length
    const s = inter / Math.min(a.size, b.size || 1)
    if (inter >= 2 && s >= 0.5 && (!best || s > best.s)) best = { r, s }
  }
  return best?.r ?? null
}

/** Leitura mais recente do limite do plano, entre as pesquisas medidas. */
export function lastMeasuredUsage(store: Store) {
  return store.research
    .filter((r) => r.usage?.rate_limit?.status)
    .sort((a, b) =>
      (b.usage!.measured_at ?? "").localeCompare(a.usage!.measured_at ?? "")
    )[0]?.usage
}
