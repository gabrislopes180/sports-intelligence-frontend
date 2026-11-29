"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

import {
  BET_STATUS_LABELS,
  marketLabel,
  prepareBet,
  readRecords,
  sideWords,
  triggerLabel,
  useCommitWrites,
  type Store,
} from "@/entities/records"
import { Button } from "@/shared/ui/button"
import { Facts, Meta, MiniList, Note, Row, Sheet } from "@/shared/ui/layout"
import { notify } from "@/shared/ui/notice"

import { toInput, type Draft } from "../model/draft"
import { useBetDraft } from "../model/store"

/** Revisão final: a aposta só é gravada depois da confirmação explícita. */
export function BetConfirm({
  draft: d,
  onSaved,
}: {
  draft: Draft
  onSaved?: (betId: string) => void
}) {
  const qc = useQueryClient()
  const commit = useCommitWrites()
  const { setDraft } = useBetDraft()
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const p = prepareBet(readRecords(qc) as Store, toInput(d))
      await commit(p.writes)
      const id = p.ids.bets?.[0]
      notify(`Aposta registrada: ${id}`)
      setDraft(null)
      if (id) onSaved?.(id)
    } catch (err) {
      notify(`Não foi salvo. ${(err as Error).message}`, "err")
      setSaving(false)
    }
  }

  return (
    <Sheet>
      <h3 className="m-0 text-[.95rem] font-semibold">Confirme a aposta</h3>
      <Facts
        items={[
          ["Casa", d.bookmaker || "—"],
          [
            "Data",
            `${d.placed.replace("T", " ")}${d.precision === "date" ? " (só data)" : ""}`,
          ],
          ["Tipo", d.bet_type === "multiple" ? "Múltipla" : "Simples"],
          ["Valor", `R$ ${d.stake}`, "font-mono"],
          ["Odd total", d.odds, "font-mono"],
          [
            "Situação",
            `${BET_STATUS_LABELS[d.status] ?? d.status}${d.status !== "pending" ? ` · retorno R$ ${d.payout}` : ""}`,
          ],
        ]}
      />
      {d.boost ? (
        <Meta>
          Odd aumentada: +{d.boost}% sobre {d.base}
        </Meta>
      ) : null}
      {d.ticket ? (
        <Meta>
          Boletim dividido: sua parte R$ {d.stake} de R$ {d.ticket}
        </Meta>
      ) : null}
      {d.triggers.length ? (
        <Meta>Contexto: {d.triggers.map(triggerLabel).join(", ")}</Meta>
      ) : null}
      <MiniList>
        {d.sels.map((s, i) => (
          <li key={i}>
            {s.player || "—"} · {marketLabel(d.sport || "nba", s.market)}{" "}
            {sideWords(s.side)} {s.line}
            {s.odds ? ` @ ${s.odds}` : ""}
          </li>
        ))}
      </MiniList>
      {d.complete ? null : (
        <Note>Pernas ocultas: só as visíveis serão registradas.</Note>
      )}
      <Row>
        <Button onClick={save} disabled={saving}>
          Sim, registrar
        </Button>
        <Button
          variant="outline"
          onClick={() => setDraft({ ...d, step: "edit" })}
        >
          Corrigir
        </Button>
      </Row>
    </Sheet>
  )
}
