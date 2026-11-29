"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"

import { recordsKeys } from "@/entities/records"
import { capabilities } from "@/shared/api"
import { Button } from "@/shared/ui/button"
import { Meta, Row } from "@/shared/ui/layout"
import { notify } from "@/shared/ui/notice"

/** Volta a simulação aos dados de exemplo (apaga o que foi registrado neste navegador). */
export function ResetDemoButton() {
  const qc = useQueryClient()
  const [asking, setAsking] = useState(false)
  if (!capabilities.maintenance) return null

  return (
    <>
      <Meta>
        Nesta demonstração, o que você registra fica salvo só neste navegador.
        Restaurar apaga essas alterações e volta aos dados de exemplo.
      </Meta>
      <Row wrap>
        {asking ? (
          <>
            <Button
              variant="outline"
              className="border-neg text-neg"
              onClick={async () => {
                await capabilities.maintenance!.resetData()
                await qc.invalidateQueries({ queryKey: recordsKeys.all })
                setAsking(false)
                notify("Dados de demonstração restaurados.")
              }}
            >
              Sim, apagar e restaurar
            </Button>
            <Button variant="link" onClick={() => setAsking(false)}>
              Cancelar
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => setAsking(true)}>
            Restaurar dados de demonstração
          </Button>
        )}
      </Row>
    </>
  )
}
