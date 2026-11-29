"use client"

import { useEffect, useState } from "react"

import { canReadImages, EMPTY_SLIP, readSlip } from "@/entities/bet-slip"
import { capabilities } from "@/shared/api"
import { Button } from "@/shared/ui/button"
import { FileButton } from "@/shared/ui/file-button"
import { Row } from "@/shared/ui/layout"
import { notify } from "@/shared/ui/notice"

import { fromSlip, newDraft } from "../model/draft"
import { useBetDraft } from "../model/store"

/** "Nova aposta" (manual) e "Ler print" (Claude lê o boletim; você confere). */
export function NewBetActions() {
  const { startDraft } = useBetDraft()
  const [canRead, setCanRead] = useState(false)

  useEffect(() => {
    canReadImages().then((ok) => setCanRead(ok && !!capabilities.assets))
  }, [])

  const readPrint = async (files: File[]) => {
    if (!files.length) return
    notify("Lendo o print…")
    try {
      const up = capabilities.assets
        ? await Promise.all(files.map((x) => capabilities.assets!.upload(x)))
        : []
      const slip = await readSlip(files)
      if (slip.kind === "market")
        notify(
          "Este print parece de mercados, não de aposta feita. Para avaliar linhas, use Pesquisa.",
          "err"
        )
      startDraft(
        fromSlip(
          slip,
          up.map((u) => u.id),
          up.map((u) => u.url)
        )
      )
    } catch (err) {
      notify(
        `Não foi possível ler o print: ${(err as { message?: string }).message ?? err}. Preencha manualmente.`,
        "err"
      )
      startDraft({ ...fromSlip(EMPTY_SLIP, [], []), uncertain: [] })
    }
  }

  return (
    <Row>
      <Button onClick={() => startDraft(newDraft())}>Nova aposta</Button>
      <FileButton label="Ler print" hidden={!canRead} onFiles={readPrint} />
    </Row>
  )
}
