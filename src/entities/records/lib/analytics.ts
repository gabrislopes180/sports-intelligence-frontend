/**
 * Consultas determinísticas sobre os registros, reaproveitando a biblioteca
 * de cálculos testada (src/lib/stats). Nunca mistura dados de teste com reais.
 */
import {
  byDimension,
  byMonth,
  byOddsBucket,
  isCountable,
  lineMargin,
  num,
  summarizeBets,
  summarizePredictions,
  tallySelections,
  type BetLike,
  type PredictionLike,
  type SelectionLike,
  type SelectionOutcome,
} from "./stats"
import type { Prediction, Result, Selection } from "../model/schema"
import type { Store } from "../model/core"
import { slug } from "../model/text"
import { betClv, injuryOf, localDate, selectionClv } from "./betmeta"

export interface Filter {
  sport?: string
  market?: string[]
  player?: string
  team?: string
  position?: string[]
  betType?: "single" | "multiple"
  oddsMin?: number
  oddsMax?: number
  from?: string // AAAA-MM-DD
  to?: string
  includeTest?: boolean
}

const resultOf = (store: Store) => {
  const m = new Map<string, Result>()
  for (const r of store.results) m.set(r.target_id, r)
  return m
}

function selOutcome(r: Result | undefined): SelectionOutcome {
  if (!r) return "pending"
  if (r.status === "unverifiable") return "unknown"
  if (r.status === "void") return "void"
  if (r.status !== "confirmed") return "pending"
  return r.outcome === "hit"
    ? "won"
    : r.outcome === "miss"
      ? "lost"
      : r.outcome === "push"
        ? "push"
        : "void"
}

export interface SelRow extends SelectionLike {
  id: string
  bet_id: string
  margin: number | null
}

export type BetRow = Omit<BetLike, "selections"> & {
  selections: SelRow[]
  placed_date: string
  bookmaker: string | null
  selections_complete: boolean
}

export function betRows(store: Store, f: Filter = {}): BetRow[] {
  const results = resultOf(store)
  const selsByBet = new Map<string, Selection[]>()
  for (const s of store.selections) {
    const l = selsByBet.get(s.bet_id) ?? []
    l.push(s)
    selsByBet.set(s.bet_id, l)
  }
  return store.bets
    .filter((b) => (f.includeTest ? true : !b.is_test))
    .map((b) => {
      const sels: SelRow[] = (selsByBet.get(b.id) ?? [])
        .sort((a, c) => a.idx - c.idx)
        .map((s) => {
          const r = results.get(s.id)
          return {
            id: s.id,
            bet_id: b.id,
            sport: s.sport ?? b.sport ?? "",
            market: s.market,
            player_name: s.player,
            team_name: s.team,
            opponent_name: s.opponent,
            position: s.position ?? s.role,
            side: s.side,
            line: s.line,
            odds: s.odds,
            actual_value: r?.actual_value ?? null,
            outcome: selOutcome(r),
            margin:
              r?.margin ??
              (r?.actual_value != null
                ? lineMargin(s.side, s.line, r.actual_value)
                : null),
          }
        })
      return {
        id: b.id,
        bet_type: (b.bet_type ?? "multiple") as "single" | "multiple",
        sport: b.sport,
        placed_at: b.placed_at,
        // Data no fuso de Brasília (aposta de domingo 22h não cai na segunda em UTC).
        placed_date: localDate(b.placed_at),
        stake: b.stake,
        total_odds: b.total_odds,
        status: b.status,
        payout: b.payout,
        record_status: b.record_status,
        payout_kind: b.payout_kind,
        bookmaker: b.bookmaker,
        selections_complete: b.selections_complete,
        selections: sels,
      }
    })
}

const matchSel = (s: SelectionLike, f: Filter) =>
  (!f.sport || s.sport === f.sport) &&
  (!f.market?.length || f.market.includes(s.market)) &&
  (!f.player || slug(s.player_name ?? "").includes(slug(f.player))) &&
  (!f.team ||
    slug(s.team_name ?? "").includes(slug(f.team)) ||
    slug(s.opponent_name ?? "").includes(slug(f.team))) &&
  (!f.position?.length ||
    f.position
      .map((p) => p.toUpperCase())
      .includes((s.position ?? "").toUpperCase()))

