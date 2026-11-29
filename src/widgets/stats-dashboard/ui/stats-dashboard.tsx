"use client"

import {
  anySportMarketLabel,
  boostReport,
  byDimension,
  byMonth,
  byOddsBucket,
  bySport,
  clvReport,
  filterBets,
  financial,
  isCountable,
  lostByOne,
  predictionStats,
  PredictionOutcomeChip,
  SampleNote,
  selectionHits,
  sideWords,
  SPORT_LABELS,
  teamReport,
  triggerLabel,
  triggerReport,
  useRecords,
  type Filter,
  type Store,
} from "@/entities/records"
import { StatsFilters, useStatsFilter } from "@/features/stats/filter-stats"
import { brl, num2, pct, signed, signedPct, tone } from "@/shared/lib/format"
import { toneClass } from "@/shared/ui/chip"
import { Kpi, KpiGrid } from "@/shared/ui/kpi"
import {
  ItemMeta,
  ItemTitle,
  Meta,
  Note,
  Pane,
  PaneHeader,
  SectionTitle,
  SubTitle,
  TableWrap,
} from "@/shared/ui/layout"
import { RecordList, RowItem } from "@/shared/ui/record-list"

import { ProfitCurve, type CurvePoint } from "./profit-curve"

type Sum = ReturnType<typeof financial>["summary"]

function curve(store: Store, f: Filter): CurvePoint[] {
  // Mesmo critério do total financeiro: confirmadas, resolvidas, com retorno informado (derivado fica fora).
  const rows = filterBets(store, f)
    .filter(
      (b) =>
        isCountable(b) &&
        b.status !== "pending" &&
        b.payout !== null &&
        b.payout_kind !== "derived"
    )
    .sort((a, b) => a.placed_at.localeCompare(b.placed_at))
  let acc = 0
  return rows.map((b) => {
    const profit = Number(b.payout) - Number(b.stake)
    acc += profit
    return {
      id: b.id,
      date: b.placed_at,
      profit,
      acc: Math.round(acc * 100) / 100,
    }
  })
}

