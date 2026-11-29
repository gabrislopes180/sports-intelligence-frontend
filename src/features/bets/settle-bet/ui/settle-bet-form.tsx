"use client"

import { useForm } from "react-hook-form"

import {
  prepareSettle,
  readRecords,
  useCommitWrites,
  type Store,
} from "@/entities/records"
import { useQueryClient } from "@tanstack/react-query"
import { toNum } from "@/shared/lib/format"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { FieldLabel, Grid2, Meta, Sheet } from "@/shared/ui/layout"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"
import { notify } from "@/shared/ui/notice"

const RESULTS: [string, string][] = [
  ["won", "Green"],
  ["lost", "Red"],
  ["void", "Anulada"],
  ["cashout", "Cash-out"],
  ["half_won", "Meio green"],
  ["half_lost", "Meio red"],
]

/** Registra o resultado de uma aposta em aberto com o retorno que a casa pagou. */
export function SettleBetForm({ betId }: { betId: string }) {
  const qc = useQueryClient()
  const commit = useCommitWrites()
  const { register, handleSubmit } = useForm({
    defaultValues: { status: "won", payout: "" },
  })

  return (
    <Sheet
      render="form"
      onSubmit={handleSubmit(async ({ status, payout }) => {
        try {
          const p = prepareSettle(readRecords(qc) as Store, {
            bet_id: betId,
            status,
            payout: toNum(payout),
            if_version: 1,
            note: "Registrado pelo aplicativo com o valor informado pelo usuário.",
          })
          await commit(p.writes)
          notify("Resultado registrado.")
        } catch (err) {
          notify(`Não foi salvo. ${(err as Error).message}`, "err")
        }
      })}
    >
      <Grid2>
        <FieldLabel>
          Resultado
          <NativeSelect {...register("status")}>
            {RESULTS.map(([v, l]) => (
              <NativeSelectOption key={v} value={v}>
                {l}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FieldLabel>
        <FieldLabel>
          Retorno recebido (R$)
          <Input
            inputMode="decimal"
            placeholder="0,00 se perdeu"
            required
            {...register("payout")}
          />
        </FieldLabel>
      </Grid2>
      <Meta>
        Informe o valor que a casa pagou. O sistema nunca calcula retorno por
        valor × odd.
      </Meta>
      <Button type="submit">Registrar resultado</Button>
    </Sheet>
  )
}
