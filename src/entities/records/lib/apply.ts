import type { Store } from "../model/core"
import type { Write } from "./prepare"

/** Remove `undefined` (o banco aceita só JSON). */
export const plain = (d: unknown) =>
  JSON.parse(JSON.stringify(d)) as Record<string, unknown>

/** Aplica as gravações a uma cópia do banco (reflexo imediato na tela, antes da confirmação). */
export function applyWritesToStore(store: Store, writes: Write[]): Store {
  const next = { ...store } as unknown as Record<string, { id: string }[]>
  for (const w of writes) {
    const list = [...(next[w.collection] ?? [])]
    const i = list.findIndex((d) => d.id === w.doc_id)
    if (w.op === "delete") {
      if (i >= 0) list.splice(i, 1)
    } else if (i >= 0) list[i] = plain(w.data) as { id: string }
    else list.push(plain(w.data) as { id: string })
    next[w.collection] = list
  }
  return next as unknown as Store
}
