"use client"

import { create } from "zustand"

import type { LiveSession } from "./types"

/** Estado ao vivo das sessões, por id da pesquisa (não vai para o banco). */
export const useLiveSessions = create<{
  byResearch: Record<string, LiveSession>
  patch(id: string, p: Partial<LiveSession>): void
}>((set) => ({
  byResearch: {},
  patch: (id, p) =>
    set((s) => ({
      byResearch: { ...s.byResearch, [id]: { ...s.byResearch[id], ...p } },
    })),
}))
