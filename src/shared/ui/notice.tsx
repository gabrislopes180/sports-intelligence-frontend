"use client"

/**
 * Aviso único e passageiro acima da navegação inferior (um por vez, como no
 * protótipo): 4 s para confirmações, 8 s para erros.
 */
import { create } from "zustand"

import { cn } from "@/shared/lib/utils"

type Kind = "ok" | "err"

const useNoticeStore = create<{ message: string | null; kind: Kind }>(() => ({
  message: null,
  kind: "ok",
}))

let timer: ReturnType<typeof setTimeout> | undefined

export function notify(message: string, kind: Kind = "ok") {
  useNoticeStore.setState({ message, kind })
  clearTimeout(timer)
  timer = setTimeout(
    () => useNoticeStore.setState({ message: null }),
    kind === "err" ? 8000 : 4000
  )
}

export function NoticeViewport() {
  const { message, kind } = useNoticeStore()
  return (
    <div
      role="status"
      hidden={!message}
      className={cn(
        "fixed bottom-[calc(78px+env(safe-area-inset-bottom,0px))] left-1/2 z-30 max-w-[min(92vw,560px)] -translate-x-1/2 rounded-xl border bg-raised px-3.5 py-2.5 text-ink shadow-[0_6px_24px_rgb(0_0_0/.35)]",
        kind === "err" && "border-neg"
      )}
    >
      {message}
    </div>
  )
}
