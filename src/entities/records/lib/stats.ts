/**
 * Cálculos de desempenho. Funções puras, sem acesso ao banco, para que possam
 * ser testadas isoladamente.
 *
 * Regras:
 *  - Lucro/prejuízo existe apenas no nível da APOSTA (bets). Uma múltipla
 *    perdida conta o prejuízo uma única vez, nunca por seleção.
 *  - Apostas pendentes não entram em lucro, ROI, taxa de acerto nem odd média.
 *  - Taxa de acerto de apostas: (won + half_won) / (won + half_won + lost + half_lost).
 *    Anuladas (void) e cash-out não entram no denominador.
 *  - Desempenho por jogador/mercado/posição/equipe: o resultado FINANCEIRO usa
 *    apenas apostas simples (atribuição inequívoca). O acerto das seleções
 *    (inclusive dentro de múltiplas) é mostrado separadamente, sem valores.
 *  - Previsões: só as verificáveis (com mercado/linha) entram na taxa de acerto.
 *    Hipóteses qualitativas são apenas contadas. Previsões nunca geram lucro.
 *  - Só apostas com record_status "confirmed" entram em qualquer cálculo.
 *    Incompletas, não confirmadas e duplicatas ficam guardadas, mas fora.
 *  - Retorno "derived" (calculado, não confirmado) fica fora dos totais;
 *    "approximate" entra, mas é contado e sinalizado.
 *  - Valor esperado só existe com probabilidade estimada independente da odd.
 */

export const APP_TIMEZONE = "America/Sao_Paulo"

export type BetStatus =
  "pending" | "won" | "lost" | "void" | "half_won" | "half_lost" | "cashout"
export type SelectionOutcome =
  | "pending"
  | "won"
  | "lost"
  | "void"
  | "push"
  | "half_won"
  | "half_lost"
  | "unknown"
export type RecordStatus =
  "confirmed" | "incomplete" | "unconfirmed" | "duplicate"
export type PayoutKind = "confirmed" | "approximate" | "derived"
export type PredictionOutcome = "hit" | "miss" | "push" | "void"
export type Side = "over" | "under" | "yes" | "no"

export interface SelectionLike {
  id?: string
  bet_id?: string
  sport: string
  market: string
  player_name?: string | null
  team_name?: string | null
  opponent_name?: string | null
  position?: string | null
  event_label?: string | null
  side?: Side | null
  line?: number | string | null
  odds?: number | string | null
  actual_value?: number | string | null
  outcome: SelectionOutcome
}

export interface BetLike {
  id: string
  bet_type: "single" | "multiple"
  sport: string | null
  placed_at: string
  stake: number | string | null
  total_odds: number | string | null
  status: BetStatus
  payout: number | string | null
  record_status?: RecordStatus
  payout_kind?: PayoutKind | null
  selections?: SelectionLike[]
}

/** Apenas registros confirmados entram nos cálculos. */
export function isCountable(b: Pick<BetLike, "record_status">): boolean {
  return (b.record_status ?? "confirmed") === "confirmed"
}

export interface PredictionLike {
  id?: string
  sport: string
  kind: "verifiable" | "qualitative"
  market?: string | null
  side?: Side | null
  line?: number | string | null
  player_name?: string | null
  position?: string | null
  author?: string | null
  recommendation_class?: string | null
  outcome?: PredictionOutcome | null
  actual_value?: number | string | null
}

