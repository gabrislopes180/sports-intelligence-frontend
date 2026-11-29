"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"

import { useRawRecords, useRecordsLiveSync } from "@/entities/records"
import { reconcileResearch } from "@/features/research/run-research"

/**
 * Mantém o app em dia com o banco: acompanha as coleções ao vivo e, na primeira
 * carga, confere as pesquisas que terminaram enquanto o app estava fechado.
 */
export function RecordsSync() {
  const qc = useQueryClient()
  const { data } = useRawRecords()
  const reconciled = useRef(false)
  useRecordsLiveSync()

  useEffect(() => {
    if (!data || reconciled.current) return
    reconciled.current = true
    reconcileResearch(qc)
  }, [data, qc])

  return null
}
