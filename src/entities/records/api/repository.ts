/**
 * Acesso ao banco de registros pelo contrato `DocumentDb` (simulado hoje, real depois).
 * Gravações chegam já validadas por `prepare*` — as mesmas regras do `./si`.
 */
import { capabilities } from "@/shared/api"

import { COLLECTIONS, type Collection } from "../model/collections"
import { emptyStore, type Store } from "../model/core"
import { plain } from "../lib/apply"
import type { Write } from "../lib/prepare"

const need = () => {
  if (!capabilities.db)
    throw new Error("Banco indisponível nesta visualização.")
  return capabilities.db
}

type Docs = { id: string }[]

/** Acompanha cada coleção; devolve a função que encerra o acompanhamento. */
export function watchCollections(
  onChange: (collection: Collection, docs: Docs) => void,
  onError: (e: unknown) => void
) {
  const db = need()
  const stops = COLLECTIONS.map((c) =>
    db.collection(c).onSnapshot(
      (snap) =>
        onChange(
          c,
          snap.docs.map((d) => ({ ...d.data(), id: d.id }))
        ),
      onError
    )
  )
  return () => stops.forEach((s) => s())
}

/** Leitura completa (primeiro retrato de todas as coleções). */
export function fetchStore(): Promise<Store> {
  return new Promise((resolve, reject) => {
    const store = emptyStore() as unknown as Record<string, Docs>
    const loaded = new Set<string>()
    let stop: (() => void) | null = null
    let done = false
    const finish = () => {
      done = true
      stop?.()
    }
    try {
      stop = watchCollections(
        (c, docs) => {
          if (done) return
          store[c] = docs
          loaded.add(c)
          if (loaded.size === COLLECTIONS.length) {
            finish()
            resolve(store as unknown as Store)
          }
        },
        (e) => {
          finish()
          reject(e)
        }
      )
      if (done) stop()
    } catch (e) {
      reject(e)
    }
  })
}

/**
 * Aplica, em ordem, as gravações. O banco não tem transação entre documentos:
 * se uma falhar no meio, a mensagem lista o que foi gravado e a verificação de
 * integridade (Ajustes) aponta a lacuna.
 */
export async function applyWrites(writes: Write[]) {
  const db = need()
  const done: string[] = []
  for (const w of writes) {
    const ref = db.doc(`${w.collection}/${w.doc_id}`)
    try {
      if (w.op === "delete") await ref.delete()
      else await ref.set(plain(w.data))
      done.push(`${w.collection}/${w.doc_id}`)
    } catch (e) {
      const why = (e as { message?: string })?.message ?? String(e)
      throw new Error(
        `Gravação interrompida em ${w.collection}/${w.doc_id} (${why}). ${done.length ? `Já gravados: ${done.join(", ")}.` : "Nada foi gravado."}`
      )
    }
  }
  return done
}
