/**
 * Banco de documentos simulado no navegador: coleções em memória, persistidas
 * no localStorage e inicializadas por uma carga (seed) na primeira visita.
 * Implementa o mesmo contrato do banco real (doc/set/delete + onSnapshot).
 */
import type { DocumentDb, Snapshot } from "@/shared/api/capabilities"
import { readLocal, removeLocal, writeLocal } from "@/shared/lib/storage"

type Doc = Record<string, unknown>
type Seed = Record<string, { id: string }[]>

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

export type LocalDocumentDb = DocumentDb & {
  /** Cópia atual de uma coleção (leitura síncrona, para outras simulações). */
  peek(collection: string): Doc[]
  /** Volta ao conteúdo da carga inicial. */
  reset(): void
}

export function createLocalDocumentDb(opts: {
  storageKey: string
  seed: () => Seed
  /** Atraso da primeira leitura, como um banco remoto. */
  latencyMs?: number
}): LocalDocumentDb {
  const { storageKey, seed, latencyMs = 120 } = opts
  let mem: Record<string, Map<string, Doc>> = {}
  const listeners: Record<string, ((s: Snapshot) => void)[]> = {}

  const load = (data: Seed) => {
    mem = {}
    for (const [c, docs] of Object.entries(data))
      mem[c] = new Map(docs.map((d) => [d.id, clone(d) as Doc]))
  }
  const persist = () => {
    const out: Record<string, Doc[]> = {}
    for (const [c, m] of Object.entries(mem)) out[c] = [...m.values()]
    writeLocal(storageKey, JSON.stringify(out))
  }

  const saved = readLocal(storageKey)
  try {
    load(saved ? (JSON.parse(saved) as Seed) : seed())
  } catch {
    load(seed())
  }

  const snap = (c: string): Snapshot => ({
    docs: [...(mem[c] ?? new Map()).entries()].map(([id, d]) => ({
      id,
      data: () => clone(d),
    })),
  })
  const emit = (c: string) =>
    setTimeout(() => (listeners[c] ?? []).forEach((f) => f(snap(c))), 0)

  return {
    doc(path) {
      const [c, id] = path.split("/")
      return {
        async set(d) {
          ;(mem[c] ??= new Map()).set(id, clone(d))
          persist()
          emit(c)
        },
        async delete() {
          mem[c]?.delete(id)
          persist()
          emit(c)
        },
      }
    },
    collection(c) {
      return {
        onSnapshot(ok) {
          ;(listeners[c] ??= []).push(ok)
          const t = setTimeout(() => ok(snap(c)), latencyMs)
          return () => {
            clearTimeout(t)
            listeners[c] = (listeners[c] ?? []).filter((f) => f !== ok)
          }
        },
      }
    },
    peek: (c) => [...(mem[c]?.values() ?? [])].map(clone),
    reset() {
      removeLocal(storageKey)
      load(seed())
      for (const c of Object.keys(listeners)) emit(c)
    },
  }
}
