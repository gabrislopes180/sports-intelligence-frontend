/**
 * Sports Intelligence 4.0 — formato dos registros guardados no banco do Artifact.
 *
 * Cada coleção tem um esquema validado (zod). Todo documento guarda o próprio
 * `id` (a exportação do banco não inclui o id dentro do arquivo).
 *
 * Coleções:
 *   analyses     análises (etapa 1), uma por versão
 *   predictions  previsões do Claude (imutáveis; content_hash comprova)
 *   line_evals   avaliações de linha/odd (etapa 2)
 *   bets         apostas realizadas (registro financeiro único)
 *   selections   seleções das apostas (sem valores financeiros)
 *   results      resultados verificados de previsões e seleções
 *   corrections  correções (o original nunca é apagado)
 *   audit        histórico de todas as gravações
 */
import { z } from "zod"

export const SCHEMA_VERSION = 1

import { COLLECTIONS, type Collection } from "./collections"
export { COLLECTIONS, type Collection }

const sport = z.enum(["nfl", "nba", "soccer"])
const side = z.enum(["over", "under", "yes", "no"])
const iso = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), "data/hora inválida (ISO 8601)")
const url = z.string().regex(/^https?:\/\//, "URL deve começar com http(s)://")
const nonEmpty = z.string().trim().min(1)

export const SourceSchema = z.object({
  url,
  title: z.string().nullable(),
  accessed_at: iso.nullable(),
})

export const AnalysisSchema = z.object({
  id: nonEmpty,
  schema: z.literal(SCHEMA_VERSION),
  sport,
  event: z.object({
    label: nonEmpty,
    home: z.string().nullable(),
    away: z.string().nullable(),
    competition: z.string().nullable(),
    starts_at: iso.nullable(),
  }),
  version: z.number().int().positive(),
  parent_id: z.string().nullable(),
  request: nonEmpty,
  researched_at: iso,
  report: nonEmpty,
  key_stats: z.array(
    z.object({
      label: nonEmpty,
      value: nonEmpty,
      sample: z.string().nullable(),
      source_url: url.nullable(),
    })
  ),
  conclusions: nonEmpty,
  limitations: z.array(z.string()),
  sources: z.array(SourceSchema),
  methodology: z.string(),
  content_hash: z.string(),
  origin: z.enum(["session", "import"]),
  is_test: z.boolean(),
})
export type Analysis = z.infer<typeof AnalysisSchema>

export const PredictionSchema = z
  .object({
    id: nonEmpty,
    schema: z.literal(SCHEMA_VERSION),
    analysis_id: z.string().nullable(),
    sport,
    event_label: nonEmpty,
    event_date: z.string().nullable(),
    player: z.string().nullable(),
    team: z.string().nullable(),
    opponent: z.string().nullable(),
    position: z.string().nullable(),
    role: z.string().nullable(),
    kind: z.enum(["verifiable", "qualitative"]),
    market: nonEmpty,
    market_label: nonEmpty,
    side: side.nullable(),
    line: z.number().nullable(),
    statement: nonEmpty,
    rationale: nonEmpty,
    confidence: z.number().int().min(1).max(5).nullable(),
    rank: z.number().int().positive().nullable(),
    estimated_probability: z.number().gt(0).lt(1).nullable(),
    probability_basis: z.string().nullable(),
    source_urls: z.array(url),
    predicted_at: iso,
    predicted_at_precision: z.enum(["exact", "date", "unknown"]),
    version: z.number().int().positive(),
    content_hash: z.string(),
    origin: z.enum(["session", "import"]),
    import_ref: z.string().nullable(),
    raw: z.record(z.string(), z.unknown()).nullable().default(null),
    is_test: z.boolean(),
  })
  .superRefine((p, ctx) => {
    if (p.kind === "verifiable") {
      if (!p.side)
        ctx.addIssue({
          code: "custom",
          message: "previsão verificável exige side (over/under/yes/no)",
        })
      if ((p.side === "over" || p.side === "under") && p.line === null) {
        ctx.addIssue({
          code: "custom",
          message: "over/under exige linha numérica",
        })
      }
    }
    if (p.estimated_probability !== null && !p.probability_basis?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "probabilidade estimada exige probability_basis",
      })
    }
  })