const selectionFilterActive = (f: Filter) =>
  !!(f.market?.length || f.player || f.team || f.position?.length)

/** Apostas que passam no filtro (a aposta passa se alguma seleção passa nos filtros de seleção). */
export function filterBets(store: Store, f: Filter = {}) {
  return betRows(store, f).filter((b) => {
    const odds = num(b.total_odds)
    if (f.betType && b.bet_type !== f.betType) return false
    if (f.oddsMin !== undefined && (odds === null || odds < f.oddsMin))
      return false
    if (f.oddsMax !== undefined && (odds === null || odds > f.oddsMax))
      return false
    if (f.from && b.placed_date < f.from) return false
    if (f.to && b.placed_date > f.to) return false
    // Sem filtro de seleção, "esporte" é o esporte da aposta: múltiplas mistas não entram no ROI de um esporte.
    if (f.sport && !selectionFilterActive(f) && b.sport !== f.sport)
      return false
    if (selectionFilterActive(f) && !b.selections.some((s) => matchSel(s, f)))
      return false
    return true
  })
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 1000) / 1000
}

export function financial(store: Store, f: Filter = {}) {
  const bets = filterBets(store, f)
  const summary = summarizeBets(bets)
  const settledOdds = bets
    .filter(
      (b) =>
        isCountable(b) &&
        b.status !== "pending" &&
        b.status !== "void" &&
        b.payout_kind !== "derived" &&
        num(b.total_odds) !== null
    )
    .map((b) => num(b.total_odds)!)
  return { bets, summary, medianOdds: median(settledOdds) }
}

/** Acerto das seleções que passam no filtro (inclui as de múltiplas; sem valores financeiros). */
export function selectionHits(store: Store, f: Filter = {}) {
  const bets = filterBets(store, f).filter((b) => isCountable(b))
  const sels = bets.flatMap((b) => b.selections.filter((s) => matchSel(s, f)))
  const singles = bets.filter(
    (b) =>
      b.bet_type === "single" &&
      b.selections.length === 1 &&
      matchSel(b.selections[0], f)
  )
  return {
    tally: tallySelections(sels),
    selections: sels,
    singles: summarizeBets(singles),
  }
}

/** Múltiplas perdidas por exatamente uma seleção (com resultados conferidos). */
export function lostByOne(store: Store, f: Filter = {}) {
  const out: { bet_id: string; loser: SelRow; complete: boolean }[] = []
  for (const b of filterBets(store, { ...f, betType: "multiple" })) {
    if (!isCountable(b) || b.status !== "lost") continue
    const lost = b.selections.filter(
      (s) => s.outcome === "lost" || s.outcome === "half_lost"
    )
    const unresolved = b.selections.filter(
      (s) => s.outcome === "pending" || s.outcome === "unknown"
    )
    if (lost.length === 1 && unresolved.length === 0)
      out.push({
        bet_id: b.id,
        loser: lost[0],
        complete: b.selections_complete,
      })
  }
  return out
}

/** Seleções perdidas a até `maxDistance` unidades da linha. */
export function lostByDistance(
  store: Store,
  maxDistance: number,
  f: Filter = {}
) {
  return (
    filterBets(store, f)
      .filter((b) => isCountable(b))
      .flatMap((b) =>
        b.selections.map((s) => ({ bet_id: b.id, bet_type: b.bet_type, s }))
      )
      // Linhas abaixo de 1 (ex.: TD 0,5) são sim/não: não existe "perder por pouco".
      .filter(({ s }) => {
        const line = num(s.line)
        return (
          matchSel(s, f) &&
          (s.outcome === "lost" || s.outcome === "half_lost") &&
          s.margin !== null &&
          s.margin < 0 &&
          -s.margin <= maxDistance &&
          line !== null &&
          Math.abs(line) >= 1
        )
      })
  )
}

const EXCL_UNPROVEN = "anterioridade ao evento não comprovada"

