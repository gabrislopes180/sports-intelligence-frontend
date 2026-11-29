"use client"

import { SPORT_LABELS } from "@/entities/records"
import { Input } from "@/shared/ui/input"
import { NativeSelect, NativeSelectOption } from "@/shared/ui/native-select"

import { useStatsFilter } from "../model/filters"

export function StatsFilters() {
  const { filter: f, set } = useStatsFilter()
  return (
    <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
      <NativeSelect
        aria-label="Esporte"
        value={f.sport ?? ""}
        onChange={(e) => set({ sport: e.target.value || undefined })}
      >
        <NativeSelectOption value="">Todos os esportes</NativeSelectOption>
        {["nba", "nfl", "soccer"].map((x) => (
          <NativeSelectOption key={x} value={x}>
            {SPORT_LABELS[x]}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <label className="grid min-w-0 gap-1 text-[.72rem] text-muted-foreground">
        De
        <Input
          type="date"
          value={f.from ?? ""}
          onChange={(e) => set({ from: e.target.value || undefined })}
        />
      </label>
      <label className="grid min-w-0 gap-1 text-[.72rem] text-muted-foreground">
        Até
        <Input
          type="date"
          value={f.to ?? ""}
          onChange={(e) => set({ to: e.target.value || undefined })}
        />
      </label>
    </div>
  )
}
