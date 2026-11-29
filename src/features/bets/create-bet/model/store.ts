"use client"

import { create } from "zustand"

import type { Draft } from "./draft"

/** Rascunho em edição (sobrevive à troca de aba, como no protótipo). */
export const useBetDraft = create<{
  draft: Draft | null
  /** Muda a cada rascunho novo (reinicia o formulário). */
  rev: number
  startDraft(d: Draft): void
  setDraft(d: Draft | null): void
}>((set) => ({
  draft: null,
  rev: 0,
  startDraft: (draft) => set((s) => ({ draft, rev: s.rev + 1 })),
  setDraft: (draft) => set({ draft }),
}))
