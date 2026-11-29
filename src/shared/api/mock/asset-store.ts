/**
 * Arquivos (prints) simulados: guardados no IndexedDB do navegador para
 * sobreviverem ao recarregar; sem IndexedDB, ficam só na memória da aba.
 */
import type { Assets } from "@/shared/api/capabilities"

const DB = "si-mock-assets"
const STORE = "blobs"

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function tx<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
  return new Promise((resolve) => {
    try {
      const req = run(db.transaction(STORE, mode).objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(undefined)
    } catch {
      resolve(undefined)
    }
  })
}

export function createLocalAssetStore(prefix = "print"): Assets & {
  clear(): Promise<void>
} {
  const urls = new Map<string, string>()
  const blobs = new Map<string, Blob>()
  let dbp: Promise<IDBDatabase | null> | null = null
  const db = () => (dbp ??= open())

  return {
    async upload(b) {
      const id = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
      blobs.set(id, b)
      const d = await db()
      if (d) await tx(d, "readwrite", (s) => s.put(b, id))
      const url = URL.createObjectURL(b)
      urls.set(id, url)
      return { id, url }
    },
    async url(id) {
      const cached = urls.get(id)
      if (cached) return cached
      const d = await db()
      const b =
        blobs.get(id) ??
        (d ? await tx<Blob>(d, "readonly", (s) => s.get(id)) : undefined)
      if (!b) return null
      const url = URL.createObjectURL(b)
      urls.set(id, url)
      return url
    },
    async clear() {
      for (const u of urls.values()) URL.revokeObjectURL(u)
      urls.clear()
      blobs.clear()
      const d = await db()
      if (d) await tx(d, "readwrite", (s) => s.clear())
    },
  }
}
