"use client"

import { useRawRecords } from "@/entities/records"

/** Mostra a área só depois que o banco carregou (as telas dependem de todos os registros). */
export function RecordsGate({ children }: { children: React.ReactNode }) {
  const { data } = useRawRecords()
  if (!data)
    return (
      <p className="px-1 py-7 text-muted-foreground">
        Carregando suas apostas, análises e pesquisas do banco privado.
      </p>
    )
  return children
}
