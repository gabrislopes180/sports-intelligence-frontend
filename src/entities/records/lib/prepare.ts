/**
 * Prepara gravações: valida, gera IDs e campos derivados, bloqueia
 * duplicatas e previsões retroativas. Funções puras (testáveis); o CLI
 * transforma o resultado em um lote do ArtifactData.
 */
import { betClv } from "./betmeta"
import { z } from "zod"
import { decide } from "./decide"
import { lineMargin } from "./stats"
import {
  AnalysisSchema,
  AuditSchema,
  BetSchema,
  CorrectionSchema,
  LineEvalSchema,
  PredictionSchema,
  ResultSchema,
  SCHEMA_VERSION,
  SelectionSchema,
  type Collection,
  type Prediction,
  type Selection,
} from "../model/schema"
import {
  contentHash,
  rand,
  sha,
  slug,
  stamp,
  type Store,
  ymd,
} from "../model/core"

export interface Write {
  op: "set" | "delete"
  collection: Collection
  doc_id: string
  data?: Record<string, unknown>
  if_version?: number
}

export interface Prepared {
  writes: Write[]
  /** Grupos que devem ficar no mesmo lote (ex.: aposta + seleções + resultados). */
  groups?: Write[][]
  summary: string
  ids: Record<string, string[]>
}

export class PrepareError extends Error {}

const side = z.enum(["over", "under", "yes", "no"])
const sport = z.enum(["nfl", "nba", "soccer"])
const n = z.string().nullable().default(null)

function fail(msg: string): never {
  throw new PrepareError(msg)
}

function parse<T>(schema: z.ZodType<T>, data: unknown, what: string): T {
  const r = schema.safeParse(data)
  if (!r.success)
    fail(
      `${what} inválido: ${r.error.issues.map((i) => `${i.path.join(".") || "(raiz)"}: ${i.message}`).join("; ")}`
    )
  return r.data
}

export function audit(
  now: Date,
  action: "create" | "update" | "delete",
  entries: { collection: Collection; doc_id: string; before?: unknown }[],
  summary: string,
  isTest: boolean
): Write {
  const id = `AU-${stamp(now)}-${rand()}`
  const data = parse(
    AuditSchema,
    {
      id,
      schema: SCHEMA_VERSION,
      at: now.toISOString(),
      action,
      entries: entries.map((e) => ({
        collection: e.collection,
        doc_id: e.doc_id,
        before: e.before ?? null,
      })),
      summary,
      is_test: isTest,
    },
    "auditoria"
  )
  return { op: "set", collection: "audit", doc_id: id, data }
}

// ---------------------------------------------------------------------------
// Análise (etapa 1) + previsões
// ---------------------------------------------------------------------------

const PredictionInput = z.object({
  player: n,
  team: n,
  opponent: n,
  position: n,
  role: n,
  kind: z.enum(["verifiable", "qualitative"]),
  market: z.string(),
  market_label: z.string(),
  side: side.nullable().default(null),
  line: z.number().nullable().default(null),
  statement: z.string(),
  rationale: z.string(),
  confidence: z.number().int().min(1).max(5).nullable().default(null),
  rank: z.number().int().positive().nullable().default(null),
  estimated_probability: z.number().gt(0).lt(1).nullable().default(null),
  probability_basis: n,
  source_urls: z.array(z.string()).default([]),
})

export const AnalysisInput = z.object({
  sport,
  event: z.object({
    label: z.string(),
    home: n,
    away: n,
    competition: n,
    starts_at: n,
  }),
  request: z.string(),
  report: z.string(),
  key_stats: z
    .array(
      z.object({
        label: z.string(),
        value: z.string(),
        sample: n,
        source_url: n,
      })
    )
    .default([]),
  conclusions: z.string(),
  limitations: z.array(z.string()).default([]),
  sources: z
    .array(z.object({ url: z.string(), title: n, accessed_at: n }))
    .default([]),
  methodology: z.string().default("SI 4.0"),
  predictions: z.array(PredictionInput).default([]),
  is_test: z.boolean().default(false),
})

