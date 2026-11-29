import { describe, expect, it } from "vitest"
import {
  type BetLike,
  byDimension,
  byMonth,
  byOddsBucket,
  betProfit,
  lineMargin,
  nearMisses,
  suggestedPayout,
  suggestPredictionOutcome,
  summarizeBets,
  summarizePredictions,
} from "@/entities/records/lib/stats"

// Dados sintéticos usados SOMENTE nos testes.
const single = (
  id: string,
  status: BetLike["status"],
  stake: number,
  odds: number,
  extra: Partial<BetLike> = {}
): BetLike => ({
  id,
  bet_type: "single",
  sport: "nba",
  placed_at: "2026-10-15T20:00:00Z",
  stake,
  total_odds: odds,
  status,
  payout: suggestedPayout(status, stake, odds),
  ...extra,
})

describe("suggestedPayout / betProfit", () => {
  it("calcula retornos por status", () => {
    expect(suggestedPayout("won", 10, 1.9)).toBe(19)
    expect(suggestedPayout("lost", 10, 1.9)).toBe(0)
    expect(suggestedPayout("void", 10, 1.9)).toBe(10)
    expect(suggestedPayout("half_won", 10, 2)).toBe(15)
    expect(suggestedPayout("half_lost", 10, 2)).toBe(5)
    expect(suggestedPayout("cashout", 10, 2)).toBeNull()
  })

  it("aposta pendente não tem lucro", () => {
    expect(betProfit(single("p", "pending", 10, 2))).toBeNull()
    expect(betProfit(single("w", "won", 10, 2))).toBe(10)
  })
})

describe("summarizeBets", () => {
  it("calcula totais, ROI, acerto e odd média só com apostas resolvidas", () => {
    const s = summarizeBets([
      single("1", "won", 10, 2),
      single("2", "lost", 10, 1.8),
      single("3", "void", 10, 3),
      single("4", "pending", 50, 2),
    ])
    expect(s.bets).toBe(4)
    expect(s.settled).toBe(3)
    expect(s.pending).toBe(1)
    expect(s.pendingStake).toBe(50)
    expect(s.totalStaked).toBe(30)
    expect(s.totalReturn).toBe(30)
    expect(s.profit).toBe(0)
    expect(s.roi).toBe(0)
    expect(s.hitRate).toBe(0.5)
    expect(s.avgOdds).toBe(1.9) // void fora da média
  })

  it("sem apostas resolvidas não inventa números", () => {
    const s = summarizeBets([single("1", "pending", 10, 2)])
    expect(s.roi).toBeNull()
    expect(s.hitRate).toBeNull()
    expect(s.avgOdds).toBeNull()
    expect(s.profit).toBe(0)
  })
})

describe("múltiplas", () => {
  const multi: BetLike = {
    id: "m1",
    bet_type: "multiple",
    sport: "nba",
    placed_at: "2026-10-20T20:00:00Z",
    stake: 20,
    total_odds: 6,
    status: "lost",
    payout: 0,
    selections: [
      {
        sport: "nba",
        market: "points",
        player_name: "A",
        side: "over",
        line: 20.5,
        actual_value: 25,
        outcome: "won",
      },
      {
        sport: "nba",
        market: "points",
        player_name: "B",
        side: "over",
        line: 18.5,
        actual_value: 18,
        outcome: "lost",
      },
      {
        sport: "nba",
        market: "rebounds",
        player_name: "C",
        side: "over",
        line: 8.5,
        actual_value: 10,
        outcome: "won",
      },
    ],
  }

  it("prejuízo da múltipla conta uma única vez", () => {
    const s = summarizeBets([multi])
    expect(s.profit).toBe(-20)
    expect(s.totalStaked).toBe(20)
  })

  it("desempenho por jogador não atribui dinheiro de múltiplas às seleções", () => {
    const rows = byDimension([multi], "player_name")
    for (const r of rows) {
      expect(r.singles.totalStaked).toBe(0)
      expect(r.singles.profit).toBe(0)
      expect(r.inMultiples).toBe(1)
    }
    expect(rows.find((r) => r.key === "B")!.selections.lost).toBe(1)
  })

  it("por mercado conta seleções e finanças de simples separadamente", () => {
    const s1 = single("s1", "won", 10, 1.9, {
      selections: [
        {
          sport: "nba",
          market: "points",
          player_name: "A",
          side: "over",
          line: 22.5,
          actual_value: 30,
          outcome: "won",
        },
      ],
    })
    const rows = byDimension([multi, s1], "market")
    const pts = rows.find((r) => r.key === "points")!
    expect(pts.selections.total).toBe(3)
    expect(pts.selections.won).toBe(2)
    expect(pts.selections.lost).toBe(1)
    expect(pts.singles.totalStaked).toBe(10)
    expect(pts.singles.profit).toBe(9)
  })

  it("detecta derrota por pequena diferença", () => {
    const misses = nearMisses([multi])
    expect(misses).toHaveLength(1)
    expect(misses[0].selection.player_name).toBe("B")
    expect(misses[0].margin).toBe(-0.5)
    expect(misses[0].soleLoserInMultiple).toBe(true)
  })
})

