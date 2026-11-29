"use client"

import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"

import { useRecords, type Research } from "@/entities/records"
import {
  sessionLink,
  usageLine,
  useLiveSessions,
  watchSession,
} from "@/entities/research-session"
import {
  FollowUpForm,
  refreshResearch,
  useResearchUi,
} from "@/features/research/run-research"
import { ROUTES } from "@/shared/config/app"
import { cn } from "@/shared/lib/utils"
import { useAssetUrls } from "@/shared/lib/hooks/use-asset-urls"
import { Button, buttonVariants } from "@/shared/ui/button"
import { Meta, Note, Row, Sheet, Thumbs } from "@/shared/ui/layout"
import { Markdown } from "@/shared/ui/markdown"

/** Conversa da pesquisa aberta: pedido, mensagens da sessão, consumo e continuação. */
export function ResearchThread({ research: r }: { research: Research }) {
  const qc = useQueryClient()
  const { data: store } = useRecords()
  const live = useLiveSessions((s) => s.byResearch[r.id])
  const images = useAssetUrls(r.asset_ids)

  // Acompanhamento ao vivo (watch oficial, ~30 s) enquanto a pesquisa não termina.
  useEffect(() => {
    if (!r.session_id || r.status === "done") return
    try {
      return watchSession(r.session_id, (ev) => {
        if (ev.type !== "data") return
        const l = useLiveSessions.getState().byResearch[r.id]
        if (!l?.at || Date.now() - l.at > 25000) refreshResearch(qc, r.id)
      })
    } catch {
      return
    }
  }, [qc, r.id, r.session_id, r.status])

  const texts =
    r.status === "done" && r.report ? [r.report] : (live?.texts ?? [])
  const usage = live?.info?.usage ?? r.usage
  const reused = !!r.reused_from && !!store

  return (
    <Sheet render="article" id="thread">
      <Row space>
        <h3 className="m-0 text-[.95rem] font-semibold">Pesquisa</h3>
        <Button
          variant="link"
          onClick={() => useResearchUi.setState({ openId: null })}
        >
          Fechar
        </Button>
      </Row>
      <div className="rounded-xl border bg-raised px-3 py-2.5 whitespace-pre-wrap">
        {r.request}
      </div>
      <Thumbs images={images} alt="Print anexado" />
      {texts.length ? (
        texts.map((t, i) => (
          <div
            key={i}
            className={cn(
              "min-w-0 rounded-xl border px-3 py-2.5",
              i === texts.length - 1 && "border-primary"
            )}
          >
            <Markdown source={t} />
          </div>
        ))
      ) : (
        <div className="rounded-xl border px-3 py-2.5 text-[.82rem] text-muted-foreground">
          {r.status === "failed"
            ? (r.error ?? "A pesquisa falhou.")
            : "A sessão está pesquisando. As mensagens aparecem aqui."}
        </div>
      )}
      {live?.info?.bucket === "blocked" ? (
        <Note>
          A sessão está esperando uma aprovação ou resposta sua. Abra a sessão
          no Claude para continuar.
        </Note>
      ) : null}
      {live?.err ? <Note>{live.err}</Note> : null}
      {usage ? (
        <Meta>
          Consumo da sessão, informado pelo serviço: {usageLine(usage)}
          {reused
            ? " (acumulado da sessão, que também atendeu a pesquisa anterior)"
            : ""}
          .
        </Meta>
      ) : null}
      {r.session_id ? (
        <>
          <Row wrap>
            <a
              className={cn(buttonVariants({ variant: "outline" }))}
              href={sessionLink(r.session_id) || ROUTES.research}
              target="_blank"
              rel="noopener"
            >
              Abrir a sessão no Claude
            </a>
            <Button variant="outline" onClick={() => refreshResearch(qc, r.id)}>
              Atualizar
            </Button>
          </Row>
          <FollowUpForm research={r} />
        </>
      ) : null}
      <Meta className="font-mono text-[.8rem]">
        {r.id}
        {r.session_id ? ` · ${r.session_id}` : ""}
      </Meta>
    </Sheet>
  )
}
