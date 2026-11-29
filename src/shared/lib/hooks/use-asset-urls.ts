"use client"

import { useEffect, useState } from "react"

import { capabilities } from "@/shared/api"

/** Endereços exibíveis dos arquivos enviados (os que não existem mais são omitidos). */
export function useAssetUrls(ids: string[]) {
  const key = ids.join("|")
  const [loaded, setLoaded] = useState<{ key: string; urls: string[] }>({
    key: "",
    urls: [],
  })
  useEffect(() => {
    let alive = true
    const assets = capabilities.assets
    if (!assets || !key) return
    Promise.all(key.split("|").map((id) => assets.url(id))).then((r) => {
      if (alive) setLoaded({ key, urls: r.filter((u): u is string => !!u) })
    })
    return () => {
      alive = false
    }
  }, [key])
  return loaded.key === key ? loaded.urls : []
}
