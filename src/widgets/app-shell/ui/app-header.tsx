"use client"

import { useEffect, useState } from "react"

import { useRawRecords } from "@/entities/records"

const SLOW_MS = 10000

/** Nome do app e estado da conexão com o banco. */
export function AppHeader() {
  const { data, isError } = useRawRecords()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (data) return
    const t = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(t)
  }, [data])

  const status = isError
    ? "Não foi possível ler o banco. Recarregue a página."
    : data
      ? `${data.bets.filter((x) => !x.is_test).length} apostas · ${data.analyses.filter((x) => !x.is_test).length} análises · ao vivo`
      : slow
        ? "O banco está demorando para responder. Recarregue a página."
        : "Conectando ao banco…"

  return (
    <header className="flex flex-wrap items-baseline justify-between gap-3">
      <h1 className="m-0 font-display text-[1.7rem] font-bold tracking-[.03em] uppercase">
        Sports <span className="text-primary">Intelligence</span>
      </h1>
      <p className="m-0 text-[.8rem] text-muted-foreground">{status}</p>
    </header>
  )
}
