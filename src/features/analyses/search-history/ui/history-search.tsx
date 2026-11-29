"use client"

import { useEffect, useState } from "react"

import { Input } from "@/shared/ui/input"

import { useHistorySearch } from "../model/search"

export function HistorySearch() {
  const [q, setQ] = useState(useHistorySearch.getState().q)
  useEffect(() => {
    const t = setTimeout(() => useHistorySearch.getState().setQ(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])
  return (
    <Input
      type="search"
      placeholder="Buscar: JSN, rebotes, Bears…"
      aria-label="Buscar no histórico"
      value={q}
      onChange={(e) => setQ(e.target.value)}
    />
  )
}