export function prepareAnalysis(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(AnalysisInput, raw, "análise")
  const startsAt = input.event.starts_at
  if (startsAt && Date.parse(startsAt) <= now.getTime()) {
    fail(
      `O evento já começou (${startsAt}): previsões retroativas não são registradas.`
    )
  }
  const knownUrls = new Set(input.sources.map((s) => s.url))
  for (const p of input.predictions) {
    for (const u of p.source_urls)
      if (!knownUrls.has(u))
        fail(
          `Previsão "${p.statement}": fonte ${u} não está na lista de fontes da análise.`
        )
  }
  const eventKey = `${input.sport}-${slug(input.event.label)}-${startsAt ? ymd(startsAt) : ymd(now.toISOString())}`
  const prefixT = input.is_test ? "TEST-" : ""
  const previous = store.analyses.filter((a) =>
    a.id.startsWith(`${prefixT}AN-${eventKey}-v`)
  )
  const version = previous.reduce((m, a) => Math.max(m, a.version), 0) + 1
  const parent = previous.find((a) => a.version === version - 1)?.id ?? null
  const id = `AN-${eventKey}-v${version}`
  const prefix = input.is_test ? "TEST-" : ""
  const analysisId = `${prefix}${id}`
  if (store.analyses.some((a) => a.id === analysisId))
    fail(`Análise ${analysisId} já existe.`)

  const base = {
    id: analysisId,
    schema: SCHEMA_VERSION,
    sport: input.sport,
    event: input.event,
    version,
    parent_id: parent,
    request: input.request,
    researched_at: now.toISOString(),
    report: input.report,
    key_stats: input.key_stats,
    conclusions: input.conclusions,
    limitations: input.limitations,
    sources: input.sources,
    methodology: input.methodology,
    content_hash: "",
    origin: "session" as const,
    is_test: input.is_test,
  }
  base.content_hash = contentHash(base)
  const analysis = parse(AnalysisSchema, base, "análise")

  const preds: Prediction[] = input.predictions.map((p, i) => {
    const doc = {
      id: `${prefix}PV-${id.slice(3)}-${String(i + 1).padStart(2, "0")}`,
      schema: SCHEMA_VERSION,
      analysis_id: analysisId,
      sport: input.sport,
      event_label: input.event.label,
      event_date: startsAt ? startsAt.slice(0, 10) : null,
      ...p,
      line: p.kind === "verifiable" ? p.line : null,
      side: p.kind === "verifiable" ? p.side : null,
      estimated_probability:
        p.kind === "verifiable" ? p.estimated_probability : null,
      probability_basis:
        p.kind === "verifiable" && p.estimated_probability !== null
          ? p.probability_basis
          : null,
      predicted_at: now.toISOString(),
      predicted_at_precision: "exact" as const,
      version,
      content_hash: "",
      origin: "session" as const,
      import_ref: null,
      is_test: input.is_test,
    }
    // Hash calculado sobre o registro já normalizado pelo esquema (com defaults).
    const parsed = parse(PredictionSchema, doc, `previsão ${i + 1}`)
    parsed.content_hash = contentHash(parsed)
    return parsed
  })

  const writes: Write[] = [
    { op: "set", collection: "analyses", doc_id: analysis.id, data: analysis },
    ...preds.map((p) => ({
      op: "set" as const,
      collection: "predictions" as const,
      doc_id: p.id,
      data: p,
    })),
  ]
  writes.push(
    audit(
      now,
      "create",
      writes.map((w) => ({ collection: w.collection, doc_id: w.doc_id })),
      `Análise ${analysis.id} (v${version}) com ${preds.length} previsão(ões)`,
      input.is_test
    )
  )
  return {
    writes,
    summary: `${analysis.id}: ${preds.filter((p) => p.kind === "verifiable").length} verificável(is), ${preds.filter((p) => p.kind === "qualitative").length} qualitativa(s)`,
    ids: { analyses: [analysis.id], predictions: preds.map((p) => p.id) },
  }
}