export function num(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null
  const n = typeof v === "number" ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

function round(n: number, digits = 2): number {
  const f = 10 ** digits
  return Math.round(n * f) / f
}

/** Retorno sugerido (inclui a stake) a partir do status. Cash-out exige valor informado. */
export function suggestedPayout(
  status: BetStatus,
  stake: number,
  odds: number
): number | null {
  switch (status) {
    case "won":
      return round(stake * odds)
    case "lost":
      return 0
    case "void":
      return round(stake)
    case "half_won":
      return round((stake / 2) * odds + stake / 2)
    case "half_lost":
      return round(stake / 2)
    default:
      return null
  }
}

export function isSettled(bet: Pick<BetLike, "status">): boolean {
  return bet.status !== "pending"
}

/** Lucro de uma aposta resolvida; null se pendente ou sem retorno informado. */
export function betProfit(bet: BetLike): number | null {
  if (!isSettled(bet) || !isCountable(bet)) return null
  const payout = num(bet.payout)
  const stake = num(bet.stake)
  if (payout === null || stake === null) return null
  return round(payout - stake)
}

export interface BetSummary {
  bets: number
  settled: number
  pending: number
  pendingStake: number
  totalStaked: number
  totalReturn: number
  profit: number
  roi: number | null
  wins: number
  losses: number
  voids: number
  cashouts: number
  hitRate: number | null
  avgOdds: number | null
  /** Registros guardados mas fora dos cálculos (incompletos, não confirmados, duplicatas). */
  excluded: number
  /** Resolvidas cujo retorno é apenas derivado (fora dos totais). */
  derivedPayout: number
  /** Resolvidas com retorno aproximado (dentro dos totais, sinalizadas). */
  approximatePayout: number
}

export function summarizeBets(bets: BetLike[]): BetSummary {
  let settled = 0,
    pending = 0,
    pendingStake = 0,
    totalStaked = 0,
    totalReturn = 0,
    wins = 0,
    losses = 0,
    voids = 0,
    cashouts = 0,
    oddsSum = 0,
    oddsCount = 0,
    excluded = 0,
    derivedPayout = 0,
    approximatePayout = 0

  for (const bet of bets) {
    if (!isCountable(bet)) {
      excluded++
      continue
    }
    const stake = num(bet.stake) ?? 0
    if (!isSettled(bet)) {
      pending++
      pendingStake += stake
      continue
    }
    const payout = num(bet.payout)
    if (payout === null) continue // registro incompleto: preservado, mas fora do cálculo
    if (bet.payout_kind === "derived") {
      derivedPayout++
      continue
    }
    if (bet.payout_kind === "approximate") approximatePayout++
    settled++
    totalStaked += stake
    totalReturn += payout
    if (bet.status === "won" || bet.status === "half_won") wins++
    else if (bet.status === "lost" || bet.status === "half_lost") losses++
    else if (bet.status === "void") voids++
    else if (bet.status === "cashout") cashouts++
    if (bet.status !== "void") {
      const odds = num(bet.total_odds)
      if (odds !== null) {
        oddsSum += odds
        oddsCount++
      }
    }
  }

  const profit = totalReturn - totalStaked
  return {
    bets: bets.length - excluded,
    settled,
    pending,
    pendingStake: round(pendingStake),
    totalStaked: round(totalStaked),
    totalReturn: round(totalReturn),
    profit: round(profit),
    roi: totalStaked > 0 ? profit / totalStaked : null,
    wins,
    losses,
    voids,
    cashouts,
    hitRate: wins + losses > 0 ? wins / (wins + losses) : null,
    avgOdds: oddsCount > 0 ? round(oddsSum / oddsCount, 3) : null,
    excluded,
    derivedPayout,
    approximatePayout,
  }
}

export interface GroupRow<T> {
  key: string
  summary: T
}

export function groupBets(
  bets: BetLike[],
  keyFn: (b: BetLike) => string | null
): GroupRow<BetSummary>[] {
  const groups = new Map<string, BetLike[]>()
  for (const b of bets) {
    const k = keyFn(b) ?? "—"
    const list = groups.get(k)
    if (list) list.push(b)
    else groups.set(k, [b])
  }
  return [...groups.entries()].map(([key, list]) => ({
    key,
    summary: summarizeBets(list),
  }))
}

/** "YYYY-MM" no fuso do aplicativo. */
export function monthKey(iso: string, timeZone = APP_TIMEZONE): string {
  const d = new Date(iso)
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(d)
  const y = parts.find((p) => p.type === "year")?.value
  const m = parts.find((p) => p.type === "month")?.value
  return `${y}-${m}`
}

export function byMonth(bets: BetLike[]): GroupRow<BetSummary>[] {
  return groupBets(bets, (b) => monthKey(b.placed_at)).sort((a, b) =>
    a.key.localeCompare(b.key)
  )
}

export function bySport(bets: BetLike[]): GroupRow<BetSummary>[] {
  return groupBets(bets, (b) => b.sport ?? "mixed")
}

export const ODDS_BUCKETS: { key: string; min: number; max: number }[] = [
  { key: "1.01–1.49", min: 1, max: 1.5 },
  { key: "1.50–1.79", min: 1.5, max: 1.8 },
  { key: "1.80–1.99", min: 1.8, max: 2 },
  { key: "2.00–2.49", min: 2, max: 2.5 },
  { key: "2.50–3.49", min: 2.5, max: 3.5 },
  { key: "3.50–5.99", min: 3.5, max: 6 },
  { key: "6.00+", min: 6, max: Infinity },
]

export function oddsBucket(
  odds: number | string | null | undefined
): string | null {
  const o = num(odds)
  if (o === null) return null
  return ODDS_BUCKETS.find((b) => o >= b.min && o < b.max)?.key ?? null
}

export function byOddsBucket(bets: BetLike[]): GroupRow<BetSummary>[] {
  const rows = groupBets(bets, (b) => oddsBucket(b.total_odds))
  const order = ODDS_BUCKETS.map((b) => b.key)
  return rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
}

// ---------------------------------------------------------------------------
// Seleções
// ---------------------------------------------------------------------------

export interface SelectionTally {
  total: number
  won: number
  lost: number
  pushOrVoid: number
  pending: number
  /** Jogo realizado, mas resultado da seleção não verificado. */
  unknown: number
  hitRate: number | null
}

export function tallySelections(selections: SelectionLike[]): SelectionTally {
  let won = 0,
    lost = 0,
    pushOrVoid = 0,
    pending = 0,
    unknown = 0
  for (const s of selections) {
    if (s.outcome === "won" || s.outcome === "half_won") won++
    else if (s.outcome === "lost" || s.outcome === "half_lost") lost++
    else if (s.outcome === "pending") pending++
    else if (s.outcome === "unknown") unknown++
    else pushOrVoid++
  }
  return {
    total: selections.length,
    won,
    lost,
    pushOrVoid,
    pending,
    unknown,
    hitRate: won + lost > 0 ? won / (won + lost) : null,
  }
}

export interface DimensionRow {
  key: string
  /** Resultado financeiro apenas de apostas simples com essa chave. */
  singles: BetSummary
  /** Acerto de todas as seleções com essa chave (simples + múltiplas). */
  selections: SelectionTally
  /** Quantas seleções com essa chave estão dentro de múltiplas. */
  inMultiples: number
}

export type Dimension =
  "market" | "player_name" | "team_name" | "opponent_name" | "position"

/**
 * Desempenho por dimensão de seleção (jogador, mercado, posição, equipe...).
 * Finanças: só simples. Acertos: todas as seleções.
 */
export function byDimension(
  bets: BetLike[],
  dimension: Dimension,
  labelFn: (sel: SelectionLike) => string | null = (s) =>
    (s[dimension] as string | null | undefined) ?? null
): DimensionRow[] {
  const singles = new Map<string, BetLike[]>()
  const sels = new Map<string, SelectionLike[]>()
  const multiCount = new Map<string, number>()

  for (const bet of bets) {
    if (!isCountable(bet)) continue
    const selections = bet.selections ?? []
    for (const sel of selections) {
      const key = labelFn(sel)
      if (!key) continue
      ;(sels.get(key) ?? sels.set(key, []).get(key)!).push(sel)
      if (bet.bet_type === "multiple")
        multiCount.set(key, (multiCount.get(key) ?? 0) + 1)
    }
    if (bet.bet_type === "single" && selections.length === 1) {
      const key = labelFn(selections[0])
      if (key) (singles.get(key) ?? singles.set(key, []).get(key)!).push(bet)
    }
  }

  return [...sels.keys()]
    .map((key) => ({
      key,
      singles: summarizeBets(singles.get(key) ?? []),
      selections: tallySelections(sels.get(key) ?? []),
      inMultiples: multiCount.get(key) ?? 0,
    }))
    .sort(
      (a, b) =>
        b.selections.total - a.selections.total || a.key.localeCompare(b.key)
    )
}

/**
 * Distância entre resultado real e linha, com sinal a favor da aposta:
 * positivo = venceu por X; negativo = perdeu por X. Null se não aplicável.
 */
export function lineMargin(
  side: Side | null | undefined,
  line: number | string | null | undefined,
  actual: number | string | null | undefined
): number | null {
  const l = num(line)
  const a = num(actual)
  if (l === null || a === null) return null
  if (side === "over") return round(a - l)
  if (side === "under") return round(l - a)
  return null
}

export interface NearMissOptions {
  /** Diferença absoluta máxima (unidades do mercado). */
  absolute: number
  /** Diferença relativa máxima (fração da linha). */
  relative: number
}

export const DEFAULT_NEAR_MISS: NearMissOptions = {
  absolute: 1,
  relative: 0.05,
}

export function nearMissThreshold(
  line: number,
  opts: NearMissOptions = DEFAULT_NEAR_MISS
): number {
  return Math.max(opts.absolute, Math.abs(line) * opts.relative)
}

export interface NearMiss {
  betId: string | undefined
  betType: "single" | "multiple"
  selection: SelectionLike
  margin: number
  threshold: number
  /** Única seleção perdida da múltipla (a múltipla caiu só por ela). */
  soleLoserInMultiple: boolean
}

/** Seleções perdidas por pequena diferença em relação à linha. */
export function nearMisses(
  bets: BetLike[],
  opts: NearMissOptions = DEFAULT_NEAR_MISS
): NearMiss[] {
  const out: NearMiss[] = []
  for (const bet of bets) {
    if (!isCountable(bet)) continue
    const sels = bet.selections ?? []
    const lostCount = sels.filter(
      (s) => s.outcome === "lost" || s.outcome === "half_lost"
    ).length
    for (const sel of sels) {
      if (sel.outcome !== "lost" && sel.outcome !== "half_lost") continue
      const margin = lineMargin(sel.side, sel.line, sel.actual_value)
      const line = num(sel.line)
      // Linhas abaixo de 1 (ex.: TD a qualquer momento 0,5) são, na prática, sim/não: não há "perto".
      if (margin === null || line === null || margin >= 0 || Math.abs(line) < 1)
        continue
      const threshold = nearMissThreshold(line, opts)
      if (Math.abs(margin) <= threshold) {
        out.push({
          betId: bet.id,
          betType: bet.bet_type,
          selection: sel,
          margin,
          threshold: round(threshold),
          soleLoserInMultiple: bet.bet_type === "multiple" && lostCount === 1,
        })
      }
    }
  }
  return out.sort((a, b) => b.margin - a.margin)
}

// ---------------------------------------------------------------------------
// Previsões
// ---------------------------------------------------------------------------

export interface PredictionSummary {
  total: number
  qualitative: number
  verifiable: number
  settled: number
  pending: number
  hits: number
  misses: number
  pushes: number
  voids: number
  hitRate: number | null
  avgMargin: number | null
}

export function summarizePredictions(
  preds: PredictionLike[]
): PredictionSummary {
  let qualitative = 0,
    verifiable = 0,
    pending = 0,
    hits = 0,
    misses = 0,
    pushes = 0,
    voids = 0,
    marginSum = 0,
    marginCount = 0
  for (const p of preds) {
    if (p.kind === "qualitative") {
      qualitative++
      continue
    }
    verifiable++
    switch (p.outcome) {
      case "hit":
        hits++
        break
      case "miss":
        misses++
        break
      case "push":
        pushes++
        break
      case "void":
        voids++
        break
      default:
        pending++
    }
    const favorable =
      !p.recommendation_class || p.recommendation_class === "favorable"
    if (
      favorable &&
      (p.outcome === "hit" || p.outcome === "miss" || p.outcome === "push")
    ) {
      const m = lineMargin(p.side, p.line, p.actual_value)
      if (m !== null) {
        marginSum += m
        marginCount++
      }
    }
  }
  return {
    total: preds.length,
    qualitative,
    verifiable,
    settled: hits + misses + pushes + voids,
    pending,
    hits,
    misses,
    pushes,
    voids,
    hitRate: hits + misses > 0 ? hits / (hits + misses) : null,
    avgMargin: marginCount > 0 ? round(marginSum / marginCount) : null,
  }
}

export function groupPredictions<T extends PredictionLike>(
  preds: T[],
  keyFn: (p: T) => string | null
): GroupRow<PredictionSummary>[] {
  const groups = new Map<string, T[]>()
  for (const p of preds) {
    const k = keyFn(p) ?? "—"
    ;(groups.get(k) ?? groups.set(k, []).get(k)!).push(p)
  }
  return [...groups.entries()]
    .map(([key, list]) => ({ key, summary: summarizePredictions(list) }))
    .sort(
      (a, b) =>
        b.summary.verifiable - a.summary.verifiable ||
        a.key.localeCompare(b.key)
    )
}

/** Sugere o resultado de uma previsão verificável a partir do valor real. */
export function suggestPredictionOutcome(
  side: Side | null | undefined,
  line: number | string | null | undefined,
  actual: number | string | null | undefined
): PredictionOutcome | null {
  const m = lineMargin(side, line, actual)
  if (m === null) return null
  if (m > 0) return "hit"
  if (m < 0) return "miss"
  return "push"
}

// ---------------------------------------------------------------------------
// Etapa 2: probabilidade implícita e valor esperado
// ---------------------------------------------------------------------------

/** Probabilidade implícita na odd decimal (inclui a margem da casa). */
export function impliedProbability(
  odds: number | string | null | undefined
): number | null {
  const o = num(odds)
  return o !== null && o > 1 ? 1 / o : null
}

/**
 * Valor esperado por unidade apostada: p × odd − 1.
 * Só é calculado com probabilidade estimada INDEPENDENTE da odd e com
 * justificativa registrada; caso contrário retorna null (não calculável).
 */
export function expectedValue(
  estimatedProbability: number | string | null | undefined,
  odds: number | string | null | undefined,
  basis: string | null | undefined
): number | null {
  const p = num(estimatedProbability)
  const o = num(odds)
  if (p === null || o === null || o <= 1 || p <= 0 || p >= 1) return null
  if (!basis || !basis.trim()) return null
  return p * o - 1
}
