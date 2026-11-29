"use client"

import { create } from "zustand"

import type { Filter } from "@/entities/records"

/** Filtro das estatísticas: esporte e período (data da aposta). */
export const useStatsFilter = create<{
  filter: Filter & { sport?: string }
  set(p: Partial<Filter & { sport?: string }>): void
}>((set) => ({
  filter: {},
  set: (p) => set((s) => ({ filter: { ...s.filter, ...p } })),
}))