/** Anterioridade ao evento: só "proven" entra na taxa oficial. */
export type Anteriority = "proven" | "unproven" | "after"

export type PredictionRow = Prediction & PredictionLike & PredictionRowExtra
interface PredictionRowExtra {
  result: Result | undefined
  /** Etapa (1 = scouting, 2 = linha/odd). */
  stage: "1" | "2"
  /** Chave do mercado: evento + etapa + jogador + mercado (linhas/ladders do mesmo mercado = mesmo evento). */
  market_key: string
  /** Id da versão mais recente do mesmo mercado que substitui esta (regra B), ou null se esta é a vigente. */
  superseded_by: string | null
  anteriority: Anteriority
  anteriority_note: string
  /** Entra na taxa oficial: verificável, mercado+direção+linha documentados, vigente e anterioridade comprovada. */
  counts: boolean
  /** Por que não entra na taxa (vazio se entra). */
  exclusion: string
}

const stageOf = (p: Prediction): "1" | "2" => {
  const e = String((p.raw as Record<string, unknown> | null)?.etapa ?? "")
  return e.trim().startsWith("2") ? "2" : "1"
}

function anteriorityOf(
  p: Prediction,
  startsAt: string | null
): { a: Anteriority; note: string } {
  const evDate = p.event_date
  if (p.predicted_at_precision === "exact") {
    if (startsAt) {
      return p.predicted_at < startsAt
        ? {
            a: "proven",
            note: `registrada em ${p.predicted_at}, antes do início (${startsAt})`,
          }
        : {
            a: "after",
            note: `registrada em ${p.predicted_at}, depois do início (${startsAt})`,
          }
    }
    if (evDate && p.predicted_at.slice(0, 10) < evDate)
      return {
        a: "proven",
        note: `registrada em ${p.predicted_at}, dia anterior ao evento`,
      }
    return { a: "unproven", note: "horário do início do evento desconhecido" }
  }
  if (p.predicted_at_precision === "date" && evDate) {
    const d = p.predicted_at.slice(0, 10)
    if (d < evDate)
      return { a: "proven", note: `registrada em ${d}, dia anterior ao evento` }
    if (d > evDate)
      return { a: "after", note: `registrada em ${d}, depois do dia do evento` }
    return {
      a: "unproven",
      note: "registro só com data, no próprio dia do evento (sem horário): anterioridade não comprovada",
    }
  }
  return { a: "unproven", note: "data/horário de registro desconhecidos" }
}

export function predictionRows(store: Store, f: Filter = {}): PredictionRow[] {
  const results = resultOf(store)
  const startOf = new Map(
    store.analyses.map((a) => [a.id, a.event?.starts_at ?? null])
  )
  // Regra B (calculada sobre TODAS as previsões do mesmo tipo de dado, antes dos filtros).
  const pool = store.predictions.filter((p) =>
    f.includeTest ? true : !p.is_test
  )
  const keyOf = (p: Prediction) =>
    [
      p.sport,
      p.event_date ?? "",
      slug(p.event_label),
      stageOf(p),
      slug(p.player ?? ""),
      p.market,
    ].join("|")
  const latest = new Map<string, Prediction>()
  for (const p of pool) {
    const k = keyOf(p)
    const cur = latest.get(k)
    if (
      !cur ||
      p.version > cur.version ||
      (p.version === cur.version &&
        (p.predicted_at > cur.predicted_at ||
          (p.predicted_at === cur.predicted_at && p.id > cur.id)))
    ) {
      latest.set(k, p)
    }
  }
  return pool
    .filter(
      (p) =>
        (!f.sport || p.sport === f.sport) &&
        (!f.market?.length || f.market.includes(p.market)) &&
        (!f.player || slug(p.player ?? "").includes(slug(f.player))) &&
        (!f.team ||
          [p.team, p.opponent, p.event_label].some((x) =>
            slug(x ?? "").includes(slug(f.team!))
          )) &&
        (!f.position?.length ||
          f.position
            .map((x) => x.toUpperCase())
            .includes((p.position ?? p.role ?? "").toUpperCase())) &&
        (!f.from || (p.event_date ?? p.predicted_at.slice(0, 10)) >= f.from) &&
        (!f.to || (p.event_date ?? p.predicted_at.slice(0, 10)) <= f.to)
    )
    .map((p) => {
      const r = results.get(p.id)
      const k = keyOf(p)
      const head = latest.get(k)!
      const superseded_by = head.id === p.id ? null : head.id
      const { a, note } = anteriorityOf(
        p,
        p.analysis_id ? (startOf.get(p.analysis_id) ?? null) : null
      )
      const documented =
        p.kind === "verifiable" &&
        !!p.side &&
        (p.side === "yes" || p.side === "no" || p.line !== null)
      const exclusion =
        p.kind !== "verifiable"
          ? "hipótese/avaliação não recomendada"
          : !documented
            ? "mercado/direção/linha não documentados"
            : superseded_by
              ? `substituída pela versão mais recente ${superseded_by}`
              : a === "after"
                ? "registrada depois do início do evento"
                : a === "unproven"
                  ? EXCL_UNPROVEN
                  : ""
      return {
        ...p,
        player_name: p.player,
        outcome:
          r?.status === "confirmed" || r?.status === "void" ? r.outcome : null,
        actual_value: r?.actual_value ?? null,
        recommendation_class: null,
        result: r,
        stage: stageOf(p),
        market_key: k,
        superseded_by,
        anteriority: a,
        anteriority_note: note,
        counts: exclusion === "",
        exclusion,
      }
    })
}