// ---------------------------------------------------------------------------
// Avaliação de linha (etapa 2)
// ---------------------------------------------------------------------------

export const LineEvalInput = z.object({
  analysis_id: n,
  prediction_id: n,
  sport,
  event_label: z.string(),
  player: n,
  market: z.string(),
  market_label: z.string(),
  side,
  line: z.number().nullable().default(null),
  odds: z.number().gt(1),
  bookmaker: n,
  estimated_probability: z.number().gt(0).lt(1).nullable().default(null),
  probability_basis: n,
  historical: n,
  pros: z.array(z.string()).default([]),
  cons: z.array(z.string()).default([]),
  confidence: z.number().int().min(1).max(5).nullable().default(null),
  verdict: z.enum(["value", "no_value", "insufficient_data"]).optional(),
  source_urls: z.array(z.string()).default([]),
  is_test: z.boolean().default(false),
})

export function evRound(x: number) {
  return Math.round(x * 10000) / 10000
}

export function prepareLineEval(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(LineEvalInput, raw, "avaliação de linha")
  if (
    input.analysis_id &&
    !store.analyses.some((a) => a.id === input.analysis_id)
  )
    fail(`Análise ${input.analysis_id} não encontrada.`)
  if (
    input.prediction_id &&
    !store.predictions.some((p) => p.id === input.prediction_id)
  )
    fail(`Previsão ${input.prediction_id} não encontrada.`)
  const implied = evRound(1 / input.odds)
  const hasBasis =
    input.estimated_probability !== null && !!input.probability_basis?.trim()
  if (input.estimated_probability !== null && !hasBasis)
    fail(
      "Probabilidade estimada sem fundamentação: informe probability_basis ou deixe a estimativa vazia."
    )
  const ev = hasBasis
    ? evRound(input.estimated_probability! * input.odds - 1)
    : null
  let verdict =
    input.verdict ??
    (ev === null ? "insufficient_data" : ev > 0 ? "value" : "no_value")
  if (verdict === "value" && (ev === null || ev <= 0))
    verdict = ev === null ? "insufficient_data" : "no_value"
  const id = `${input.is_test ? "TEST-" : ""}LE-${stamp(now)}-${rand()}`
  const doc = parse(
    LineEvalSchema,
    {
      id,
      schema: SCHEMA_VERSION,
      ...input,
      verdict,
      implied_probability: implied,
      estimated_probability: hasBasis ? input.estimated_probability : null,
      probability_basis: hasBasis ? input.probability_basis : null,
      expected_value: ev,
      evaluated_at: now.toISOString(),
    },
    "avaliação de linha"
  )
  const writes: Write[] = [
    { op: "set", collection: "line_evals", doc_id: id, data: doc },
  ]
  writes.push(
    audit(
      now,
      "create",
      [{ collection: "line_evals", doc_id: id }],
      `Avaliação ${input.player ?? ""} ${input.market_label} ${input.line ?? ""} @ ${input.odds}: ${verdict}`,
      input.is_test
    )
  )
  return {
    writes,
    summary: `${id}: prob. implícita ${(implied * 100).toFixed(1)}%${ev !== null ? `, VE ${(ev * 100).toFixed(1)}%` : ", VE não calculável"} → ${verdict}`,
    ids: { line_evals: [id] },
  }
}

// ---------------------------------------------------------------------------
// Aposta realizada
// ---------------------------------------------------------------------------

const SelectionInput = z.object({
  sport: sport.nullable().default(null),
  event_label: n,
  player: n,
  team: n,
  opponent: n,
  position: n,
  role: n,
  market: z.string(),
  market_label: z.string(),
  side: side.nullable().default(null),
  line: z.number().nullable().default(null),
  odds: z.number().gt(1).nullable().default(null),
  prediction_id: n,
  open_line: z.number().nullable().default(null),
  open_odds: z.number().gt(1).nullable().default(null),
  closing_line: z.number().nullable().default(null),
  closing_odds: z.number().gt(1).nullable().default(null),
  team_implied_total: z.number().nullable().default(null),
})

