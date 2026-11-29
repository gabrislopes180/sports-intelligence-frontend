"use client"

import { create } from "zustand"

import { normalize } from "@/shared/lib/format"

export const useHistorySearch = create<{
  q: string
  setQ(q: string): void
}>((set) => ({ q: "", setQ: (q) => set({ q }) }))

/** Todos os termos da busca aparecem no texto (sem acentos, sem caixa). */
export function matchesSearch(q: string, hay: unknown[]) {
  const terms = normalize(q).split(/\s+/).filter(Boolean)
  const h = normalize(hay.join(" "))
  return terms.every((t) => h.includes(t))
}
