import { describe, expect, it } from "vitest"
import {
  betClv,
  boostedOdds,
  clv,
  injuryOf,
  localDate,
} from "@/entities/records/lib/betmeta"
import { emptyStore } from "@/entities/records/model/core"
import {
  prepareBet,
  prepareClose,
  prepareCorrection,
  prepareResult,
} from "@/entities/records/lib/prepare"
import {
  clvReport,
  teamReport,
  triggerReport,
  financial,
} from "@/entities/records/lib/analytics"
import type { Store } from "@/entities/records/model/core"

const now = new Date("2026-11-17T00:00:00Z")
const apply = (
  st: Store,
  writes: { op: string; collection: string; data?: unknown }[]
) => {
  for (const w of writes)
    if (w.op === "set")
      (st as unknown as Record<string, unknown[]>)[w.collection].push(w.data)
}
const bet = (o: Record<string, unknown> = {}) => ({
  confirmed_by_user: true,
  placed_at: "2026-11-16T01:00:00Z",
  sport: "nfl",
  bookmaker: "Stake",
  bet_type: "multiple",
  stake: 50,
  total_odds: 3.9,
  source: "text",
  selections: [
    {
      player: "Ja'Marr Chase",
      team: "Cincinnati Bengals",
      position: "WR",
      market: "anytime_td",
      market_label: "TD",
      side: "over",
      line: 0.5,
      odds: 2.2,
    },
    {
      player: "Jaylen Warren",
      team: "Pittsburgh Steelers",
      position: "RB",
      market: "rushing_yards",
      market_label: "Jardas",
      side: "over",
      line: 65.5,
      odds: 1.8,
    },
  ],
  ...o,
})

describe("registro ampliado", () => {
  it("data no fuso de Brasília", () => {
    expect(localDate("2026-11-16T01:00:00Z")).toBe("2026-11-15")
    expect(localDate("2026-10-22T15:00:00Z")).toBe("2026-10-22")
  })
  it("odd aumentada e CLV", () => {
    expect(boostedOdds(3, 25)).toBe(3.5)
    expect(clv(2.1, 2.0)).toBe(0.05)
    expect(betClv({ total_odds: 3.5, base_odds: 3, closing_odds: 2.8 })).toBe(
      0.0714
    )
  })
  it("lesão: campo novo e prefixo antigo", () => {
    expect(
      injuryOf({ source_note: "LESÃO (do QB): Maye saiu", injury: null })
    ).toBe("qb")
    expect(
      injuryOf({ source_note: "LESÃO (do jogador): x", injury: null })
    ).toBe("player")
    expect(injuryOf({ source_note: null, injury: "player" })).toBe("player")
    expect(injuryOf({ source_note: "Box score", injury: null })).toBe(null)
  })
  it("aposta com boletim dividido, aumento e gatilhos; fechamento; relatórios", () => {
    const st = emptyStore()
    expect(() => prepareBet(st, bet({ boost_pct: 25 }), now)).toThrow(
      /odd original/
    )
    expect(() => prepareBet(st, bet({ ticket_stake: 20 }), now)).toThrow(
      /bilhete inteiro/
    )
    const p = prepareBet(
      st,
      bet({ ticket_stake: 203, triggers: ["amigos", "assistindo", "amigos"] }),
      now
    )
    apply(st, p.writes)
    const b = st.bets[0]
    expect(b.ticket_stake).toBe(203)
    expect(b.triggers).toEqual(["amigos", "assistindo"])
    const c = prepareClose(
      st,
      {
        bet_id: b.id,
        if_version: 1,
        closing_odds: 3.5,
        selections: [{ idx: 1, if_version: 1, closing_odds: 2.0 }],
      },
      now
    )
    expect(c.summary).toMatch(/CLV \+11\.4%/)
    // aplica: substitui documentos
    for (const w of c.writes) {
      const list = (st as unknown as Record<string, { id: string }[]>)[
        w.collection
      ]
      const i = list.findIndex((d) => d.id === w.doc_id)
      if (i >= 0) list[i] = w.data as { id: string }
      else list.push(w.data as { id: string })
    }
    const r1 = prepareResult(
      st,
      {
        target_id: st.selections[1].id,
        status: "confirmed",
        actual_value: 15,
        source_url: "https://espn.com/x",
        injury: "player",
      },
      now
    )
    apply(st, r1.writes)
    const r2 = prepareResult(
      st,
      {
        target_id: st.selections[0].id,
        status: "confirmed",
        outcome: "hit",
        source_url: "https://espn.com/x",
      },
      now
    )
    apply(st, r2.writes)
    const teams = teamReport(st, {})
    const pit = teams.find((t) => t.team === "Pittsburgh Steelers")!
    expect(pit.legs).toMatchObject({ won: 0, lost: 1, injury: 1 })
    expect(clvReport(st, {}).bets).toMatchObject({ n: 1, positive: 1 })
    expect(
      triggerReport(st, {}).find((r) => r.key === "amigos")!.summary.pending
    ).toBe(1)
    // aposta de domingo 22h (Brasília) não entra na semana seguinte
    expect(
      financial(st, { from: "2026-11-16", to: "2026-11-22" }).bets.length
    ).toBe(0)
    // correção de campo novo em registro antigo (sem o campo)
    const old = { ...st.bets[0] } as Record<string, unknown>
    delete old.boost_pct
    const st2 = { ...st, bets: [old] } as unknown as Store
    expect(() =>
      prepareCorrection(
        st2,
        {
          target_collection: "bets",
          target_id: b.id,
          field: "boost_pct",
          new_value: 25,
          reason: "teste",
          if_version: 1,
        },
        now
      )
    ).toThrow(/odd original/)
    expect(
      prepareCorrection(
        st2,
        {
          target_collection: "bets",
          target_id: b.id,
          field: "fair_odds",
          new_value: 3.7,
          reason: "teste",
          if_version: 1,
        },
        now
      ).writes.length
    ).toBe(3)
  })
})
