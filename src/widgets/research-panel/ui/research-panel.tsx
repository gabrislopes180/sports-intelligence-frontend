"use client"

import { useQueryClient } from "@tanstack/react-query"

import { useRecords, type Research } from "@/entities/records"
import {
  BUCKET,
  engineAvailable,
  useLiveSessions,
} from "@/entities/research-session"
import {
  refreshResearch,
  ResearchComposer,
  ResearchConfirm,
  useResearchUi,
} from "@/features/research/run-research"
import { ENGINE } from "@/shared/config/app"
import { day } from "@/shared/lib/format"
import { Chip } from "@/shared/ui/chip"
import {
  ItemMeta,
  ItemTitle,
  Note,
  Pane,
  PaneHeader,
  SubTitle,
} from "@/shared/ui/layout"
import {
  RecordEmpty,
  RecordItem,
  RecordList,
  RecordToggle,
} from "@/shared/ui/record-list"

import { ResearchThread } from "./research-thread"

function StatusChip({ research: r }: { research: Research }) {
  const live = useLiveSessions((s) => s.byResearch[r.id]?.info)
  if (r.status === "done")
    return (
      <Chip tone="pos">
        {r.reused_from ? "concluída · reaproveitada" : "concluída"}
      </Chip>
    )
  if (r.status === "failed") return <Chip tone="neg">falhou</Chip>
  if (live) {
    const [t, c] = BUCKET[live.bucket] ?? ["em andamento", "warn"]
    return <Chip tone={c}>{t}</Chip>
  }
  return (
    <Chip tone="warn">
      {r.status === "starting" ? "iniciando" : "em andamento"}
    </Chip>
  )
}

/** Assistente de pesquisa: pedido, confirmação, conversa aberta e histórico de pesquisas. */
export function ResearchPanel() {
  const qc = useQueryClient()
  const { data: store } = useRecords()
  const openId = useResearchUi((s) => s.openId)
  if (!store) return null

  const list = store.research
    .filter((r) => !r.is_test)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
  const current = openId ? store.research.find((r) => r.id === openId) : null

  return (
    <Pane>
      <PaneHeader title="Assistente de pesquisa" />
      {engineAvailable() ? null : (
        <Note>
          O motor de pesquisa usa o conector oficial “{ENGINE.server}”. Ele não
          está disponível nesta visualização — abra o app pelo claude.ai com sua
          conta.
        </Note>
      )}
      <ResearchComposer />
      <ResearchConfirm />
      {current ? <ResearchThread key={current.id} research={current} /> : null}
      <SubTitle>Pesquisas</SubTitle>
      <RecordList>
        {list.length ? (
          list.map((r) => (
            <RecordItem key={r.id} open={r.id === openId}>
              <RecordToggle
                aside={<StatusChip research={r} />}
                onClick={() => {
                  const next = openId === r.id ? null : r.id
                  useResearchUi.setState({ openId: next })
                  if (next) refreshResearch(qc, next)
                }}
              >
                <ItemTitle>{r.request.slice(0, 120)}</ItemTitle>
                <ItemMeta>
                  {day(r.created_at, true)}
                  {r.asset_ids.length
                    ? ` · ${r.asset_ids.length} print(s)`
                    : ""}
                  {r.reused_from ? " · continuação" : ""}
                </ItemMeta>
              </RecordToggle>
            </RecordItem>
          ))
        ) : (
          <RecordEmpty>
            Nenhuma pesquisa ainda. Escreva o confronto acima e toque em
            Pesquisar.
          </RecordEmpty>
        )}
      </RecordList>
    </Pane>
  )
}
