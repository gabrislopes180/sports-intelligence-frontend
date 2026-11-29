"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { useFieldArray, useForm, useWatch } from "react-hook-form"

import {
  BET_STATUS_LABELS,
  PrepareError,
  prepareBet,
  readRecords,
  SPORT_LABELS,
  SPORTS,
  TRIGGERS,
  type Store,
} from "@/entities/records"
import { Button } from "@/shared/ui/button"
import { Input } from "@/shared/ui/input"
import {
  CheckLabel,
  FieldLabel,
  Grid2,
  Meta,
  Note,
  Row,
  Sheet,
  Thumbs,
} from "@/shared/ui/layout"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"
import { notify } from "@/shared/ui/notice"
import { Textarea } from "@/shared/ui/textarea"

import { blankSel, toInput, withDerivedOdds, type Draft } from "../model/draft"
import { useBetDraft } from "../model/store"

type Values = Omit<
  Draft,
  "source" | "attachments" | "previews" | "uncertain" | "step" | "complete"
> & { hiddenLegs: boolean }

const toValues = (d: Draft): Values => ({
  bookmaker: d.bookmaker,
  sport: d.sport,
  placed: d.placed,
  precision: d.precision,
  event: d.event,
  bet_type: d.bet_type,
  stake: d.stake,
  odds: d.odds,
  status: d.status,
  payout: d.payout,
  hiddenLegs: !d.complete,
  boost: d.boost,
  base: d.base,
  ticket: d.ticket,
  ticketPayout: d.ticketPayout,
  triggers: d.triggers,
  notes: d.notes,
  sels: d.sels,
})

const fromValues = (d: Draft, v: Values): Draft => {
  const { hiddenLegs, ...rest } = v
  const trim = (s: string) => s.trim()
  return {
    ...d,
    ...rest,
    bookmaker: trim(v.bookmaker),
    event: trim(v.event),
    stake: trim(v.stake),
    odds: trim(v.odds),
    payout: trim(v.payout),
    notes: trim(v.notes),
    boost: trim(v.boost),
    base: trim(v.base),
    ticket: trim(v.ticket),
    ticketPayout: trim(v.ticketPayout),
    complete: !hiddenLegs,
    triggers: v.triggers ? [...v.triggers] : [],
    sels: v.sels.map((s) => ({
      ...s,
      player: trim(s.player),
      event: trim(s.event),
      line: trim(s.line),
      odds: trim(s.odds),
      team: "",
      sport: v.sport,
    })),
  }
}

function marketOptions(sport: string, cur: string) {
  const defs = SPORTS.filter((s) => !sport || s.code === sport).flatMap(
    (s) => s.markets
  )
  const seen = new Set<string>()
  const list = [
    ...defs.filter((m) => !seen.has(m.key) && seen.add(m.key)),
    { key: "double_chance", label: "Chance dupla" },
    { key: "other", label: "Outro" },
  ]
  if (cur && !list.some((m) => m.key === cur))
    list.push({ key: cur, label: cur })
  return list
}

const SIDES: [string, string][] = [
  ["over", "acima"],
  ["under", "abaixo"],
  ["yes", "sim"],
  ["no", "não"],
]

