/**
 * Verificação de integridade da cópia local do banco.
 * Detecta: documentos fora do esquema, previsões/análises alteradas depois de
 * gravadas (hash), apostas duplicadas, seleções órfãs, contagens divergentes,
 * resultados sem alvo e gravações sem registro de auditoria.
 */
import { COLLECTIONS, SCHEMAS, type Collection } from "../model/schema"
import { contentHash, type Store } from "../model/core"

export interface Problem {
  level: "error" | "warning"
  collection: Collection | "geral"
  id: string
  message: string
}

export function checkIntegrity(store: Store): Problem[] {
  const out: Problem[] = []
  const all = store as unknown as Record<Collection, Record<string, unknown>[]>

  for (const c of COLLECTIONS) {
    for (const d of all[c]) {
      const r = (
        SCHEMAS[c] as {
          safeParse: (x: unknown) => {
            success: boolean
            error?: { issues: { path: PropertyKey[]; message: string }[] }
          }
        }
      ).safeParse(d)
      if (!r.success) {
        out.push({
          level: "error",
          collection: c,
          id: String(d.id),
          message: `fora do esquema: ${r.error!.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
        })
      }
    }
  }

  for (const c of ["analyses", "predictions"] as const) {
    for (const d of store[c]) {
      if (d.content_hash && contentHash(d) !== d.content_hash) {
        out.push({
          level: "error",
          collection: c,
          id: d.id,
          message: "conteúdo diferente do original gravado (hash não confere)",
        })
      }
    }
  }

  const byKey = new Map<string, string[]>()
  for (const b of store.bets) {
    // Registros de referência sem valor/odd/seleções não têm chave significativa.
    if (
      b.record_status === "duplicate" ||
      b.stake === null ||
      b.selections_count === 0
    )
      continue
    const l = byKey.get(b.dedupe_key) ?? []
    l.push(b.id)
    byKey.set(b.dedupe_key, l)
  }
  for (const [, ids] of byKey) {
    if (ids.length > 1)
      out.push({
        level: "error",
        collection: "bets",
        id: ids.join(", "),
        message: "possível aposta duplicada (mesma chave)",
      })
  }

  const betIds = new Set(store.bets.map((b) => b.id))
  const selCount = new Map<string, number>()
  for (const s of store.selections) {
    if (!betIds.has(s.bet_id))
      out.push({
        level: "error",
        collection: "selections",
        id: s.id,
        message: `aposta ${s.bet_id} não existe (gravação interrompida?)`,
      })
    selCount.set(s.bet_id, (selCount.get(s.bet_id) ?? 0) + 1)
  }
  for (const b of store.bets) {
    const n = selCount.get(b.id) ?? 0
    if (n !== b.selections_count) {
      out.push({
        level: "error",
        collection: "bets",
        id: b.id,
        message: `selections_count=${b.selections_count}, mas há ${n} seleção(ões) gravada(s)`,
      })
    }
    if (
      b.record_status === "confirmed" &&
      b.status !== "pending" &&
      b.payout === null
    ) {
      out.push({
        level: "warning",
        collection: "bets",
        id: b.id,
        message:
          "resolvida sem retorno: fica fora dos totais até ser informado",
      })
    }
    if (b.payout_kind === "derived")
      out.push({
        level: "warning",
        collection: "bets",
        id: b.id,
        message: "retorno apenas derivado (fora dos totais)",
      })
  }

  const targets = new Set([
    ...store.predictions.map((p) => p.id),
    ...store.selections.map((s) => s.id),
  ])
  for (const r of store.results) {
    if (!targets.has(r.target_id))
      out.push({
        level: "error",
        collection: "results",
        id: r.id,
        message: `alvo ${r.target_id} não existe`,
      })
  }
  const predIds = new Set(store.predictions.map((p) => p.id))
  for (const p of store.predictions) {
    if (p.analysis_id && !store.analyses.some((a) => a.id === p.analysis_id)) {
      out.push({
        level: "error",
        collection: "predictions",
        id: p.id,
        message: `análise ${p.analysis_id} não existe`,
      })
    }
  }
  for (const e of store.line_evals) {
    if (e.prediction_id && !predIds.has(e.prediction_id))
      out.push({
        level: "warning",
        collection: "line_evals",
        id: e.id,
        message: `previsão ${e.prediction_id} não existe`,
      })
  }

  // Toda gravação deve constar da auditoria.
  const total = COLLECTIONS.filter((c) => c !== "audit").reduce(
    (n, c) => n + all[c].length,
    0
  )
  if (store.audit.length === 0 && total > 0) {
    out.push({
      level: "warning",
      collection: "audit",
      id: "-",
      message:
        "coleção audit não sincronizada (ou vazia): sincronize-a para conferir a auditoria",
    })
    return out
  }
  const audited = new Set<string>()
  for (const a of store.audit) {
    for (const e of (a.entries as { collection: string; doc_id: string }[]) ??
      [])
      audited.add(`${e.collection}/${e.doc_id}`)
  }
  for (const c of COLLECTIONS) {
    if (c === "audit") continue
    for (const d of all[c]) {
      if (!audited.has(`${c}/${String(d.id)}`))
        out.push({
          level: "warning",
          collection: c,
          id: String(d.id),
          message: "sem registro de auditoria (gravado fora do protocolo?)",
        })
    }
  }
  return out
}
