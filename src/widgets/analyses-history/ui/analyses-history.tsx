"use client"

import { create } from "zustand"

import {
  predictionStats,
  PredictionOutcomeChip,
  sideWords,
  SPORT_LABELS,
  useRecords,
  type Analysis,
  type PredictionRow,
  type Research,
  type Store,
} from "@/entities/records"
import { AskHistoryForm } from "@/features/analyses/ask-history"
import {
  HistorySearch,
  matchesSearch,
  useHistorySearch,
} from "@/features/analyses/search-history"
import { day } from "@/shared/lib/format"
import { Chip } from "@/shared/ui/chip"
import {
  ItemMeta,
  ItemTitle,
  Meta,
  MiniList,
  Pane,
  PaneHeader,
  SubTitle,
} from "@/shared/ui/layout"
import { Markdown } from "@/shared/ui/markdown"
import {
  RecordBody,
  RecordEmpty,
  RecordItem,
  RecordList,
  RecordToggle,
  RowItem,
} from "@/shared/ui/record-list"

/** Item aberto (mantido ao trocar de aba). */
const useOpenItem = create<{ id: string | null }>(() => ({ id: null }))
const toggle = (id: string) =>
  useOpenItem.setState((s) => ({ id: s.id === id ? null : id }))

function Details({
  summary,
  children,
}: {
  summary: string
  children: React.ReactNode
}) {
  return (
    <details>
      <summary className="cursor-pointer text-primary">{summary}</summary>
      {children}
    </details>
  )
}

