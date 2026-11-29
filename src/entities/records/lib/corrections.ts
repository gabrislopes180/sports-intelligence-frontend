/**
 * Visão corrigida para consultas.
 * Análises, previsões e avaliações de linha são imutáveis: uma correção não altera o registro gravado,
 * fica em `corrections`. Para que as consultas reflitam a correção, aplicamos a última correção
 * (por created_at) de cada campo sobre uma CÓPIA. A verificação de integridade continua usando o
 * original (hash). Apostas, seleções e resultados já recebem a correção no próprio registro.
 */
import type { Correction } from "../model/schema"
import type { Store } from "../model/core"

const OVERLAY = ["analyses", "predictions", "line_evals"] as const

export function applyCorrections(store: Store): Store {
  if (!store.corrections.length) return store
  const latest = new Map<string, { value: unknown; at: string }>()
  for (const c of store.corrections as unknown as Correction[]) {
    if (!(OVERLAY as readonly string[]).includes(c.target_collection)) continue
    const k = `${c.target_collection}\u0000${c.target_id}\u0000${c.field}`
    const prev = latest.get(k)
    if (!prev || c.created_at >= prev.at)
      latest.set(k, { value: c.new_value, at: c.created_at })
  }
  if (!latest.size) return store
  const out = { ...store } as unknown as Record<
    string,
    Record<string, unknown>[]
  >
  for (const col of OVERLAY) {
    out[col] = (store[col] as unknown as Record<string, unknown>[]).map((d) => {
      let copy: Record<string, unknown> | null = null
      for (const [k, v] of latest) {
        const [c, id, field] = k.split("\u0000")
        if (c === col && id === d.id) (copy ??= { ...d })[field] = v.value
      }
      return copy ?? d
    })
  }
  return out as unknown as Store
}
