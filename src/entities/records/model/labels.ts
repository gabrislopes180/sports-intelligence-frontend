/** Rótulos de exibição usados em todas as telas. */
import { marketLabel } from "./sports"

export const SPORT_LABELS: Record<string, string> = {
  nfl: "NFL",
  nba: "NBA",
  soccer: "Futebol",
}

export const BET_STATUS_LABELS: Record<string, string> = {
  pending: "em aberto",
  won: "green",
  lost: "red",
  void: "anulada",
  cashout: "cash-out",
  half_won: "meio green",
  half_lost: "meio red",
}

/** Rótulo do mercado procurando nos três esportes (para listas que misturam esportes). */
export function anySportMarketLabel(key: string) {
  for (const s of ["nba", "nfl", "soccer"]) {
    const l = marketLabel(s, key)
    if (l !== key) return l
  }
  return key
}

/** "acima de" / "abaixo de" para linhas over/under. */
export const sideWords = (side: string | null | undefined) =>
  side === "under" ? "abaixo de" : side === "over" ? "acima de" : (side ?? "")
