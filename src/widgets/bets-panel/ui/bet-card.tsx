"use client"

import {
  betClv,
  BetStatusChip,
  marketLabel,
  SelectionOutcomeChip,
  sideWords,
  SPORT_LABELS,
  triggerLabel,
  TRIGGERS,
  type BetRow,
  type Store,
} from "@/entities/records"
import { ClosingOddsForm } from "@/features/bets/record-closing-odds"
import { SettleBetForm } from "@/features/bets/settle-bet"
import { brl, day, num2, signed, signedPct, tone } from "@/shared/lib/format"
import { useAssetUrls } from "@/shared/lib/hooks/use-asset-urls"
import { Chip, toneClass } from "@/shared/ui/chip"
import {
  Facts,
  ItemMeta,
  ItemTitle,
  Meta,
  Mono,
  Thumbs,
} from "@/shared/ui/layout"
import {
  RecordBody,
  RecordItem,
  RecordToggle,
  RowItem,
} from "@/shared/ui/record-list"

/** Lucro só de aposta confirmada, resolvida e com retorno informado (derivado fica fora). */
function profitOf(store: Store, id: string) {
  const b = store.bets.find((x) => x.id === id)!
  return b.record_status === "confirmed" &&
    b.status !== "pending" &&
    b.payout !== null &&
    b.payout_kind !== "derived" &&
    b.stake !== null
    ? b.payout - b.stake
    : null
}

const sign = (side: string | null | undefined) =>
  side === "under" ? "−" : side === "over" ? "+" : ""

export function BetCard({
  row: r,
  store,
  open,
  onToggle,
}: {
  row: BetRow
  store: Store
  open: boolean
  onToggle: () => void
}) {
  const b = store.bets.find((x) => x.id === r.id)!
  const p = profitOf(store, b.id)
  const flag =
    b.record_status !== "confirmed" ? (
      <Chip>fora dos cálculos: {b.record_status}</Chip>
    ) : b.payout_kind === "derived" ? (
      <Chip tone="warn">retorno só derivado: fora dos totais</Chip>
    ) : null
  const legs = r.selections
    .map(
      (s) =>
        `${s.player_name ?? s.team_name ?? "—"} ${store.selections.find((x) => x.id === s.id)?.market_label || marketLabel(s.sport || "nba", s.market)} ${sign(s.side)}${s.line ?? ""}`
    )
    .join(" · ")

  return (
    <RecordItem open={open}>
      <RecordToggle
        aria-expanded={open}
        onClick={onToggle}
        aside={
          <>
            <BetStatusChip status={b.status} />
            <Mono>
              {brl(b.stake)} @ {num2(b.total_odds)}
            </Mono>
            {p !== null ? (
              <Mono className={toneClass(tone(p))}>{signed(p)}</Mono>
            ) : null}
          </>
        }
      >
        <ItemTitle>
          {b.bet_type === "multiple"
            ? `Múltipla · ${r.selections.length} seleções`
            : "Simples"}{" "}
          {b.bookmaker ? `· ${b.bookmaker}` : ""}
        </ItemTitle>
        <ItemMeta>
          {day(b.placed_at, b.placed_at_precision === "exact")} · {legs}
        </ItemMeta>
        {flag}
      </RecordToggle>
      {open ? <BetDetails store={store} betId={b.id} profit={p} /> : null}
    </RecordItem>
  )
}