export const BetInput = z.object({
  confirmed_by_user: z.boolean(),
  placed_at: z.string(),
  placed_at_precision: z.enum(["exact", "date"]).default("exact"),
  sport: sport.nullable().default(null),
  event_label: n,
  bookmaker: n,
  bet_type: z.enum(["single", "multiple"]),
  stake: z.number().gt(0),
  total_odds: z.number().gt(1),
  status: z
    .enum([
      "pending",
      "won",
      "lost",
      "void",
      "half_won",
      "half_lost",
      "cashout",
    ])
    .default("pending"),
  payout: z.number().min(0).nullable().default(null),
  source: z.enum(["text", "print"]),
  input_text: n,
  line_eval_id: n,
  notes: n,
  selections: z.array(SelectionInput).min(1),
  /** false quando o print não mostra todas as pernas: registra só as visíveis, sem inventar as ocultas. */
  selections_complete: z.boolean().default(true),
  attachments: z.array(z.string()).default([]),
  /** Odd aumentada: % sobre o ganho e a odd original; total_odds = odd efetiva paga. */
  boost_pct: z.number().gt(0).max(1000).nullable().default(null),
  base_odds: z.number().gt(1).nullable().default(null),
  /** Boletim dividido: bilhete inteiro (stake/payout = parte do usuário). */
  ticket_stake: z.number().gt(0).nullable().default(null),
  ticket_payout: z.number().min(0).nullable().default(null),
  closing_odds: z.number().gt(1).nullable().default(null),
  fair_odds: z.number().gt(1).nullable().default(null),
  triggers: z.array(z.string()).default([]),
  is_test: z.boolean().default(false),
})

export function betDedupeKey(b: {
  placed_at: string
  stake: number | null
  total_odds: number | null
  selections: {
    player: string | null
    market: string
    side: string | null
    line: number | null
  }[]
}) {
  const sels = b.selections
    .map(
      (s) =>
        `${slug(s.player ?? "")}|${s.market}|${s.side ?? ""}|${s.line ?? ""}`
    )
    .sort()
    .join(";")
  return sha({ d: ymd(b.placed_at), s: b.stake, o: b.total_odds, sels }).slice(
    0,
    16
  )
}

