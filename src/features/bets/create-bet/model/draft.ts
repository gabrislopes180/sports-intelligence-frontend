/** Rascunho de aposta (manual ou lido do print) e conversão para a entrada de `prepareBet`. */
import { marketKey, type Slip } from "@/entities/bet-slip"
import { boostedOdds, marketLabel } from "@/entities/records"
import { nowLocalInput, toNum } from "@/shared/lib/format"

export interface DraftSel {
  player: string
  team: string
  event: string
  market: string
  side: string
  line: string
  odds: string
  sport: string
}

export interface Draft {
  source: "text" | "print"
  attachments: string[]
  previews: string[]
  bookmaker: string
  placed: string
  precision: "exact" | "date"
  sport: string
  event: string
  bet_type: "single" | "multiple"
  stake: string
  odds: string
  status: string
  payout: string
  complete: boolean
  notes: string
  sels: DraftSel[]
  uncertain: string[]
  step: "edit" | "confirm"
  boost: string
  base: string
  ticket: string
  ticketPayout: string
  triggers: string[]
}

export const blankSel = (sport = ""): DraftSel => ({
  player: "",
  team: "",
  event: "",
  market: "points",
  side: "over",
  line: "",
  odds: "",
  sport,
})

export const newDraft = (): Draft => ({
  source: "text",
  attachments: [],
  previews: [],
  bookmaker: "",
  placed: nowLocalInput(),
  precision: "exact",
  sport: "",
  event: "",
  bet_type: "single",
  stake: "",
  odds: "",
  status: "pending",
  payout: "",
  complete: true,
  notes: "",
  sels: [blankSel()],
  uncertain: [],
  step: "edit",
  boost: "",
  base: "",
  ticket: "",
  ticketPayout: "",
  triggers: [],
})

const comma = (n: number | null | undefined) =>
  n != null ? String(n).replace(".", ",") : ""

export function fromSlip(
  s: Slip,
  attachments: string[],
  previews: string[]
): Draft {
  const sport = ""
  return {
    ...newDraft(),
    source: "print",
    attachments,
    previews,
    bookmaker: s.bookmaker ?? "",
    precision: "date",
    bet_type: s.bet_type ?? (s.selections.length > 1 ? "multiple" : "single"),
    stake: comma(s.stake),
    odds: comma(s.total_odds),
    status: s.status ?? "pending",
    payout:
      s.payout != null && s.status && s.status !== "pending"
        ? comma(s.payout)
        : "",
    complete: !s.hidden_legs,
    notes: s.placed_at_text ? `Data no print: ${s.placed_at_text}` : "",
    sels: s.selections.length
      ? s.selections.map((x) => ({
          player: x.player ?? x.team ?? "",
          team: x.team ?? "",
          event: x.event ?? "",
          market: marketKey(x.market_text),
          side: x.side ?? "over",
          line: comma(x.line),
          odds: comma(x.odds),
          sport,
        }))
      : [blankSel()],
    uncertain: [
      ...(s.uncertain ?? []),
      "data e hora da aposta (o print raramente mostra)",
    ],
  }
}

export function toInput(draft: Draft) {
  const d = withDerivedOdds(draft)
  const placedIso =
    d.precision === "date"
      ? `${d.placed.slice(0, 10)}T15:00:00Z`
      : new Date(d.placed).toISOString()
  return {
    confirmed_by_user: true,
    placed_at: placedIso,
    placed_at_precision: d.precision,
    sport: d.sport || null,
    event_label: d.event || null,
    bookmaker: d.bookmaker || null,
    bet_type: d.bet_type,
    stake: toNum(d.stake),
    total_odds: toNum(d.odds),
    status: d.status,
    payout: d.status === "pending" ? null : toNum(d.payout || "NaN"),
    source: d.source,
    input_text: null,
    notes: d.notes || null,
    selections_complete: d.complete,
    attachments: d.attachments,
    boost_pct: d.boost ? toNum(d.boost) : null,
    base_odds: d.base ? toNum(d.base) : null,
    ticket_stake: d.ticket ? toNum(d.ticket) : null,
    ticket_payout: d.ticketPayout ? toNum(d.ticketPayout) : null,
    triggers: d.triggers,
    selections: d.sels.map((s) => ({
      sport: d.sport || null,
      event_label: s.event || d.event || null,
      player: s.player || null,
      market: s.market,
      market_label: marketLabel(d.sport || "nba", s.market),
      side: s.side,
      line: s.line ? toNum(s.line) : null,
      odds: s.odds ? toNum(s.odds) : null,
    })),
  }
}

/** Odd total calculada a partir da odd aumentada, quando o campo ficou vazio. */
export function withDerivedOdds(d: Draft): Draft {
  if (d.odds || !d.boost || !d.base) return d
  return {
    ...d,
    odds: String(boostedOdds(toNum(d.base), toNum(d.boost))).replace(".", ","),
  }
}