function BetDetails({
  store,
  betId,
  profit: p,
}: {
  store: Store
  betId: string
  profit: number | null
}) {
  const b = store.bets.find((x) => x.id === betId)!
  const attachments = useAssetUrls(b.attachments ?? [])
  const res = new Map(store.results.map((x) => [x.target_id, x]))
  const sels = store.selections
    .filter((s) => s.bet_id === b.id)
    .sort((a, c) => a.idx - c.idx)
  const le = b.line_eval_id
    ? store.line_evals.find((x) => x.id === b.line_eval_id)
    : null
  const facts: [string, React.ReactNode, string?][] = [
    ["Registro", b.id, "font-mono text-[.8rem]"],
    ["Esporte", SPORT_LABELS[b.sport ?? ""] ?? "vários"],
    ["Apostado", brl(b.stake), "font-mono text-[.8rem]"],
    [
      "Odd",
      `${num2(b.total_odds)}${b.odds_kind !== "confirmed" ? ` (${b.odds_kind})` : ""}`,
      "font-mono text-[.8rem]",
    ],
    [
      "Retorno",
      `${b.payout === null ? "—" : brl(b.payout)}${b.payout_kind && b.payout_kind !== "confirmed" ? ` (${b.payout_kind})` : ""}`,
      "font-mono text-[.8rem]",
    ],
    ["Lucro", signed(p), `font-mono text-[.8rem] ${toneClass(tone(p))}`],
  ]
  if (b.boost_pct)
    facts.push([
      "Odd aumentada",
      `+${num2(b.boost_pct)}% (original ${num2(b.base_odds)})`,
      "font-mono text-[.8rem]",
    ])
  if (b.ticket_stake)
    facts.push([
      "Bilhete inteiro",
      `${brl(b.ticket_stake)}${b.ticket_payout != null ? ` → ${brl(b.ticket_payout)}` : ""}`,
      "font-mono text-[.8rem]",
    ])
  if (b.closing_odds)
    facts.push([
      "Fechamento / CLV",
      `${num2(b.closing_odds)} · ${signedPct(betClv(b))}`,
      "font-mono text-[.8rem]",
    ])
  facts.push(
    [
      "Origem",
      b.source === "import"
        ? "importado do projeto original"
        : b.source === "print"
          ? "print"
          : "texto",
    ],
    [
      "Seleções",
      b.selections_complete
        ? String(sels.length)
        : `${sels.length} visíveis (pernas ocultas)`,
    ]
  )

  return (
    <RecordBody>
      <Facts items={facts} />
      {(b.triggers ?? []).length ? (
        <Meta>
          Contexto:{" "}
          {(b.triggers ?? []).map((t) => (
            <Chip
              key={t}
              className="mr-1"
              tone={TRIGGERS.find((x) => x.key === t)?.impulse ? "warn" : ""}
            >
              {triggerLabel(t)}
            </Chip>
          ))}
        </Meta>
      ) : null}
      {b.notes ? <Meta>{b.notes}</Meta> : null}
      {le ? (
        <div className="border-l-[3px] border-primary pl-2.5">
          <ItemTitle>Avaliação da linha</ItemTitle>
          <Meta>{le.historical ?? ""}</Meta>
        </div>
      ) : null}
      <ul className="m-0 grid list-none overflow-hidden rounded-xl border bg-surface p-0">
        {sels.length ? (
          sels.map((s) => {
            const rr = res.get(s.id)
            const pred = s.prediction_id
              ? store.predictions.find((x) => x.id === s.prediction_id)
              : null
            return (
              <RowItem key={s.id} aside={<SelectionOutcomeChip result={rr} />}>
                <ItemTitle>
                  {s.player ?? s.team ?? "—"} ·{" "}
                  {s.market_label || marketLabel(s.sport ?? "nba", s.market)}{" "}
                  {sideWords(s.side)} {s.line ?? ""}
                </ItemTitle>
                <ItemMeta>
                  {s.event_label ?? b.event_label ?? ""}
                  {s.odds ? ` · odd ${num2(s.odds)}` : ""}
                  {rr?.actual_value != null
                    ? ` · real ${rr.actual_value}`
                    : rr?.actual_text
                      ? ` · ${rr.actual_text}`
                      : ""}
                  {rr?.margin != null
                    ? ` · margem ${rr.margin > 0 ? "+" : ""}${String(rr.margin).replace(".", ",")}`
                    : ""}
                </ItemMeta>
                {rr?.source_url ? (
                  <ItemMeta>
                    <a href={rr.source_url} target="_blank" rel="noopener">
                      fonte do resultado
                    </a>
                    {rr.source_note ? ` · ${rr.source_note}` : ""}
                  </ItemMeta>
                ) : rr?.source_note ? (
                  <ItemMeta>{rr.source_note}</ItemMeta>
                ) : null}
                {pred ? (
                  <ItemMeta>
                    Previsão ligada: {pred.id} — {pred.statement}
                  </ItemMeta>
                ) : null}
              </RowItem>
            )
          })
        ) : (
          <RowItem>
            <ItemMeta>Nenhuma seleção registrada.</ItemMeta>
          </RowItem>
        )}
      </ul>
      <Thumbs images={attachments} alt="Print da aposta" />
      {b.status === "pending" && b.record_status === "confirmed" ? (
        <SettleBetForm betId={b.id} />
      ) : null}
      {b.record_status === "confirmed" && !b.closing_odds ? (
        <ClosingOddsForm betId={b.id} />
      ) : null}
    </RecordBody>
  )
}