function GroupTable({
  title,
  rows,
  label,
}: {
  title: string
  rows: { key: string; s: Sum }[]
  label: (k: string) => string
}) {
  const body = rows.filter((r) => r.s.settled > 0 || r.s.pending > 0)
  if (!body.length) return null
  return (
    <>
      <SubTitle>{title}</SubTitle>
      <TableWrap>
        <table className="data-table">
          <thead>
            <tr>
              <th />
              <th>n</th>
              <th>G-R</th>
              <th>Apostado</th>
              <th>Lucro</th>
              <th>ROI</th>
            </tr>
          </thead>
          <tbody>
            {body.map((r) => (
              <tr key={r.key}>
                <td>{label(r.key)}</td>
                <td>{r.s.settled}</td>
                <td>
                  {r.s.wins}-{r.s.losses}
                </td>
                <td>{brl(r.s.totalStaked)}</td>
                <td className={toneClass(tone(r.s.profit))}>
                  {signed(r.s.profit)}
                </td>
                <td className={toneClass(tone(r.s.roi))}>{pct(r.s.roi)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  )
}

function DimTable({
  title,
  bets,
  dim,
  label,
}: {
  title: string
  bets: ReturnType<typeof financial>["bets"]
  dim: "market" | "player_name"
  label: (k: string) => string
}) {
  const rows = byDimension(bets, dim).slice(0, dim === "player_name" ? 20 : 30)
  if (!rows.length) return null
  return (
    <>
      <SubTitle>{title}</SubTitle>
      <Meta>
        Acerto inclui seleções de múltiplas; lucro conta só apostas simples (o
        financeiro da múltipla não é repetido por jogador).
      </Meta>
      <TableWrap>
        <table className="data-table">
          <thead>
            <tr>
              <th />
              <th>Seleções</th>
              <th>G-R</th>
              <th>Acerto</th>
              <th>Simples</th>
              <th>Lucro (simples)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{label(r.key)}</td>
                <td>{r.selections.total}</td>
                <td>
                  {r.selections.won}-{r.selections.lost}
                </td>
                <td>{pct(r.selections.hitRate)}</td>
                <td>{r.singles.settled}</td>
                <td className={toneClass(tone(r.singles.profit))}>
                  {r.singles.settled ? signed(r.singles.profit) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  )
}

function TeamTable({ store, f }: { store: Store; f: Filter }) {
  const rows = teamReport(store, f).filter((r) => r.legs.won + r.legs.lost > 0)
  if (!rows.length) return null
  return (
    <>
      <SubTitle>Por time</SubTitle>
      <Meta>
        Duas visões: (1) as pernas do próprio time (jogadores e resultado do
        time), com os reds por lesão; (2) o time no geral, isto é, as apostas
        que tocaram jogos do time (uma múltipla de vários jogos conta em cada
        time).
      </Meta>
      <TableWrap>
        <table className="data-table">
          <thead>
            <tr>
              <th />
              <th>Pernas G-R</th>
              <th>Reds por lesão</th>
              <th>Apostas</th>
              <th>G-R</th>
              <th>Lucro</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.sport}-${r.team}`}>
                <td>
                  {r.team}{" "}
                  <span className="text-[.82rem] text-muted-foreground">
                    {SPORT_LABELS[r.sport] ?? r.sport}
                  </span>
                </td>
                <td>
                  {r.legs.won}-{r.legs.lost}
                </td>
                <td>{r.legs.injury || "—"}</td>
                <td>{r.general.settled}</td>
                <td>
                  {r.general.wins}-{r.general.losses}
                </td>
                <td className={toneClass(tone(r.general.profit))}>
                  {signed(r.general.profit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
    </>
  )
}

function ClvBlock({ store, f }: { store: Store; f: Filter }) {
  const r = clvReport(store, f)
  return (
    <>
      <SubTitle>CLV (odd pega x odd de fechamento)</SubTitle>
      <KpiGrid>
        <Kpi
          label="CLV médio"
          value={signedPct(r.bets.avg)}
          hint={`${r.bets.n} de ${r.total} apostas com fechamento`}
          valueClassName={toneClass(tone(r.bets.avg))}
        />
        <Kpi
          label="CLV positivo"
          value={r.bets.n ? `${r.bets.positive} de ${r.bets.n}` : "—"}
          hint="pegou preço melhor que o fechamento"
        />
        <Kpi
          label="Lucro com CLV +"
          value={r.withPositive.settled ? signed(r.withPositive.profit) : "—"}
          hint={`n=${r.withPositive.settled}`}
          valueClassName={toneClass(tone(r.withPositive.profit))}
        />
      </KpiGrid>
      {r.bets.n ? (
        <SampleNote n={r.bets.n} />
      ) : (
        <Meta>
          Registre a odd de fechamento nas apostas (perto do início do jogo)
          para medir se você pega preço melhor que o mercado. É o melhor sinal
          de longo prazo, mesmo quando a aposta perde.
        </Meta>
      )}
    </>
  )
}

/** Estatísticas: apostas reais e previsões do sistema, sempre separadas. */
export function StatsDashboard() {
  const { data: store } = useRecords()
  const f = useStatsFilter((s) => s.filter)
  if (!store) return null

  const { summary: s, medianOdds, bets } = financial(store, f)
  const sel = selectionHits(store, f)
  const prs = predictionStats(store, f)
  const pr = prs.summary
  const u = prs.unproven.summary
  const one = lostByOne(store, f)
  const mk = anySportMarketLabel

  return (
    <Pane>
      <PaneHeader title="Estatísticas" />
      <StatsFilters />
      <SectionTitle>Apostas (fictícias, demonstração)</SectionTitle>
      <KpiGrid>
        <Kpi
          label="Lucro / prejuízo"
          value={signed(s.profit)}
          hint={`retorno ${brl(s.totalReturn)}`}
          valueClassName={toneClass(tone(s.profit))}
        />
        <Kpi
          label="ROI"
          value={pct(s.roi)}
          valueClassName={toneClass(tone(s.roi))}
        />
        <Kpi
          label="Total apostado"
          value={brl(s.totalStaked)}
          hint={`${s.settled} resolvidas · ${s.pending} em aberto`}
        />
        <Kpi
          label="Greens e reds"
          value={`${s.wins}-${s.losses}`}
          hint={`acerto ${pct(s.hitRate)}`}
        />
        <Kpi
          label="Odd média / mediana"
          value={`${num2(s.avgOdds)} / ${num2(medianOdds)}`}
        />
        <Kpi
          label="Acerto das seleções"
          value={pct(sel.tally.hitRate)}
          hint={`${sel.tally.won}-${sel.tally.lost} · ${sel.tally.pending + sel.tally.unknown} sem resultado`}
        />
      </KpiGrid>
      <SampleNote n={s.settled} />
      {s.excluded ? (
        <Note>
          {s.excluded} registro(s) incompleto(s), não confirmado(s) ou de
          referência fora dos cálculos.
          {s.derivedPayout
            ? ` ${s.derivedPayout} com retorno só derivado (fora dos totais até confirmação).`
            : ""}
        </Note>
      ) : null}
      <ProfitCurve points={curve(store, f)} />
      <GroupTable
        title="Por esporte"
        rows={bySport(bets).map((r) => ({ key: r.key, s: r.summary }))}
        label={(k) => SPORT_LABELS[k] ?? "Vários esportes"}
      />
      <GroupTable
        title="Por mês"
        rows={byMonth(bets)
          .reverse()
          .map((r) => ({ key: r.key, s: r.summary }))}
        label={(k) => k.split("-").reverse().join("/")}
      />
      <GroupTable
        title="Por faixa de odd"
        rows={byOddsBucket(bets).map((r) => ({ key: r.key, s: r.summary }))}
        label={(k) => k}
      />
      <GroupTable
        title="Odd aumentada x normal"
        rows={boostReport(store, f).map((r) => ({ key: r.key, s: r.summary }))}
        label={(k) => k}
      />
      <GroupTable
        title="Por contexto / gatilho"
        rows={triggerReport(store, f).map((r) => ({
          key: r.key,
          s: r.summary,
        }))}
        label={(k) =>
          k === "(nenhum)" ? "sem gatilho marcado" : triggerLabel(k)
        }
      />
      <ClvBlock store={store} f={f} />
      <TeamTable store={store} f={f} />
      <DimTable title="Por mercado" bets={bets} dim="market" label={mk} />
      <DimTable
        title="Por jogador"
        bets={bets}
        dim="player_name"
        label={(k) => k}
      />
      <SubTitle>Múltiplas perdidas por uma única seleção</SubTitle>
      {one.length ? (
        <RecordList>
          {one.map((r) => (
            <RowItem key={r.bet_id}>
              <ItemTitle>
                {r.loser.player_name ?? "?"} · {mk(r.loser.market)}{" "}
                {r.loser.line ?? ""}
              </ItemTitle>
              <ItemMeta>
                {r.bet_id} · real {r.loser.actual_value ?? "?"}
                {r.complete ? "" : " · pernas ocultas no registro"}
              </ItemMeta>
            </RowItem>
          ))}
        </RecordList>
      ) : (
        <Meta>Nenhuma neste filtro.</Meta>
      )}

      <SectionTitle>Previsões do sistema</SectionTitle>
      <Meta>
        Regra permanente: uma avaliação por mercado (última versão) e
        anterioridade ao jogo comprovada. Previsões não são apostas e não têm
        financeiro.
      </Meta>
      <KpiGrid>
        <Kpi
          label="Taxa oficial"
          value={pr.hits + pr.misses ? pct(pr.hitRate) : "—"}
          hint={
            pr.hits + pr.misses
              ? `${pr.hits}-${pr.misses} · n=${pr.hits + pr.misses} · ${prs.pending} pendentes`
              : "sem previsões elegíveis ainda"
          }
        />
        <Kpi
          label="Fora da taxa: sem horário comprovado"
          value={u.hits + u.misses ? pct(u.hitRate) : "—"}
          hint={
            u.hits + u.misses
              ? `${u.hits}-${u.misses} · n=${u.hits + u.misses} (Bears @ Seahawks, importado)`
              : ""
          }
        />
        <Kpi
          label="Excluídas da taxa"
          value={String(prs.counts.qualitative + prs.counts.superseded)}
          hint={`${prs.counts.qualitative} hipóteses/não recomendadas · ${prs.counts.superseded} versões substituídas`}
        />
      </KpiGrid>
      <SampleNote n={pr.hits + pr.misses} />
      <RecordList>
        {prs.rows
          .filter((r) => r.kind === "verifiable")
          .sort((a, b) => b.predicted_at.localeCompare(a.predicted_at))
          .map((r) => (
            <RowItem
              key={r.id}
              aside={<PredictionOutcomeChip prediction={r} />}
            >
              <ItemTitle>
                {r.player ?? "—"} · {r.market_label} {sideWords(r.side)}{" "}
                {r.line ?? ""}
              </ItemTitle>
              <ItemMeta>
                {r.event_label} · v{r.version}
                {r.result?.actual_value != null
                  ? ` · real ${r.result.actual_value}`
                  : ""}{" "}
                · {r.counts ? "conta na taxa oficial" : r.exclusion}
              </ItemMeta>
            </RowItem>
          ))}
      </RecordList>
    </Pane>
  )
}