export type Prediction = z.infer<typeof PredictionSchema>

export const LineEvalSchema = z
  .object({
    id: nonEmpty,
    schema: z.literal(SCHEMA_VERSION),
    analysis_id: z.string().nullable(),
    prediction_id: z.string().nullable(),
    sport,
    event_label: nonEmpty,
    player: z.string().nullable(),
    market: nonEmpty,
    market_label: nonEmpty,
    side,
    line: z.number().nullable(),
    odds: z.number().gt(1),
    bookmaker: z.string().nullable(),
    implied_probability: z.number(),
    estimated_probability: z.number().gt(0).lt(1).nullable(),
    probability_basis: z.string().nullable(),
    expected_value: z.number().nullable(),
    historical: z.string().nullable(),
    pros: z.array(z.string()),
    cons: z.array(z.string()),
    confidence: z.number().int().min(1).max(5).nullable(),
    verdict: z.enum(["value", "no_value", "insufficient_data"]),
    evaluated_at: iso,
    source_urls: z.array(url),
    is_test: z.boolean(),
  })
  .superRefine((e, ctx) => {
    if (e.estimated_probability !== null && !e.probability_basis?.trim()) {
      ctx.addIssue({
        code: "custom",
        message: "probabilidade estimada exige probability_basis",
      })
    }
    if (e.estimated_probability === null && e.expected_value !== null) {
      ctx.addIssue({
        code: "custom",
        message: "valor esperado sem probabilidade estimada",
      })
    }
    if (
      e.verdict === "value" &&
      (e.expected_value === null || e.expected_value <= 0)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "veredito 'value' exige valor esperado positivo",
      })
    }
  })
export type LineEval = z.infer<typeof LineEvalSchema>