export function prepareBet(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(BetInput, raw, "aposta")
  if (!input.confirmed_by_user)
    fail("A aposta só é registrada depois da confirmação do usuário.")
  if (input.bet_type === "single" && input.selections.length !== 1)
    fail("Aposta simples deve ter exatamente uma seleção.")
  if (input.bet_type === "multiple" && input.selections.length < 2)
    fail("Múltipla deve ter ao menos duas seleções.")
  if (input.status !== "pending" && input.payout === null)
    fail("Aposta resolvida exige o retorno do comprovante (0 se perdida).")
  if (input.status === "pending" && input.payout !== null)
    fail("Aposta em aberto não tem retorno.")
  if (
    input.line_eval_id &&
    !store.line_evals.some((e) => e.id === input.line_eval_id)
  )
    fail(`Avaliação ${input.line_eval_id} não encontrada.`)
  for (const s of input.selections) {
    if (
      s.prediction_id &&
      !store.predictions.some((p) => p.id === s.prediction_id)
    )
      fail(`Previsão ${s.prediction_id} não encontrada.`)
  }
  if (input.boost_pct !== null && input.base_odds === null)
    fail(
      "Odd aumentada: informe a odd original (base_odds) e, em total_odds, a odd efetiva paga."
    )
  if (input.ticket_stake !== null && input.ticket_stake < input.stake)
    fail(
      "Boletim dividido: o valor do bilhete inteiro não pode ser menor que a sua parte."
    )
  if (input.ticket_payout !== null && input.ticket_stake === null)
    fail(
      "Boletim dividido: informe também o valor do bilhete inteiro (ticket_stake)."
    )
  const dedupe = betDedupeKey(input)
  const id = `${input.is_test ? "TEST-" : ""}AP-${ymd(input.placed_at)}-${dedupe.slice(0, 10)}`
  const dup = store.bets.find(
    (b) =>
      b.id === id ||
      (b.dedupe_key === dedupe && b.record_status !== "duplicate")
  )
  if (dup) fail(`Aposta já registrada (${dup.id}). Nada foi gravado.`)
  const sports = new Set(
    input.selections.map((s) => s.sport ?? input.sport).filter(Boolean)
  )
  const bet = parse(
    BetSchema,
    {
      id,
      schema: SCHEMA_VERSION,
      placed_at: input.placed_at,
      placed_at_precision: input.placed_at_precision,
      sport: input.sport ?? (sports.size === 1 ? [...sports][0] : null),
      event_label: input.event_label,
      bookmaker: input.bookmaker,
      bet_type: input.bet_type,
      stake: input.stake,
      total_odds: input.total_odds,
      odds_kind: "confirmed",
      status: input.status,
      payout: input.payout,
      payout_kind: input.payout === null ? null : "confirmed",
      record_status: "confirmed",
      confirmed_by_user_at: now.toISOString(),
      selections_count: input.selections.length,
      selections_complete: input.selections_complete,
      reported_profit: null,
      line_eval_id: input.line_eval_id,
      source: input.source,
      input_text: input.input_text,
      dedupe_key: dedupe,
      notes: input.notes,
      import_ref: null,
      raw: null,
      attachments: input.attachments,
      boost_pct: input.boost_pct,
      base_odds: input.base_odds,
      ticket_stake: input.ticket_stake,
      ticket_payout: input.ticket_payout,
      closing_odds: input.closing_odds,
      closing_at: input.closing_odds !== null ? now.toISOString() : null,
      fair_odds: input.fair_odds,
      triggers: [...new Set(input.triggers)],
      is_test: input.is_test,
    },
    "aposta"
  )
  const sels: Selection[] = input.selections.map((s, i) =>
    parse(
      SelectionSchema,
      {
        id: `${id.replace("AP-", "SEL-")}-${i + 1}`,
        schema: SCHEMA_VERSION,
        bet_id: id,
        idx: i + 1,
        ...s,
        sport: s.sport ?? input.sport,
        event_label: s.event_label ?? input.event_label,
        import_ref: null,
        is_test: input.is_test,
      },
      `seleção ${i + 1}`
    )
  )
  const writes: Write[] = [
    { op: "set", collection: "bets", doc_id: bet.id, data: bet },
    ...sels.map((s) => ({
      op: "set" as const,
      collection: "selections" as const,
      doc_id: s.id,
      data: s,
    })),
  ]
  writes.push(
    audit(
      now,
      "create",
      writes.map((w) => ({ collection: w.collection, doc_id: w.doc_id })),
      `Aposta ${bet.id}: R$ ${input.stake} @ ${input.total_odds} (${sels.length} seleção(ões))`,
      input.is_test
    )
  )
  return {
    writes,
    summary: `${bet.id} registrada com ${sels.length} seleção(ões)`,
    ids: { bets: [bet.id], selections: sels.map((s) => s.id) },
  }
}

// ---------------------------------------------------------------------------
// Resultado verificado (previsão ou seleção)
// ---------------------------------------------------------------------------

export const ResultInput = z.object({
  target_id: z.string(),
  status: z.enum(["confirmed", "pending", "unverifiable", "void"]),
  actual_value: z.number().nullable().default(null),
  actual_text: n,
  /** Só para mercados sim/não não decididos por contagem. */
  outcome: z.enum(["hit", "miss", "push", "void"]).nullable().default(null),
  source_url: n,
  source_note: n,
  checked_by: z.enum(["claude", "user"]).default("claude"),
  /** Red por lesão: do próprio jogador ("player") ou porque o QB saiu ("qb"). */
  injury: z.enum(["player", "qb"]).nullable().default(null),
  if_version: z.number().int().positive().optional(),
})

