"use client"

import { create } from "zustand"

import { useRecords } from "@/entities/records"
import { BetDraft, NewBetActions } from "@/features/bets/create-bet"
import {
  BetFilters,
  filterBetRows,
  useBetFilters,
} from "@/features/bets/filter-bets"
import { Meta, Pane, PaneHeader } from "@/shared/ui/layout"
import { RecordEmpty, RecordList } from "@/shared/ui/record-list"

import { BetCard } from "./bet-card"

/** Aposta expandida (mantida ao trocar de aba). */
const useOpenBet = create<{ id: string | null }>(() => ({ id: null }))

/** Minhas Apostas: histórico completo com filtros e busca; registro por print ou manual; liquidação. */
export function BetsPanel() {
  const { data: store } = useRecords()
  const filters = useBetFilters()
  const openId = useOpenBet((s) => s.id)
  if (!store) return null

  const rows = filterBetRows(store, filters)
  const total = store.bets.filter((b) => !b.is_test).length

  return (
    <Pane>
      <PaneHeader title="Minhas apostas">
        <NewBetActions />
      </PaneHeader>
      <BetDraft onSaved={(id) => useOpenBet.setState({ id })} />
      <BetFilters />
      <Meta>
        {rows.length} de {total} registros
        {rows.length !== total ? " (filtrados)" : ""}. Inclui pendentes,
        incompletos e registros de referência.
      </Meta>
      <RecordList>
        {rows.length ? (
          rows.map((r) => (
            <BetCard
              key={r.id}
              row={r}
              store={store}
              open={openId === r.id}
              onToggle={() =>
                useOpenBet.setState({ id: openId === r.id ? null : r.id })
              }
            />
          ))
        ) : (
          <RecordEmpty>Nenhuma aposta neste filtro.</RecordEmpty>
        )}
      </RecordList>
    </Pane>
  )
}
