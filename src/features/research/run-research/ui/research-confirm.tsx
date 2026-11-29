"use client"

import { useQueryClient } from "@tanstack/react-query"

import { useRecords } from "@/entities/records"
import { rateLimitLine } from "@/entities/research-session"
import { day } from "@/shared/lib/format"
import { Button } from "@/shared/ui/button"
import { Meta, Row, Sheet } from "@/shared/ui/layout"

import { lastMeasuredUsage } from "../lib/similar"
import {
  continueResearch,
  refreshResearch,
  startResearch,
} from "../model/actions"
import { useResearchUi } from "../model/store"

/** Confirmação do pedido: oferece continuar uma pesquisa parecida ou iniciar uma nova. */
export function ResearchConfirm() {
  const qc = useQueryClient()
  const { data: store } = useRecords()
  const confirm = useResearchUi((s) => s.confirm)
  if (!confirm || !store) return null
  const { text, similar } = confirm
  const close = () => useResearchUi.setState({ confirm: null })
  const startNew = () => {
    close()
    startResearch(qc, text)
  }
  const cancel = (
    <Button variant="link" onClick={close}>
      Cancelar
    </Button>
  )

  if (similar)
    return (
      <Sheet id="r-confirm">
        <h3 className="m-0 text-[.95rem] font-semibold">
          Já existe uma pesquisa parecida
        </h3>
        <Meta>
          {day(similar.created_at, true)} · {similar.request.slice(0, 140)}
        </Meta>
        <Meta>
          Continuar na mesma sessão reaproveita os dados já coletados e gasta
          menos do limite do plano.
        </Meta>
        <Row wrap>
          <Button
            onClick={() => {
              const files = useResearchUi.getState().pendingFiles
              useResearchUi.setState({ confirm: null, pendingFiles: [] })
              continueResearch(qc, similar, text, files)
            }}
          >
            Continuar nela
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              useResearchUi.setState({ confirm: null, openId: similar.id })
              refreshResearch(qc, similar.id)
            }}
          >
            Só abrir
          </Button>
          <Button variant="outline" onClick={startNew}>
            Pesquisa nova
          </Button>
          {cancel}
        </Row>
      </Sheet>
    )

  const limit = rateLimitLine(lastMeasuredUsage(store))
  return (
    <Sheet id="r-confirm">
      <h3 className="m-0 text-[.95rem] font-semibold">Iniciar pesquisa</h3>
      <Meta>
        Abre uma sessão nova do Claude Code e usa o limite do seu plano. Pedidos
        com vários jogos ou muitos mercados consomem mais; prefira um confronto
        por pesquisa.
      </Meta>
      {limit ? <Meta>{limit}</Meta> : null}
      <Row wrap>
        <Button onClick={startNew}>Iniciar pesquisa</Button>
        {cancel}
      </Row>
    </Sheet>
  )
}
