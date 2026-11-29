"use client"

import { create } from "zustand"

import type { Research } from "@/entities/records"

/** Estado da aba Pesquisa (mantido ao trocar de aba, como no protótipo). */
export const useResearchUi = create<{
  /** Pesquisa aberta na conversa. */
  openId: string | null
  /** Prints anexados ao próximo pedido. */
  pendingFiles: File[]
  busy: boolean
  /** Pedido aguardando confirmação (antes de gastar o limite do plano). */
  confirm: { text: string; similar: Research | null } | null
  draft: string
}>(() => ({
  openId: null,
  pendingFiles: [],
  busy: false,
  confirm: null,
  draft: "",
}))
