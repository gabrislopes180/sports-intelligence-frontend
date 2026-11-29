"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"

import {
  prepareClose,
  readRecords,
  useCommitWrites,
  type Store,
} from "@/entities/records"
import { toNum } from "@/shared/lib/format"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import { FieldLabel, Meta, Sheet } from "@/shared/ui/layout"
import { notify } from "@/shared/ui/notice"

/** Odd de fechamento (perto do início do jogo), para medir o CLV. */
export function ClosingOddsForm({ betId }: { betId: string }) {
  const qc = useQueryClient()
  const commit = useCommitWrites()
  const { register, handleSubmit } = useForm({
    defaultValues: { closing: "" },
  })

  return (
    <Sheet
      render="form"
      onSubmit={handleSubmit(async ({ closing }) => {
        try {
          const p = prepareClose(readRecords(qc) as Store, {
            bet_id: betId,
            if_version: 1,
            closing_odds: toNum(closing),
          })
          await commit(p.writes)
          notify(p.summary)
        } catch (err) {
          notify(`Não foi salvo. ${(err as Error).message}`, "err")
        }
      })}
    >
      <FieldLabel>
        Odd de fechamento (perto do início do jogo)
        <Input
          inputMode="decimal"
          placeholder="ex. 1,95"
          required
          {...register("closing")}
        />
      </FieldLabel>
      <Meta>
        Compara a odd que você pegou com a do fechamento (CLV): positivo = pegou
        preço melhor que o mercado no fim.
      </Meta>
      <Button type="submit" variant="outline">
        Registrar fechamento
      </Button>
    </Sheet>
  )
}