export function prepareResult(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(ResultInput, raw, "resultado")
  const pred = store.predictions.find((p) => p.id === input.target_id)
  const sel = store.selections.find((s) => s.id === input.target_id)
  const target = pred ?? sel
  if (!target) fail(`Alvo ${input.target_id} não encontrado.`)
  const targetType = pred ? "prediction" : "selection"
  if (pred && pred.kind === "qualitative")
    fail("Hipóteses qualitativas não recebem acerto/erro.")
  let outcome: "hit" | "miss" | "push" | "void" | null = null
  let margin: number | null = null
  if (input.status === "void") outcome = "void"
  if (input.status === "confirmed") {
    if (input.actual_value === null && !input.outcome)
      fail(
        "Resultado confirmado exige o valor real (ou outcome explícito em mercados sim/não)."
      )
    const t = target as Prediction | Selection
    if (input.actual_value !== null) {
      margin = lineMargin(t.side, t.line, input.actual_value)
      outcome =
        decide(t.side, t.line, t.market, input.actual_value) ?? input.outcome
    } else {
      outcome = input.outcome
    }
    if (!outcome)
      fail(
        "Não foi possível decidir acerto/erro automaticamente: informe outcome."
      )
  }
  const id = `RS-${input.target_id}`
  const existing = store.results.find((r) => r.id === id)
  if (existing && !input.if_version)
    fail(
      `Já existe resultado ${id}: leia a versão (ArtifactData get) e informe if_version para atualizar.`
    )
  const doc = parse(
    ResultSchema,
    {
      id,
      schema: SCHEMA_VERSION,
      target_type: targetType,
      target_id: input.target_id,
      status: input.status,
      actual_value: input.actual_value,
      actual_text: input.actual_text,
      outcome,
      margin,
      source_url: input.source_url,
      source_note: input.source_note,
      checked_at: now.toISOString(),
      checked_by: input.checked_by,
      injury: input.injury,
      is_test: target.is_test,
    },
    "resultado"
  )
  const writes: Write[] = [
    {
      op: "set",
      collection: "results",
      doc_id: id,
      data: doc,
      if_version: existing ? input.if_version : undefined,
    },
  ]
  writes.push(
    audit(
      now,
      existing ? "update" : "create",
      [{ collection: "results", doc_id: id, before: existing ?? null }],
      `Resultado ${input.target_id}: ${input.status}${outcome ? ` (${outcome})` : ""}`,
      target.is_test
    )
  )
  return {
    writes,
    summary: `${id}: ${input.status}${outcome ? ` → ${outcome}` : ""}${margin !== null ? ` (margem ${margin})` : ""}`,
    ids: { results: [id] },
  }
}

// ---------------------------------------------------------------------------
// Liquidação financeira de aposta (só com valor do comprovante)
// ---------------------------------------------------------------------------

export const SettleInput = z.object({
  bet_id: z.string(),
  status: z.enum(["won", "lost", "void", "half_won", "half_lost", "cashout"]),
  payout: z.number().min(0),
  if_version: z.number().int().positive(),
  note: n,
})

export function prepareSettle(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(SettleInput, raw, "liquidação")
  const bet = store.bets.find((b) => b.id === input.bet_id)
  if (!bet) fail(`Aposta ${input.bet_id} não encontrada.`)
  if (bet.record_status !== "confirmed")
    fail("Só apostas confirmadas são liquidadas; corrija o registro primeiro.")
  const updated = parse(
    BetSchema,
    {
      ...bet,
      status: input.status,
      payout: input.payout,
      payout_kind: "confirmed",
      notes: input.note
        ? [bet.notes, input.note].filter(Boolean).join(" | ")
        : bet.notes,
    },
    "aposta"
  )
  return {
    writes: [
      {
        op: "set",
        collection: "bets",
        doc_id: bet.id,
        data: updated,
        if_version: input.if_version,
      },
      audit(
        now,
        "update",
        [{ collection: "bets", doc_id: bet.id, before: bet }],
        `Liquidação ${bet.id}: ${input.status}, retorno R$ ${input.payout}`,
        bet.is_test
      ),
    ],
    summary: `${bet.id}: ${input.status}, retorno R$ ${input.payout}, lucro R$ ${(input.payout - (bet.stake ?? 0)).toFixed(2)}`,
    ids: { bets: [bet.id] },
  }
}

