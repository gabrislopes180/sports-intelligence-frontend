"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"

import { installMockBackend } from "@/processes/mock-backend/install"
import { RecordsSync } from "@/processes/records-sync/records-sync"
import { NoticeViewport } from "@/shared/ui/notice"

import { ThemeProvider } from "./theme-provider"

// Sem backend real ainda: as capacidades vêm da simulação local (só no navegador).
installMockBackend()

let browserQueryClient: QueryClient | undefined

function getQueryClient() {
  // Requisições do servidor isoladas; no navegador, um único cliente.
  if (typeof window === "undefined") return new QueryClient()
  browserQueryClient ??= new QueryClient({
    defaultOptions: { queries: { refetchOnWindowFocus: false } },
  })
  return browserQueryClient
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={getQueryClient()}>
        <RecordsSync />
        {children}
        <NoticeViewport />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
