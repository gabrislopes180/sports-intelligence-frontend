/**
 * Pesquisas pedidas pelo aplicativo. Cada pesquisa é um documento em `research`,
 * com auditoria, executado por uma sessão do Claude Code (conector oficial).
 */
import { SCHEMA_VERSION, ResearchSchema, type Research } from "../model/schema"
import { audit, type Prepared } from "./prepare"
import { rand, stamp, type Store } from "../model/core"

export function prepareResearchCreate(
  request: string,
  assetIds: string[],
  now = new Date()
): Prepared {
  const text = request.trim()
  if (!text) throw new Error("Escreva o que deve ser pesquisado.")
  const id = `RQ-${stamp(now)}-${rand()}`
  const doc = ResearchSchema.parse({
    id,
    schema: SCHEMA_VERSION,
    request: text,
    status: "starting",
    session_id: null,
    asset_ids: assetIds,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    is_test: false,
  })
  return {
    writes: [
      { op: "set", collection: "research", doc_id: id, data: doc },
      audit(
        now,
        "create",
        [{ collection: "research", doc_id: id }],
        `Pesquisa ${id}: ${text.slice(0, 80)}`,
        false
      ),
    ],
    summary: `${id} criada`,
    ids: { research: [id] },
  }
}

export function prepareResearchUpdate(
  store: Store,
  id: string,
  patch: Partial<
    Pick<
      Research,
      | "status"
      | "session_id"
      | "report"
      | "error"
      | "finished_at"
      | "analysis_ids"
      | "asset_ids"
      | "usage"
      | "reused_from"
    >
  >,
  now = new Date()
): Prepared {
  const cur = store.research.find((r) => r.id === id)
  if (!cur) throw new Error(`Pesquisa ${id} não encontrada.`)
  const next = ResearchSchema.parse({
    ...cur,
    ...patch,
    updated_at: now.toISOString(),
  })
  return {
    writes: [
      { op: "set", collection: "research", doc_id: id, data: next },
      audit(
        now,
        "update",
        [{ collection: "research", doc_id: id, before: cur }],
        `Pesquisa ${id}: ${patch.status ?? "atualizada"}`,
        false
      ),
    ],
    summary: `${id} atualizada`,
    ids: { research: [id] },
  }
}
