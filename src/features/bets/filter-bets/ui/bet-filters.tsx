"use client"

import { useEffect, useState } from "react"

import { marketLabel, useRecords } from "@/entities/records"
import { Input } from "@/shared/ui/input"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import { useBetFilters } from "../model/filters"

function Opts({ items }: { items: [string, string][] }) {
  return items.map(([v, l]) => (
    <NativeSelectOption key={v} value={v}>
      {l}
    </NativeSelectOption>
  ))
}

export function BetFilters() {
  const { data: store } = useRecords()
  const f = useBetFilters()
  const [q, setQ] = useState(f.q)

  // Busca com pequena espera para não refiltrar a cada tecla.
  useEffect(() => {
    const t = setTimeout(
      () => useBetFilters.getState().set({ q: q.trim() }),
      250
    )
    return () => clearTimeout(t)
  }, [q])

  const books = [
    ...new Set((store?.bets ?? []).map((b) => b.bookmaker).filter(Boolean)),
  ].sort() as string[]
  const markets = [
    ...new Set((store?.selections ?? []).map((s) => s.market)),
  ].sort()

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 [&>*]:min-w-0">
      <Input
        type="search"
        className="col-span-full"
        placeholder="Buscar jogador, jogo, mercado ou ID"
        aria-label="Buscar"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <NativeSelect
        aria-label="Esporte"
        value={f.sport}
        onChange={(e) => f.set({ sport: e.target.value })}
      >
        <Opts
          items={[
            ["", "Todos os esportes"],
            ["nba", "NBA"],
            ["nfl", "NFL"],
            ["soccer", "Futebol"],
          ]}
        />
      </NativeSelect>
      <NativeSelect
        aria-label="Resultado"
        value={f.result}
        onChange={(e) => f.set({ result: e.target.value })}
      >
        <Opts
          items={[
            ["", "Todos os resultados"],
            ["won", "Green"],
            ["lost", "Red"],
            ["pending", "Em aberto"],
            ["void", "Anulada"],
            ["excluded", "Fora dos cálculos"],
          ]}
        />
      </NativeSelect>
      <NativeSelect
        aria-label="Mercado"
        value={f.market}
        onChange={(e) => f.set({ market: e.target.value })}
      >
        <Opts
          items={[
            ["", "Todos os mercados"],
            ...markets.map(
              (m) =>
                [
                  m,
                  marketLabel("nba", m) === m
                    ? marketLabel("nfl", m)
                    : marketLabel("nba", m),
                ] as [string, string]
            ),
          ]}
        />
      </NativeSelect>
      <NativeSelect
        aria-label="Casa"
        value={f.book}
        onChange={(e) => f.set({ book: e.target.value })}
      >
        <Opts
          items={[
            ["", "Todas as casas"],
            ...books.map((b) => [b, b] as [string, string]),
          ]}
        />
      </NativeSelect>
      <label className="grid gap-1 text-[.72rem] text-muted-foreground">
        De
        <Input
          type="date"
          value={f.from}
          onChange={(e) => f.set({ from: e.target.value })}
        />
      </label>
      <label className="grid gap-1 text-[.72rem] text-muted-foreground">
        Até
        <Input
          type="date"
          value={f.to}
          onChange={(e) => f.set({ to: e.target.value })}
        />
      </label>
    </div>
  )
}