export const BetSchema = z
  .object({
    id: nonEmpty,
    schema: z.literal(SCHEMA_VERSION),
    placed_at: iso,
    placed_at_precision: z.enum(["exact", "date", "month"]),
    sport: sport.nullable(),
    event_label: z.string().nullable(),
    bookmaker: z.string().nullable(),
    bet_type: z.enum(["single", "multiple"]).nullable(),
    stake: z.number().gt(0).nullable(),
    total_odds: z.number().gt(1).nullable(),
    odds_kind: z.enum(["confirmed", "approximate", "unknown"]),
    status: z.enum([
      "pending",
      "won",
      "lost",
      "void",
      "half_won",
      "half_lost",
      "cashout",
    ]),
    payout: z.number().min(0).nullable(),
    payout_kind: z.enum(["confirmed", "approximate", "derived"]).nullable(),
    record_status: z.enum([
      "confirmed",
      "incomplete",
      "unconfirmed",
      "duplicate",
    ]),
    confirmed_by_user_at: iso.nullable(),
    selections_count: z.number().int().min(0),
    selections_complete: z.boolean(),
    reported_profit: z.number().nullable(),
    line_eval_id: z.string().nullable(),
    source: z.enum(["text", "print", "import"]),
    input_text: z.string().nullable(),
    dedupe_key: z.string(),
    notes: z.string().nullable(),
    import_ref: z.string().nullable(),
    raw: z.record(z.string(), z.unknown()).nullable(),
    /** Ids de prints/comprovantes guardados nos assets do Artifact. */
    attachments: z.array(z.string()).default([]),
    // --- Registro ampliado (17/11/2026). Campos opcionais: registros antigos continuam válidos. ---
    /** Odd aumentada: % de aumento do ganho e a odd original (total_odds = odd efetivamente paga). */
    boost_pct: z.number().gt(0).max(1000).nullable().default(null),
    base_odds: z.number().gt(1).nullable().default(null),
    /** Boletim dividido: valor e retorno do bilhete inteiro (stake/payout guardam só a parte do usuário). */
    ticket_stake: z.number().gt(0).nullable().default(null),
    ticket_payout: z.number().min(0).nullable().default(null),
    /** Odd de fechamento (perto do início do jogo) para o CLV; quando foi registrada. */
    closing_odds: z.number().gt(1).nullable().default(null),
    closing_at: iso.nullable().default(null),
    /** Odd justa (sem margem) de referência, quando houver fonte. */
    fair_odds: z.number().gt(1).nullable().default(null),
    /** Gatilhos de impulso / contexto da aposta (ver TRIGGERS em betmeta.ts). */
    triggers: z.array(z.string()).default([]),
    is_test: z.boolean(),
  })
  .superRefine((b, ctx) => {
    if (
      b.ticket_stake !== null &&
      b.stake !== null &&
      b.ticket_stake + 1e-9 < b.stake
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "valor do bilhete inteiro não pode ser menor que a parte do usuário",
      })
    }
    if (b.boost_pct !== null && b.base_odds === null)
      ctx.addIssue({
        code: "custom",
        message: "odd aumentada exige a odd original (base_odds)",
      })
    if (b.record_status === "confirmed") {
      if (b.stake === null)
        ctx.addIssue({
          code: "custom",
          message: "aposta confirmada exige stake",
        })
      if (!b.bet_type)
        ctx.addIssue({
          code: "custom",
          message: "aposta confirmada exige bet_type",
        })
      if (b.source !== "import" && !b.confirmed_by_user_at) {
        ctx.addIssue({
          code: "custom",
          message: "aposta só é registrada após confirmação do usuário",
        })
      }
    }
    if (b.status === "pending" && b.payout !== null)
      ctx.addIssue({
        code: "custom",
        message: "aposta pendente não tem retorno",
      })
    if (b.payout !== null && !b.payout_kind)
      ctx.addIssue({ code: "custom", message: "retorno exige payout_kind" })
    if ((b.total_odds === null) !== (b.odds_kind === "unknown")) {
      ctx.addIssue({
        code: "custom",
        message: "odds_kind 'unknown' se e somente se total_odds for null",
      })
    }
  })
export type Bet = z.infer<typeof BetSchema>

export const SelectionSchema = z.object({
  id: nonEmpty,
  schema: z.literal(SCHEMA_VERSION),
  bet_id: nonEmpty,
  idx: z.number().int().positive(),
  sport: sport.nullable(),
  event_label: z.string().nullable(),
  player: z.string().nullable(),
  team: z.string().nullable(),
  opponent: z.string().nullable(),
  position: z.string().nullable(),
  role: z.string().nullable(),
  market: nonEmpty,
  market_label: nonEmpty,
  side: side.nullable(),
  line: z.number().nullable(),
  odds: z.number().gt(1).nullable(),
  prediction_id: z.string().nullable(),
  import_ref: z.string().nullable(),
  raw: z.record(z.string(), z.unknown()).nullable().default(null),
  // --- Registro ampliado (17/11/2026): movimento de linha e contexto. ---
  open_line: z.number().nullable().default(null),
  open_odds: z.number().gt(1).nullable().default(null),
  closing_line: z.number().nullable().default(null),
  closing_odds: z.number().gt(1).nullable().default(null),
  /** Total implícito do time do jogador (total/2 − handicap/2), NFL. */
  team_implied_total: z.number().nullable().default(null),
  is_test: z.boolean(),
})
export type Selection = z.infer<typeof SelectionSchema>