describe("agrupamentos", () => {
  it("por mês usa o fuso de São Paulo", () => {
    // 01/11 02:00 UTC ainda é 31/10 em São Paulo
    const rows = byMonth([
      single("1", "won", 10, 2, { placed_at: "2026-11-01T02:00:00Z" }),
    ])
    expect(rows[0].key).toBe("2026-10")
  })

  it("por faixa de odd", () => {
    const rows = byOddsBucket([
      single("1", "won", 10, 1.85),
      single("2", "lost", 10, 2.1),
      single("3", "lost", 10, 1.9),
    ])
    expect(rows.map((r) => r.key)).toEqual(["1.80–1.99", "2.00–2.49"])
    expect(rows[0].summary.bets).toBe(2)
  })
})

describe("previsões", () => {
  it("qualitativas não entram na taxa de acerto", () => {
    const s = summarizePredictions([
      {
        sport: "nba",
        kind: "verifiable",
        market: "points",
        side: "over",
        line: 20.5,
        outcome: "hit",
        actual_value: 25,
      },
      {
        sport: "nba",
        kind: "verifiable",
        market: "points",
        side: "under",
        line: 8.5,
        outcome: "miss",
        actual_value: 10,
      },
      {
        sport: "nba",
        kind: "verifiable",
        market: "points",
        side: "over",
        line: 8.5,
      },
      { sport: "nba", kind: "qualitative", outcome: "hit" },
    ])
    expect(s.qualitative).toBe(1)
    expect(s.verifiable).toBe(3)
    expect(s.pending).toBe(1)
    expect(s.hitRate).toBe(0.5)
    expect(s.avgMargin).toBe(1.5) // (4.5 + -1.5) / 2
  })

  it("margem e sugestão de resultado", () => {
    expect(lineMargin("over", 24.5, 27)).toBe(2.5)
    expect(lineMargin("under", 24.5, 27)).toBe(-2.5)
    expect(lineMargin("yes", null, 1)).toBeNull()
    expect(suggestPredictionOutcome("over", 5, 5)).toBe("push")
    expect(suggestPredictionOutcome("under", 5.5, 3)).toBe("hit")
  })
})

import {
  expectedValue,
  impliedProbability,
  byDimension as byDim2,
} from "@/entities/records/lib/stats"

describe("registros fora dos cálculos", () => {
  it("incompletos, duplicatas e retornos derivados não entram nos totais", () => {
    const s = summarizeBets([
      single("ok", "won", 10, 2),
      {
        ...single("inc", "won", 10, 2),
        stake: null,
        payout: null,
        record_status: "incomplete",
      },
      { ...single("dup", "won", 10, 2), record_status: "duplicate" },
      { ...single("der", "lost", 60, 3), payout_kind: "derived" },
      {
        ...single("apx", "won", 50, 3.27),
        payout: 163.42,
        payout_kind: "approximate",
      },
    ])
    expect(s.excluded).toBe(2)
    expect(s.derivedPayout).toBe(1)
    expect(s.approximatePayout).toBe(1)
    expect(s.settled).toBe(2)
    expect(s.totalStaked).toBe(60)
    expect(s.profit).toBe(123.42)
  })

  it("seleções de registros não confirmados não entram no acerto por jogador", () => {
    const rows = byDim2(
      [
        {
          ...single("dup", "lost", 10, 2),
          record_status: "duplicate",
          selections: [
            {
              sport: "nba",
              market: "points",
              player_name: "X",
              outcome: "lost",
            },
          ],
        },
      ],
      "player_name"
    )
    expect(rows).toHaveLength(0)
  })
})

describe("valor esperado", () => {
  it("só calcula com probabilidade independente e justificativa", () => {
    expect(impliedProbability(2)).toBe(0.5)
    expect(expectedValue(0.6, 1.9, "6 de 8 jogos acima")).toBeCloseTo(0.14)
    expect(expectedValue(0.6, 1.9, "")).toBeNull()
    expect(expectedValue(null, 1.9, "x")).toBeNull()
    expect(expectedValue(1, 1.9, "x")).toBeNull()
  })
})

describe("perdidas por pouco", () => {
  it("ignora mercados de linha 0,5 (sim/não)", () => {
    const b: BetLike = {
      ...single("td", "lost", 10, 2),
      selections: [
        {
          sport: "nfl",
          market: "anytime_td",
          side: "over",
          line: 0.5,
          actual_value: 0,
          outcome: "lost",
        },
        {
          sport: "nfl",
          market: "receptions",
          side: "over",
          line: 3.5,
          actual_value: 3,
          outcome: "lost",
        },
      ],
    }
    expect(nearMisses([b]).map((n) => n.selection.market)).toEqual([
      "receptions",
    ])
  })
})
