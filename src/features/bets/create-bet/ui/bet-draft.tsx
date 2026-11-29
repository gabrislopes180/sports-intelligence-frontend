"use client"

import { useBetDraft } from "../model/store"
import { BetConfirm } from "./bet-confirm"
import { BetDraftForm } from "./bet-draft-form"

/** Rascunho atual: formulário de edição ou revisão final. */
export function BetDraft({ onSaved }: { onSaved?: (betId: string) => void }) {
  const { draft, rev } = useBetDraft()
  if (!draft) return null
  return draft.step === "confirm" ? (
    <BetConfirm draft={draft} onSaved={onSaved} />
  ) : (
    <BetDraftForm key={rev} draft={draft} />
  )
}
