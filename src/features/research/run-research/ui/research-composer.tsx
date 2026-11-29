"use client"

import { useRecords } from "@/entities/records"
import { engineAvailable } from "@/entities/research-session"
import { Button } from "@/shared/ui/button"
import { FileButton } from "@/shared/ui/file-button"
import { Meta, Row, Sheet } from "@/shared/ui/layout"
import { Textarea } from "@/shared/ui/textarea"

import { similarRecent } from "../lib/similar"
import { useResearchUi } from "../model/store"

/** Pedido de pesquisa: texto e prints opcionais. Abre a confirmação antes de gastar o plano. */
export function ResearchComposer() {
  const { data: store } = useRecords()
  const { busy, pendingFiles, draft } = useResearchUi()
  const ready = engineAvailable() && !busy

  return (
    <Sheet
      render="form"
      onSubmit={(e) => {
        e.preventDefault()
        const text = draft.trim()
        if (busy || !text || !store) return
        useResearchUi.setState({
          confirm: { text, similar: similarRecent(store, text) },
        })
        requestAnimationFrame(() =>
          document
            .getElementById("r-confirm")
            ?.scrollIntoView({ block: "nearest" })
        )
      }}
    >
      <label htmlFor="r-text" className="sr-only">
        Pedido de pesquisa
      </label>
      <Textarea
        id="r-text"
        rows={4}
        required
        placeholder="Analise Lakers x Celtics, principalmente rebotes e assistências."
        value={draft}
        onChange={(e) => useResearchUi.setState({ draft: e.target.value })}
      />
      <Row wrap>
        <FileButton
          label="Anexar prints"
          onFiles={(files) => useResearchUi.setState({ pendingFiles: files })}
        />
        <span className="text-[.82rem] text-muted-foreground">
          {pendingFiles.length
            ? `${pendingFiles.length} imagem(ns) anexada(s)`
            : "Prints de linhas e odds são opcionais"}
        </span>
        <Button type="submit" className="flex-1" disabled={!ready}>
          {busy ? "Iniciando…" : "Pesquisar"}
        </Button>
      </Row>
      <Meta>
        A pesquisa roda numa sessão do Claude Code com o protocolo do projeto e
        dados primários (box scores). Leva alguns minutos; você pode fechar o
        app e voltar depois.
      </Meta>
    </Sheet>
  )
}