export const ResultSchema = z
  .object({
    id: nonEmpty,
    schema: z.literal(SCHEMA_VERSION),
    target_type: z.enum(["prediction", "selection"]),
    target_id: nonEmpty,
    status: z.enum(["confirmed", "pending", "unverifiable", "void"]),
    actual_value: z.number().nullable(),
    actual_text: z.string().nullable(),
    outcome: z.enum(["hit", "miss", "push", "void"]).nullable(),
    margin: z.number().nullable(),
    source_url: url.nullable(),
    source_note: z.string().nullable(),
    checked_at: iso,
    checked_by: z.enum(["claude", "user", "import"]),
    /** Red por lesão: do próprio jogador ou do QB (registros antigos: prefixo "LESÃO (...)" em source_note). */
    injury: z.enum(["player", "qb"]).nullable().default(null),
    is_test: z.boolean(),
  })
  .superRefine((r, ctx) => {
    if (r.status === "confirmed" && !r.outcome)
      ctx.addIssue({
        code: "custom",
        message: "resultado confirmado exige outcome",
      })
    if (
      r.status === "confirmed" &&
      r.checked_by === "claude" &&
      !r.source_url
    ) {
      ctx.addIssue({
        code: "custom",
        message: "resultado conferido pelo Claude exige source_url",
      })
    }
    if (r.status !== "confirmed" && r.status !== "void" && r.outcome !== null) {
      ctx.addIssue({
        code: "custom",
        message: "resultado pendente/não verificável não tem outcome",
      })
    }
  })
export type Result = z.infer<typeof ResultSchema>

export const CorrectionSchema = z.object({
  id: nonEmpty,
  schema: z.literal(SCHEMA_VERSION),
  target_collection: z.enum(COLLECTIONS),
  target_id: nonEmpty,
  field: nonEmpty,
  old_value: z.unknown(),
  new_value: z.unknown(),
  reason: nonEmpty,
  created_at: iso,
  is_test: z.boolean(),
})
export type Correction = z.infer<typeof CorrectionSchema>

export const AuditSchema = z.object({
  id: nonEmpty,
  schema: z.literal(SCHEMA_VERSION),
  at: iso,
  action: z.enum(["create", "update", "delete"]),
  entries: z.array(
    z.object({
      collection: z.enum(COLLECTIONS),
      doc_id: nonEmpty,
      before: z.unknown().nullable(),
    })
  ),
  summary: nonEmpty,
  is_test: z.boolean(),
})
export type Audit = z.infer<typeof AuditSchema>

/**
 * Pesquisa pedida pelo aplicativo (Etapa 1 ou pergunta livre), executada por uma sessão do Claude Code.
 * É histórico de pesquisa: não é previsão e não entra em nenhuma taxa. A análise final, quando houver,
 * é registrada normalmente em analyses/predictions/line_evals e citada em analysis_ids.
 */
export const ResearchSchema = z.object({
  id: nonEmpty,
  schema: z.literal(SCHEMA_VERSION),
  request: nonEmpty,
  status: z.enum(["starting", "running", "done", "failed"]),
  session_id: z.string().nullable(),
  asset_ids: z.array(z.string()).default([]),
  created_at: iso,
  updated_at: iso,
  finished_at: iso.nullable().default(null),
  report: z.string().nullable().default(null),
  error: z.string().nullable().default(null),
  analysis_ids: z.array(z.string()).default([]),
  /** Consumo informado pela própria sessão do Claude Code (dados do serviço, não estimativa). */
  usage: z
    .object({
      input_tokens: z.number(),
      output_tokens: z.number(),
      cache_read_tokens: z.number(),
      cache_write_tokens: z.number(),
      context_tokens: z.number().nullable(),
      model: z.string().nullable(),
      rate_limit: z
        .object({
          type: z.string().nullable(),
          status: z.string().nullable(),
          resets_at: z.number().nullable(),
        })
        .nullable(),
      measured_at: iso,
    })
    .nullable()
    .default(null),
  /** Pesquisa anterior reaproveitada (continuação na mesma sessão), quando houver. */
  reused_from: z.string().nullable().default(null),
  is_test: z.boolean().default(false),
})
export type Research = z.infer<typeof ResearchSchema>

export const SCHEMAS = {
  analyses: AnalysisSchema,
  predictions: PredictionSchema,
  line_evals: LineEvalSchema,
  bets: BetSchema,
  selections: SelectionSchema,
  results: ResultSchema,
  corrections: CorrectionSchema,
  audit: AuditSchema,
  research: ResearchSchema,
} as const