/**
 * Taxa de acerto das previsões do Claude.
 * Oficial: só previsões verificáveis, vigentes (uma por mercado, última versão — regra B) e com anterioridade
 * comprovada. Separadamente: vigentes com anterioridade NÃO comprovada (ex.: importadas só com data).
 */
export function predictionStats(store: Store, f: Filter = {}) {
  const rows = predictionRows(store, f)
  const official = rows.filter((r) => r.counts)
  const summary = summarizePredictions(official)
  const unprovenRows = rows.filter((r) => r.exclusion === EXCL_UNPROVEN)
  const unprovenSummary = summarizePredictions(unprovenRows)
  const unverifiable = official.filter(
    (r) => r.result?.status === "unverifiable"
  ).length
  const unprovenUnverifiable = unprovenRows.filter(
    (r) => r.result?.status === "unverifiable"
  ).length
  return {
    rows,
    official,
    summary,
    // "pending" da biblioteca inclui os não verificáveis; aqui eles são separados.
    unverifiable,
    pending: summary.pending - unverifiable,
    unproven: {
      rows: unprovenRows,
      summary: unprovenSummary,
      unverifiable: unprovenUnverifiable,
      pending: unprovenSummary.pending - unprovenUnverifiable,
    },
    counts: {
      total: rows.length,
      qualitative: rows.filter((r) => r.kind === "qualitative").length,
      superseded: rows.filter((r) => r.kind === "verifiable" && r.superseded_by)
        .length,
      after: rows.filter(
        (r) =>
          r.kind === "verifiable" &&
          !r.superseded_by &&
          r.anteriority === "after"
      ).length,
    },
  }
}

export { byDimension, byMonth, byOddsBucket }

export const SMALL_SAMPLE = 20

// ---------------------------------------------------------------------------
// Registro ampliado (17/11/2026): times, CLV, gatilhos, odd aumentada
// ---------------------------------------------------------------------------

export interface TeamRow {
  team: string
  sport: string
  legs: { won: number; lost: number; pending: number; injury: number }
  general: ReturnType<typeof summarizeBets>
}

/**
 * Histórico por time nas duas visões pedidas pelo usuário (16/11/2026):
 * (1) pernas do próprio time (jogadores do time e resultado do time), com reds por lesão;
 * (2) o time no geral: apostas que tocaram jogos do time (múltiplas de vários jogos contam em cada time).
 */
