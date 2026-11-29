/** Selos e avisos passivos dos registros. */
import { Chip, type Tone } from "@/shared/ui/chip"
import { Note } from "@/shared/ui/layout"

import { SMALL_SAMPLE } from "../lib/analytics"
import type { Result } from "../model/schema"
import { BET_STATUS_LABELS } from "../model/labels"

export function SampleNote({ n }: { n: number }) {
  return n > 0 && n < SMALL_SAMPLE ? (
    <Note>Amostra pequena (n={n}): não indica desempenho futuro.</Note>
  ) : null
}

export function BetStatusChip({ status }: { status: string }) {
  const t: Tone =
    status === "won"
      ? "pos"
      : status === "lost"
        ? "neg"
        : status === "pending"
          ? "warn"
          : ""
  return <Chip tone={t}>{BET_STATUS_LABELS[status] ?? status}</Chip>
}

type PredLike = {
  kind?: string
  superseded_by?: string | null
  result?: Pick<Result, "status" | "outcome"> | null
}

/** Situação de uma previsão: hipótese, versão substituída, pendente, acerto/erro. */
export function PredictionOutcomeChip({
  prediction: p,
  hypothesis = false,
}: {
  prediction: PredLike
  /** Mostra "hipótese" para previsões não verificáveis. */
  hypothesis?: boolean
}) {
  const res = p.result
  if (hypothesis && p.kind !== "verifiable") return <Chip>hipótese</Chip>
  if (p.superseded_by) return <Chip>versão substituída</Chip>
  if (!res || res.status === "pending") return <Chip tone="warn">pendente</Chip>
  if (res.status === "unverifiable") return <Chip>não verificável</Chip>
  if (res.outcome === "hit") return <Chip tone="pos">acerto</Chip>
  if (res.outcome === "miss") return <Chip tone="neg">erro</Chip>
  return <Chip>{String(res.outcome ?? "—")}</Chip>
}

/** Resultado de uma seleção de aposta (green/red/sem resultado). */
export function SelectionOutcomeChip({
  result: rr,
}: {
  result?: Pick<Result, "status" | "outcome"> | null
}) {
  if (rr?.status === "confirmed")
    return rr.outcome === "hit" ? (
      <Chip tone="pos">green</Chip>
    ) : rr.outcome === "miss" ? (
      <Chip tone="neg">red</Chip>
    ) : (
      <Chip>{rr.outcome ?? "—"}</Chip>
    )
  if (rr)
    return (
      <Chip>
        {rr.status === "unverifiable" ? "não verificável" : rr.status}
      </Chip>
    )
  return <Chip tone="warn">sem resultado</Chip>
}
