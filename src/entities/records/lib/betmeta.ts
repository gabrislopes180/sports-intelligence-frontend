/**
 * Registro ampliado de apostas (17/11/2026): gatilhos, odd aumentada, boletim dividido,
 * CLV (odd pega x odd de fechamento), red por lesão e data no fuso de Brasília.
 * Sem dependências de Node: usado pela CLI e pelo aplicativo.
 */
import type { Bet, Result, Selection } from "../model/schema"

/** Contexto/gatilhos da aposta. Os de impulso vêm do histórico do usuário (ago–nov/2026). */
export const TRIGGERS: { key: string; label: string; impulse: boolean }[] = [
  { key: "assistindo", label: "Vou assistir o jogo", impulse: false },
  { key: "amigos", label: "Com amigos", impulse: true },
  { key: "mesmo_jogo", label: "2ª aposta no mesmo jogo", impulse: true },
  { key: "pos_green", label: "Depois de green grande", impulse: true },
  { key: "bonus", label: "Bônus / crédito / sem risco", impulse: true },
  { key: "tedio", label: "Tédio", impulse: true },
  { key: "recuperar", label: "Recuperar prejuízo", impulse: true },
  { key: "tipster", label: "Indicação de tipster", impulse: false },
]
export const triggerLabel = (k: string) =>
  TRIGGERS.find((t) => t.key === k)?.label ?? k

/** Brasil sem horário de verão desde 2019: UTC−3 fixo. */
export function localDate(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return iso.slice(0, 10)
  return new Date(t - 3 * 3600_000).toISOString().slice(0, 10)
}

/** Odd efetiva de uma odd aumentada (o aumento vale sobre o ganho). */
export function boostedOdds(base: number, boostPct: number): number {
  return Math.round((1 + (base - 1) * (1 + boostPct / 100)) * 1000) / 1000
}

/** CLV = odd pega ÷ odd de fechamento − 1 (positivo = pegou preço melhor que o fechamento). */
export function clv(
  taken: number | null | undefined,
  closing: number | null | undefined
): number | null {
  if (!taken || !closing || taken <= 1 || closing <= 1) return null
  return Math.round((taken / closing - 1) * 10000) / 10000
}

/** CLV da aposta: usa a odd sem aumento (o fechamento do mercado não tem aumento). */
export function betClv(
  b: Pick<Bet, "total_odds" | "base_odds" | "closing_odds">
): number | null {
  return clv(b.base_odds ?? b.total_odds, b.closing_odds)
}
export function selectionClv(
  s: Pick<Selection, "odds" | "closing_odds">
): number | null {
  return clv(s.odds, s.closing_odds)
}

/** Valor contra a odd justa (sem margem): odd ÷ justa − 1. */
export function edgeVsFair(
  b: Pick<Bet, "total_odds" | "fair_odds">
): number | null {
  return clv(b.total_odds, b.fair_odds)
}

/** Red por lesão: campo novo ou, nos registros antigos, o prefixo em source_note. */
export function injuryOf(
  r:
    | (Pick<Result, "source_note"> & { injury?: Result["injury"] | null })
    | undefined
    | null
): "player" | "qb" | null {
  if (!r) return null
  if (r.injury) return r.injury
  const n = r.source_note ?? ""
  if (/^LES[ÃA]O \(do QB\)/i.test(n)) return "qb"
  if (/^LES[ÃA]O/i.test(n)) return "player"
  return null
}