export function teamReport(store: Store, f: Filter = {}): TeamRow[] {
  const base: Filter = {
    ...f,
    team: undefined,
    player: undefined,
    market: undefined,
    position: undefined,
  }
  // Esporte filtrado por perna (múltiplas que misturam esportes também contam para o time).
  const bets = filterBets(store, { ...base, sport: undefined }).filter((b) =>
    isCountable(b)
  )
  const results = resultOf(store)
  const map = new Map<string, TeamRow>()
  for (const b of bets) {
    for (const s of b.selections) {
      if (!s.team_name) continue
      if (f.sport && s.sport !== f.sport) continue
      const key = `${s.sport}|${s.team_name}`
      const row = map.get(key) ?? {
        team: s.team_name,
        sport: s.sport,
        legs: { won: 0, lost: 0, pending: 0, injury: 0 },
        general: summarizeBets([]),
      }
      if (s.outcome === "won" || s.outcome === "half_won") row.legs.won++
      else if (s.outcome === "lost" || s.outcome === "half_lost") {
        row.legs.lost++
        if (injuryOf(results.get(s.id))) row.legs.injury++
      } else if (s.outcome === "pending") row.legs.pending++
      map.set(key, row)
    }
  }
  for (const row of map.values())
    row.general = summarizeBets(filterBets(store, { ...base, team: row.team }))
  return [...map.values()].sort(
    (a, b) =>
      b.legs.won + b.legs.lost - (a.legs.won + a.legs.lost) ||
      a.team.localeCompare(b.team)
  )
}

/** CLV: odd pega x odd de fechamento (aposta e pernas). */
export function clvReport(store: Store, f: Filter = {}) {
  const ids = new Set(
    filterBets(store, f)
      .filter((b) => isCountable(b))
      .map((b) => b.id)
  )
  const bets = store.bets.filter((b) => ids.has(b.id))
  const betClvs = bets
    .map((b) => ({
      id: b.id,
      clv: betClv(b),
      status: b.status,
      stake: b.stake,
      payout: b.payout,
    }))
    .filter((x) => x.clv !== null) as {
    id: string
    clv: number
    status: string
    stake: number | null
    payout: number | null
  }[]
  const legClvs = store.selections
    .filter((s) => ids.has(s.bet_id))
    .map((s) => ({ id: s.id, clv: selectionClv(s) }))
    .filter((x) => x.clv !== null) as { id: string; clv: number }[]
  const avg = (xs: number[]) =>
    xs.length
      ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10000) / 10000
      : null
  const rowsBy = (pos: boolean) =>
    filterBets(store, f).filter((b) =>
      betClvs.some((x) => x.id === b.id && (pos ? x.clv > 0 : x.clv <= 0))
    )
  return {
    bets: {
      n: betClvs.length,
      avg: avg(betClvs.map((x) => x.clv)),
      positive: betClvs.filter((x) => x.clv > 0).length,
    },
    legs: {
      n: legClvs.length,
      avg: avg(legClvs.map((x) => x.clv)),
      positive: legClvs.filter((x) => x.clv > 0).length,
    },
    withPositive: summarizeBets(rowsBy(true)),
    withNegative: summarizeBets(rowsBy(false)),
    total: ids.size,
  }
}

/** Financeiro por gatilho/contexto ("sem gatilho" = nenhum marcado). */
export function triggerReport(store: Store, f: Filter = {}) {
  const rows = filterBets(store, f)
  const tags = new Map(store.bets.map((b) => [b.id, b.triggers ?? []]))
  const keys = new Set<string>(["(nenhum)"])
  for (const t of tags.values()) for (const k of t) keys.add(k)
  return [...keys].map((k) => ({
    key: k,
    summary: summarizeBets(
      rows.filter((b) =>
        k === "(nenhum)"
          ? !(tags.get(b.id) ?? []).length
          : (tags.get(b.id) ?? []).includes(k)
      )
    ),
  }))
}

/** Odd aumentada x odd normal. */
export function boostReport(store: Store, f: Filter = {}) {
  const rows = filterBets(store, f)
  const boosted = new Set(
    store.bets.filter((b) => b.boost_pct != null).map((b) => b.id)
  )
  return [
    {
      key: "odd aumentada",
      summary: summarizeBets(rows.filter((b) => boosted.has(b.id))),
    },
    {
      key: "odd normal",
      summary: summarizeBets(rows.filter((b) => !boosted.has(b.id))),
    },
  ]
}
