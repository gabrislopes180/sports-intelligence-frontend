"use client"

import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { useCallback, useEffect } from "react"

import { applyCorrections } from "../lib/corrections"
import { applyWritesToStore } from "../lib/apply"
import type { Write } from "../lib/prepare"
import type { Store } from "../model/core"
import { applyWrites, fetchStore, watchCollections } from "./repository"

export const recordsKeys = {
  all: ["records"] as const,
}

const recordsQuery = {
  queryKey: recordsKeys.all,
  queryFn: fetchStore,
  staleTime: Infinity,
  retry: false,
} as const

/** Banco como gravado (originais), para integridade, contagens e backup. */
export function useRawRecords() {
  return useQuery(recordsQuery)
}

/** Visão para exibição/consulta: correções aplicadas sobre cópia (originais intactos). */
export function useRecords() {
  return useQuery({ ...recordsQuery, select: applyCorrections })
}

/** Leitura fora da renderização (ações e processos). */
export function readRecords(qc: QueryClient): Store | undefined {
  const raw = qc.getQueryData<Store>(recordsKeys.all)
  return raw ? applyCorrections(raw) : undefined
}

export function readRawRecords(qc: QueryClient): Store | undefined {
  return qc.getQueryData<Store>(recordsKeys.all)
}

/** Grava e reflete na hora no cache (o retrato do banco confirma em seguida). */
export async function commitWrites(qc: QueryClient, writes: Write[]) {
  const done = await applyWrites(writes)
  qc.setQueryData<Store>(recordsKeys.all, (s) =>
    s ? applyWritesToStore(s, writes) : s
  )
  return done
}

export function useCommitWrites() {
  const qc = useQueryClient()
  return useCallback((writes: Write[]) => commitWrites(qc, writes), [qc])
}

/** Mantém o cache em dia com o banco (alterações feitas em outra aba ou pelo motor). */
export function useRecordsLiveSync(onError?: (e: unknown) => void) {
  const qc = useQueryClient()
  useEffect(() => {
    let stop: (() => void) | undefined
    try {
      stop = watchCollections(
        (c, docs) =>
          qc.setQueryData<Store>(recordsKeys.all, (s) =>
            s ? ({ ...s, [c]: docs } as Store) : s
          ),
        (e) => onError?.(e)
      )
    } catch (e) {
      onError?.(e)
    }
    return () => stop?.()
  }, [qc, onError])
}
