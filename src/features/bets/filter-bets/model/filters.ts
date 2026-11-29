"use client"

import { create } from "zustand"

import { betRows, marketLabel, type Store } from "@/entities/records"

export type BetFilters = {
  sport: string
  from: string
  to: string
  q: string
  market: string
  book: string
  result: string
}

const EMPTY: BetFilters = {
  sport: "",
  from: "",
  to: "",
  q: "",
  market: "",
  book: "",
  result: "",
}

export const useBetFilters = create<
  BetFilters & { set(p: Partial<BetFilters>): void }
>((set) => ({ ...EMPTY, set: (p) => set(p) }))

/** Apostas do filtro, mais recentes primeiro (inclui pendentes, incompletas e de referência). */
export function filterBetRows(store: Store, f: BetFilters) {
  const q = f.q.toLowerCase()
  return betRows(store)
    .filter((b) => {
      const raw = store.bets.find((x) => x.id === b.id)!
      if (
        f.sport &&
        b.sport !== f.sport &&
        !b.selections.some((s) => s.sport === f.sport)
      )
        return false
      if (f.from && b.placed_date < f.from) return false
      if (f.to && b.placed_date > f.to) return false
      if (f.book && (raw.bookmaker ?? "") !== f.book) return false
      if (f.market && !b.selections.some((s) => s.market === f.market))
        return false
      if (
        f.result === "excluded"
          ? b.record_status === "confirmed"
          : f.result &&
            (b.status !== f.result || b.record_status !== "confirmed")
      )
        return false
      if (q) {
        const hay = [
          raw.id,
          raw.event_label,
          raw.bookmaker,
          raw.notes,
          ...b.selections.flatMap((s) => [
            s.player_name,
            s.team_name,
            s.opponent_name,
            s.market,
            marketLabel(s.sport || "nba", s.market),
          ]),
        ]
          .join(" ")
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    .sort((a, b) => b.placed_at.localeCompare(a.placed_at))
}