function AnalysisItem({
  a,
  preds,
  store,
  open,
}: {
  a: Analysis
  preds: PredictionRow[]
  store: Store
  open: boolean
}) {
  const evals = store.line_evals.filter((e) => e.analysis_id === a.id)
  return (
    <RecordItem open={open}>
      <RecordToggle
        aria-expanded={open}
        onClick={() => toggle(a.id)}
        aside={
          a.origin === "import" ? (
            <Chip>importada</Chip>
          ) : (
            <Chip>registrada</Chip>
          )
        }
      >
        <ItemTitle>{a.event.label}</ItemTitle>
        <ItemMeta>
          {SPORT_LABELS[a.sport] ?? a.sport} · versão {a.version} ·{" "}
          {day(a.researched_at, true)} ·{" "}
          {preds.filter((p) => p.kind === "verifiable").length} verificáveis ·{" "}
          {preds.filter((p) => p.kind !== "verifiable").length} hipóteses
        </ItemMeta>
      </RecordToggle>
      {open ? (
        <RecordBody>
          <ItemTitle>Conclusões</ItemTitle>
          <p className="m-0">{a.conclusions}</p>
          <Details summary="Relatório completo">
            <Markdown source={a.report} />
          </Details>
          {preds.length ? (
            <>
              <ItemTitle>Previsões</ItemTitle>
              <RecordList>
                {preds.map((p) => {
                  const res = p.result
                  return (
                    <RowItem
                      key={p.id}
                      aside={
                        <PredictionOutcomeChip prediction={p} hypothesis />
                      }
                    >
                      <ItemTitle>
                        {p.player ?? "—"} · {p.market_label}{" "}
                        {p.side === "under" || p.side === "over"
                          ? sideWords(p.side)
                          : ""}{" "}
                        {p.line ?? ""}
                      </ItemTitle>
                      <ItemMeta>{p.rationale}</ItemMeta>
                      {res?.actual_value != null || res?.actual_text ? (
                        <ItemMeta>
                          Real: {String(res.actual_value ?? res.actual_text)}
                          {res.source_url ? (
                            <>
                              {" · "}
                              <a
                                href={res.source_url}
                                target="_blank"
                                rel="noopener"
                              >
                                fonte
                              </a>
                            </>
                          ) : null}
                        </ItemMeta>
                      ) : null}
                      {p.kind === "verifiable" && !p.counts ? (
                        <ItemMeta>Fora da taxa oficial: {p.exclusion}</ItemMeta>
                      ) : null}
                    </RowItem>
                  )
                })}
              </RecordList>
            </>
          ) : null}
          {evals.length ? (
            <>
              <ItemTitle>Linhas avaliadas</ItemTitle>
              <RecordList>
                {evals.map((e) => (
                  <RowItem key={e.id}>
                    <ItemTitle>
                      {e.player ?? ""} · {e.market_label} {e.side}{" "}
                      {e.line ?? ""} @ {String(e.odds).replace(".", ",")}
                    </ItemTitle>
                    <ItemMeta>
                      Prob. implícita{" "}
                      {(e.implied_probability * 100)
                        .toFixed(1)
                        .replace(".", ",")}
                      % ·{" "}
                      {e.expected_value === null
                        ? "VE não calculado (sem probabilidade fundamentada)"
                        : `VE ${e.expected_value}`}
                    </ItemMeta>
                    <ItemMeta>{e.historical ?? ""}</ItemMeta>
                  </RowItem>
                ))}
              </RecordList>
            </>
          ) : null}
          {a.limitations?.length ? (
            <>
              <ItemTitle>Limitações</ItemTitle>
              <MiniList>
                {a.limitations.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </MiniList>
            </>
          ) : null}
          {a.sources.length ? (
            <Details summary={`${a.sources.length} fontes`}>
              <MiniList>
                {a.sources.map((s, i) => (
                  <li key={i}>
                    <a href={s.url} target="_blank" rel="noopener">
                      {s.title ?? s.url}
                    </a>{" "}
                    <span className="text-[.82rem] text-muted-foreground">
                      {day(s.accessed_at)}
                    </span>
                  </li>
                ))}
              </MiniList>
            </Details>
          ) : null}
          <Meta className="font-mono text-[.8rem]">{a.id}</Meta>
        </RecordBody>
      ) : null}
    </RecordItem>
  )
}

function ResearchItem({ r, open }: { r: Research; open: boolean }) {
  return (
    <RecordItem open={open}>
      <RecordToggle
        aria-expanded={open}
        onClick={() => toggle(r.id)}
        aside={<Chip>pesquisa</Chip>}
      >
        <ItemTitle>{r.request.slice(0, 110)}</ItemTitle>
        <ItemMeta>
          {day(r.created_at, true)} · pesquisa (Etapa 1, sem previsões
          registradas)
        </ItemMeta>
      </RecordToggle>
      {open ? (
        <RecordBody>
          <Markdown source={r.report ?? ""} />
          <Meta className="font-mono text-[.8rem]">{r.id}</Meta>
        </RecordBody>
      ) : null}
    </RecordItem>
  )
}

/** Histórico de análises e pesquisas, com busca e perguntas respondidas só a partir dos registros. */
export function AnalysesHistory() {
  const { data: store } = useRecords()
  const q = useHistorySearch((s) => s.q)
  const open = useOpenItem((s) => s.id)
  if (!store) return null

  const rows = predictionStats(store, {}).rows
  const byAn = new Map<string, PredictionRow[]>()
  for (const r of rows)
    if (r.analysis_id)
      (
        byAn.get(r.analysis_id) ??
        byAn.set(r.analysis_id, []).get(r.analysis_id)!
      ).push(r)

  const analyses = store.analyses
    .filter((a) => !a.is_test)
    .filter(
      (a) =>
        !q ||
        matchesSearch(q, [
          a.event.label,
          a.report,
          a.conclusions,
          a.request,
          ...(byAn.get(a.id) ?? []).map(
            (p) => `${p.player} ${p.market_label} ${p.statement}`
          ),
        ])
    )
    .sort((a, b) => b.researched_at.localeCompare(a.researched_at))
  const research = store.research
    .filter((r) => !r.is_test && r.status === "done")
    .filter((r) => !q || matchesSearch(q, [r.request, r.report]))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <Pane>
      <PaneHeader title="Histórico de análises" />
      <HistorySearch />
      <AskHistoryForm />
      <SubTitle>Análises registradas ({analyses.length})</SubTitle>
      <RecordList>
        {analyses.length ? (
          analyses.map((a) => (
            <AnalysisItem
              key={a.id}
              a={a}
              preds={byAn.get(a.id) ?? []}
              store={store}
              open={open === a.id}
            />
          ))
        ) : (
          <RecordEmpty>Nenhuma análise neste filtro.</RecordEmpty>
        )}
      </RecordList>
      <SubTitle>Pesquisas concluídas no app ({research.length})</SubTitle>
      <RecordList>
        {research.length ? (
          research.map((r) => (
            <ResearchItem key={r.id} r={r} open={open === r.id} />
          ))
        ) : (
          <RecordEmpty>
            Nenhuma ainda. As pesquisas feitas na aba Pesquisa aparecem aqui
            quando terminam.
          </RecordEmpty>
        )}
      </RecordList>
    </Pane>
  )
}