// ---------------------------------------------------------------------------
// Odd de fechamento (CLV) — aposta e/ou pernas
// ---------------------------------------------------------------------------

export const CloseInput = z.object({
  bet_id: z.string(),
  if_version: z.number().int().positive(),
  closing_odds: z.number().gt(1).nullable().default(null),
  selections: z
    .array(
      z.object({
        idx: z.number().int().positive(),
        if_version: z.number().int().positive(),
        closing_odds: z.number().gt(1).nullable().default(null),
        closing_line: z.number().nullable().default(null),
      })
    )
    .default([]),
  note: n,
})

export function prepareClose(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(CloseInput, raw, "fechamento")
  const bet = store.bets.find((b) => b.id === input.bet_id)
  if (!bet) fail(`Aposta ${input.bet_id} não encontrada.`)
  if (
    input.closing_odds === null &&
    !input.selections.some(
      (s) => s.closing_odds !== null || s.closing_line !== null
    )
  )
    fail("Informe a odd de fechamento da aposta ou de alguma perna.")
  const writes: Write[] = []
  const entries: {
    collection: Collection
    doc_id: string
    before?: unknown
  }[] = []
  let clvTxt = ""
  if (input.closing_odds !== null) {
    const updated = parse(
      BetSchema,
      {
        ...bet,
        closing_odds: input.closing_odds,
        closing_at: now.toISOString(),
        notes: input.note
          ? [bet.notes, input.note].filter(Boolean).join(" | ")
          : bet.notes,
      },
      "aposta"
    )
    writes.push({
      op: "set",
      collection: "bets",
      doc_id: bet.id,
      data: updated,
      if_version: input.if_version,
    })
    entries.push({ collection: "bets", doc_id: bet.id, before: bet })
    const c = betClv(updated)
    if (c !== null)
      clvTxt = ` · CLV ${c > 0 ? "+" : ""}${(c * 100).toFixed(1)}%`
  }
  for (const x of input.selections) {
    const sel = store.selections.find(
      (s) => s.bet_id === bet.id && s.idx === x.idx
    )
    if (!sel) fail(`Perna ${x.idx} da aposta ${bet.id} não encontrada.`)
    const updated = parse(
      SelectionSchema,
      {
        ...sel,
        closing_odds: x.closing_odds ?? sel.closing_odds ?? null,
        closing_line: x.closing_line ?? sel.closing_line ?? null,
      },
      `perna ${x.idx}`
    )
    writes.push({
      op: "set",
      collection: "selections",
      doc_id: sel.id,
      data: updated,
      if_version: x.if_version,
    })
    entries.push({ collection: "selections", doc_id: sel.id, before: sel })
  }
  writes.push(
    audit(now, "update", entries, `Fechamento ${bet.id}${clvTxt}`, bet.is_test)
  )
  return {
    writes,
    summary: `${bet.id}: odd de fechamento registrada${clvTxt}`,
    ids: { bets: [bet.id] },
  }
}

// ---------------------------------------------------------------------------
// Correção (registro original preservado)
// ---------------------------------------------------------------------------

export const CorrectionInput = z.object({
  target_collection: z.enum([
    "analyses",
    "predictions",
    "line_evals",
    "bets",
    "selections",
    "results",
  ]),
  target_id: z.string(),
  field: z.string(),
  new_value: z.unknown(),
  reason: z.string().min(3),
  /** Para apostas/seleções/resultados: aplica o novo valor no registro (com auditoria). */
  if_version: z.number().int().positive().optional(),
})

const IMMUTABLE: Collection[] = ["analyses", "predictions", "line_evals"]

