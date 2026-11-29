/** Boletim lido de um print da casa de apostas (só o que está visível). */
export interface SlipSelection {
  event: string | null
  player: string | null
  team: string | null
  market_text: string | null
  side: "over" | "under" | "yes" | "no" | null
  line: number | null
  odds: number | null
  result_text: string | null
}

export interface Slip {
  kind: "bet" | "market" | "other"
  bookmaker: string | null
  placed_at_text: string | null
  bet_type: "single" | "multiple" | null
  stake: number | null
  total_odds: number | null
  payout: number | null
  status: "pending" | "won" | "lost" | "void" | "cashout" | null
  hidden_legs: boolean
  selections: SlipSelection[]
  uncertain: string[]
}

export const EMPTY_SLIP: Slip = {
  kind: "other",
  bookmaker: null,
  placed_at_text: null,
  bet_type: null,
  stake: null,
  total_odds: null,
  payout: null,
  status: null,
  hidden_legs: false,
  selections: [],
  uncertain: [],
}
