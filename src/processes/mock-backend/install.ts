/**
 * Backend simulado do app enquanto o real não existe. Registra as mesmas
 * capacidades do protótipo (banco, arquivos, downloads, Claude, conector de
 * pesquisa) sobre o navegador: os registros ficam no localStorage, os prints no
 * IndexedDB e as pesquisas seguem um roteiro com relatórios reais salvos.
 */
import {
  capabilities,
  createBrowserDownloads,
  createLocalAssetStore,
  createLocalDocumentDb,
  registerCapabilities,
} from "@/shared/api"

import { createMockSample } from "./claude-sample"
import { createMockResearchEngine } from "./research-engine"
import seed from "./seed.json"

const STORAGE_KEY = "si.mock-db.v1"

let installed = false

export function installMockBackend() {
  if (installed || typeof window === "undefined") return
  installed = true
  const db = createLocalDocumentDb({
    storageKey: STORAGE_KEY,
    seed: () => (seed as { store: Record<string, { id: string }[]> }).store,
  })
  const assets = createLocalAssetStore("demo-print")
  const mcp = createMockResearchEngine(db)
  registerCapabilities({
    db,
    assets,
    downloads: createBrowserDownloads(),
    sample: createMockSample(),
    mcp,
    maintenance: {
      async resetData() {
        mcp.clear()
        await assets.clear()
        db.reset()
      },
    },
  })
}

export const backendReady = () => !!capabilities.db