export function prepareCorrection(
  store: Store,
  raw: unknown,
  now = new Date()
): Prepared {
  const input = parse(CorrectionInput, raw, "correção")
  const list = (
    store as unknown as Record<string, { id: string; is_test: boolean }[]>
  )[input.target_collection]
  const target = list.find((d) => d.id === input.target_id) as
    Record<string, unknown> | undefined
  if (!target)
    fail(`${input.target_collection}/${input.target_id} não encontrado.`)
  const shapeOf = (sc: unknown) =>
    Object.keys(
      ((sc as { shape?: Record<string, unknown> }).shape ?? {}) as Record<
        string,
        unknown
      >
    )
  const known =
    {
      bets: shapeOf(BetSchema),
      selections: shapeOf(SelectionSchema),
      results: shapeOf(ResultSchema),
    }[input.target_collection as "bets" | "selections" | "results"] ?? []
  if (!(input.field in target) && !known.includes(input.field))
    fail(`Campo ${input.field} não existe em ${input.target_id}.`)
  const id = `CO-${stamp(now)}-${rand()}`
  const corr = parse(
    CorrectionSchema,
    {
      id,
      schema: SCHEMA_VERSION,
      target_collection: input.target_collection,
      target_id: input.target_id,
      field: input.field,
      old_value: target[input.field] ?? null,
      new_value: input.new_value ?? null,
      reason: input.reason,
      created_at: now.toISOString(),
      is_test: !!target.is_test,
    },
    "correção"
  )
  const writes: Write[] = [
    { op: "set", collection: "corrections", doc_id: id, data: corr },
  ]
  const immutable = IMMUTABLE.includes(input.target_collection)
  if (!immutable) {
    if (!input.if_version)
      fail(
        "Para aplicar a correção no registro, informe if_version (ArtifactData get)."
      )
    const schema = {
      bets: BetSchema,
      selections: SelectionSchema,
      results: ResultSchema,
    }[input.target_collection as "bets" | "selections" | "results"]
    const updated = parse(
      schema as z.ZodType<Record<string, unknown>>,
      { ...target, [input.field]: input.new_value },
      "registro corrigido"
    )
    writes.push({
      op: "set",
      collection: input.target_collection,
      doc_id: input.target_id,
      data: updated,
      if_version: input.if_version,
    })
  }
  writes.push(
    audit(
      now,
      "update",
      [
        {
          collection: input.target_collection,
          doc_id: input.target_id,
          before: target,
        },
        { collection: "corrections", doc_id: id },
      ],
      `Correção ${input.target_id}.${input.field}: ${input.reason}`,
      !!target.is_test
    )
  )
  return {
    writes,
    summary: immutable
      ? `${id}: correção registrada; ${input.target_id} permanece com o conteúdo original (registro imutável).`
      : `${id}: ${input.target_id}.${input.field} corrigido; valor anterior preservado.`,
    ids: { corrections: [id] },
  }
}

// ---------------------------------------------------------------------------
// Remoção de dados de TESTE (auditoria preservada)
// ---------------------------------------------------------------------------

export function prepareDeleteTests(store: Store, now = new Date()): Prepared {
  const writes: Write[] = []
  const entries: {
    collection: Collection
    doc_id: string
    before?: unknown
  }[] = []
  for (const c of [
    "analyses",
    "predictions",
    "line_evals",
    "bets",
    "selections",
    "results",
    "corrections",
  ] as const) {
    for (const d of (
      store as unknown as Record<string, { id: string; is_test: boolean }[]>
    )[c]) {
      if (
        d.is_test &&
        d.id.startsWith(
          c === "results" ? "RS-TEST-" : c === "corrections" ? "CO-" : "TEST-"
        )
      ) {
        writes.push({ op: "delete", collection: c, doc_id: d.id })
        entries.push({ collection: c, doc_id: d.id, before: d })
      }
    }
  }
  if (!writes.length) fail("Nenhum dado de teste encontrado.")
  writes.push(
    audit(
      now,
      "delete",
      entries,
      `Remoção de ${entries.length} registro(s) de TESTE`,
      true
    )
  )
  return {
    writes,
    summary: `${entries.length} registro(s) de teste a remover (auditoria preservada).`,
    ids: {},
  }
}