/** Formulário da aposta (etapa de edição). "Revisar" valida com as regras do sistema. */
export function BetDraftForm({ draft }: { draft: Draft }) {
  const qc = useQueryClient()
  const { setDraft } = useBetDraft()
  const form = useForm<Values>({ defaultValues: toValues(draft) })
  const { register, control, handleSubmit, getValues } = form
  const sels = useFieldArray({ control, name: "sels" })
  const sport = useWatch({ control, name: "sport" })
  const markets = useWatch({ control, name: "sels" })

  // Guarda o que foi digitado ao sair da aba (o rascunho continua lá na volta).
  useEffect(
    () => () => {
      const cur = useBetDraft.getState().draft
      if (cur?.step === "edit") setDraft(fromValues(cur, getValues()))
    },
    [getValues, setDraft]
  )

  return (
    <Sheet
      render="form"
      onSubmit={handleSubmit((v) => {
        const d = withDerivedOdds(fromValues(draft, v))
        try {
          prepareBet(readRecords(qc) as Store, toInput(d))
          setDraft({ ...d, step: "confirm" })
        } catch (err) {
          setDraft(d)
          notify(
            err instanceof PrepareError || err instanceof Error
              ? err.message
              : String(err),
            "err"
          )
        }
      })}
    >
      <h3 className="m-0 text-[.95rem] font-semibold">
        {draft.source === "print" ? "Aposta lida do print" : "Nova aposta"}
      </h3>
      <Thumbs images={draft.previews} alt="Print enviado" link={false} />
      {draft.uncertain.length ? (
        <Note>Confira: {draft.uncertain.join(", ")}</Note>
      ) : null}
      <Grid2>
        <FieldLabel>
          Casa
          <Input placeholder="Casa A, Casa B…" {...register("bookmaker")} />
        </FieldLabel>
        <FieldLabel>
          Esporte
          <NativeSelect {...register("sport")}>
            <NativeSelectOption value="">Vários</NativeSelectOption>
            {["nba", "nfl", "soccer"].map((s) => (
              <NativeSelectOption key={s} value={s}>
                {SPORT_LABELS[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FieldLabel>
        <FieldLabel>
          Data e hora
          <Input type="datetime-local" required {...register("placed")} />
        </FieldLabel>
        <FieldLabel>
          Precisão
          <NativeSelect {...register("precision")}>
            <NativeSelectOption value="exact">Data e hora</NativeSelectOption>
            <NativeSelectOption value="date">Só a data</NativeSelectOption>
          </NativeSelect>
        </FieldLabel>
        <FieldLabel>
          Jogo (opcional)
          <Input {...register("event")} />
        </FieldLabel>
        <FieldLabel>
          Tipo
          <NativeSelect {...register("bet_type")}>
            <NativeSelectOption value="single">Simples</NativeSelectOption>
            <NativeSelectOption value="multiple">Múltipla</NativeSelectOption>
          </NativeSelect>
        </FieldLabel>
        <FieldLabel>
          Valor apostado (R$)
          <Input inputMode="decimal" required {...register("stake")} />
        </FieldLabel>
        <FieldLabel>
          Odd total
          <Input inputMode="decimal" required {...register("odds")} />
        </FieldLabel>
        <FieldLabel>
          Situação
          <NativeSelect {...register("status")}>
            {["pending", "won", "lost", "void", "cashout"].map((s) => (
              <NativeSelectOption key={s} value={s}>
                {BET_STATUS_LABELS[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FieldLabel>
        <FieldLabel>
          Retorno recebido (R$)
          <Input
            inputMode="decimal"
            placeholder="só se encerrada"
            {...register("payout")}
          />
        </FieldLabel>
      </Grid2>

      {sels.fields.map((field, i) => (
        <fieldset
          key={field.id}
          className="m-0 grid min-w-0 gap-1.5 rounded-[10px] border p-2.5"
        >
          <legend className="px-1 text-[.78rem] text-muted-foreground">
            Seleção {i + 1}
          </legend>
          <Grid2>
            <FieldLabel>
              Jogador
              <Input {...register(`sels.${i}.player`)} />
            </FieldLabel>
            <FieldLabel>
              Time / jogo
              <Input placeholder="opcional" {...register(`sels.${i}.event`)} />
            </FieldLabel>
            <FieldLabel>
              Mercado
              <NativeSelect {...register(`sels.${i}.market`)}>
                {marketOptions(sport, markets?.[i]?.market ?? field.market).map(
                  (m) => (
                    <NativeSelectOption key={m.key} value={m.key}>
                      {m.label}
                    </NativeSelectOption>
                  )
                )}
              </NativeSelect>
            </FieldLabel>
            <FieldLabel>
              Lado
              <NativeSelect {...register(`sels.${i}.side`)}>
                {SIDES.map(([v, l]) => (
                  <NativeSelectOption key={v} value={v}>
                    {l}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FieldLabel>
            <FieldLabel>
              Linha
              <Input
                inputMode="decimal"
                placeholder="ex. 5,5"
                {...register(`sels.${i}.line`)}
              />
            </FieldLabel>
            <FieldLabel>
              Odd da perna
              <Input
                inputMode="decimal"
                placeholder="opcional"
                {...register(`sels.${i}.odds`)}
              />
            </FieldLabel>
          </Grid2>
          {sels.fields.length > 1 ? (
            <Button type="button" variant="link" onClick={() => sels.remove(i)}>
              Remover seleção
            </Button>
          ) : null}
        </fieldset>
      ))}
      <Button
        type="button"
        variant="link"
        onClick={() => sels.append(blankSel(sport))}
      >
        + Adicionar seleção
      </Button>
      <CheckLabel>
        <input type="checkbox" {...register("hiddenLegs")} /> O print não mostra
        todas as pernas
      </CheckLabel>

      <fieldset className="m-0 grid min-w-0 gap-1.5 rounded-[10px] border p-2.5">
        <legend className="px-1 text-[.78rem] text-muted-foreground">
          Detalhes (opcional)
        </legend>
        <Grid2>
          <FieldLabel>
            Odd aumentada (% sobre o ganho)
            <Input
              inputMode="decimal"
              placeholder="ex. 25"
              {...register("boost")}
            />
          </FieldLabel>
          <FieldLabel>
            Odd original (sem aumento)
            <Input
              inputMode="decimal"
              placeholder="se for odd aumentada"
              {...register("base")}
            />
          </FieldLabel>
          <FieldLabel>
            Bilhete inteiro (R$), se dividido
            <Input
              inputMode="decimal"
              placeholder="o valor acima é só a sua parte"
              {...register("ticket")}
            />
          </FieldLabel>
          <FieldLabel>
            Retorno do bilhete inteiro (R$)
            <Input
              inputMode="decimal"
              placeholder="se encerrada"
              {...register("ticketPayout")}
            />
          </FieldLabel>
        </Grid2>
        <Meta>Contexto da aposta (ajuda a medir os gatilhos de impulso):</Meta>
        <div className="my-1.5 grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-3.5 gap-y-1.5">
          {TRIGGERS.map((t) => (
            <CheckLabel key={t.key}>
              <input type="checkbox" value={t.key} {...register("triggers")} />{" "}
              {t.label}
            </CheckLabel>
          ))}
        </div>
      </fieldset>
      <FieldLabel>
        Observações
        <Textarea rows={2} {...register("notes")} />
      </FieldLabel>
      <Row>
        <Button type="submit">Revisar</Button>
        <Button type="button" variant="outline" onClick={() => setDraft(null)}>
          Cancelar
        </Button>
      </Row>
    </Sheet>
  )
}
