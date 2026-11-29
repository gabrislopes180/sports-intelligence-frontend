/**
 * Sports Intelligence 4.0 — registros, consultas e integridade.
 * Todos os dados aqui são FICTÍCIOS e marcados como teste.
 */
import { describe, expect, it } from "vitest"
import {
  filterBets,
  financial,
  lostByDistance,
  lostByOne,
  predictionStats,
  selectionHits,
} from "@/entities/records/lib/analytics"
import { checkIntegrity } from "@/entities/records/lib/integrity"
import {
  PrepareError,
  prepareAnalysis,
  prepareBet,
  prepareCorrection,
  prepareLineEval,
  prepareResult,
  prepareSettle,
  type Prepared,
} from "@/entities/records/lib/prepare"
import { emptyStore, type Store } from "@/entities/records/model/core"

const NOW = new Date("2026-11-03T15:00:00Z")
const later = (h: number) => new Date(NOW.getTime() + h * 3600_000)

/** Simula o "commit": aplica as gravações do lote à cópia local. */
function apply(store: Store, p: Prepared) {
  const s = store as unknown as Record<string, { id: string }[]>
  for (const w of p.writes) {
    const list = s[w.collection]
    const i = list.findIndex((d) => d.id === w.doc_id)
    if (w.op === "delete") {
      if (i >= 0) list.splice(i, 1)
    } else if (i >= 0) list[i] = w.data as { id: string }
    else list.push(w.data as { id: string })
  }
}

const analysisInput = (over: Record<string, unknown> = {}) => ({
  sport: "nba",
  event: {
    label: "Time A x Time B",
    home: "Time A",
    away: "Time B",
    competition: "NBA",
    starts_at: "2026-11-04T00:00:00Z",
  },
  request: "Analise Time A x Time B",
  report: "Relatório fictício de teste.",
  conclusions: "Conclusões fictícias.",
  sources: [
    {
      url: "https://exemplo.test/estatisticas",
      title: "Fonte fictícia",
      accessed_at: NOW.toISOString(),
    },
  ],
  predictions: [
    {
      player: "Jogador Um",
      team: "Time A",
      opponent: "Time B",
      position: "SF",
      kind: "verifiable",
      market: "rebounds",
      market_label: "Rebotes",
      side: "over",
      line: 5.5,
      statement: "Jogador Um mais de 5,5 rebotes",
      rationale: "Fundamentação fictícia",
      confidence: 4,
      rank: 1,
      source_urls: ["https://exemplo.test/estatisticas"],
    },
    {
      kind: "qualitative",
      market: "other",
      market_label: "Ritmo",
      statement: "Jogo de ritmo alto",
      rationale: "Hipótese fictícia",
      line: 3,
    },
  ],
  is_test: true,
  ...over,
})

const betInput = (over: Record<string, unknown> = {}) => ({
  confirmed_by_user: true,
  placed_at: "2026-11-03T20:00:00-03:00",
  sport: "nba",
  event_label: "Time A x Time B",
  bookmaker: "Casa",
  bet_type: "single",
  stake: 40,
  total_odds: 1.85,
  source: "text",
  input_text: "Apostei R$ 40 nessa",
  selections: [
    {
      player: "Jogador Um",
      position: "SF",
      market: "rebounds",
      market_label: "Rebotes",
      side: "over",
      line: 5.5,
      odds: 1.85,
    },
  ],
  is_test: true,
  ...over,
})

describe("registro de análise e previsões", () => {
  it("gera versão, hash, IDs de teste e trata hipótese qualitativa sem linha", () => {
    const st = emptyStore()
    const p = prepareAnalysis(st, analysisInput(), NOW)
    apply(st, p)
    expect(st.analyses[0].id).toBe("TEST-AN-nba-time-a-x-time-b-20261103-v1")
    expect(st.predictions).toHaveLength(2)
    expect(st.predictions[1]).toMatchObject({
      kind: "qualitative",
      line: null,
      side: null,
    })
    expect(st.audit).toHaveLength(1)
    const v2 = prepareAnalysis(st, analysisInput(), NOW)
    apply(st, v2)
    expect(st.analyses.map((a) => a.version)).toEqual([1, 2])
    expect(st.analyses[1].parent_id).toBe(st.analyses[0].id)
    expect(checkIntegrity(st)).toEqual([])
  })

  it("recusa previsão retroativa e fonte não consultada", () => {
    expect(() =>
      prepareAnalysis(emptyStore(), analysisInput(), later(10))
    ).toThrow(/já começou/)
    const bad = analysisInput()
    ;(bad.predictions as { source_urls?: string[] }[])[0].source_urls = [
      "https://inventada.test",
    ]
    expect(() => prepareAnalysis(emptyStore(), bad, NOW)).toThrow(
      /não está na lista de fontes/
    )
  })

  it("detecta previsão alterada depois de gravada", () => {
    const st = emptyStore()
    apply(st, prepareAnalysis(st, analysisInput(), NOW))
    ;(st.predictions[0] as { line: number }).line = 4.5
    expect(checkIntegrity(st).some((x) => x.message.includes("hash"))).toBe(
      true
    )
  })
})

describe("avaliação de linha", () => {
  it("valor esperado só com probabilidade fundamentada", () => {
    const st = emptyStore()
    const base = {
      sport: "nba",
      event_label: "Time A x Time B",
      player: "Jogador Um",
      market: "rebounds",
      market_label: "Rebotes",
      side: "over",
      line: 5.5,
      odds: 1.85,
      is_test: true,
    }
    const a = prepareLineEval(st, base, NOW)
    expect(a.writes[0].data).toMatchObject({
      implied_probability: 0.5405,
      expected_value: null,
      verdict: "insufficient_data",
    })
    const b = prepareLineEval(
      st,
      {
        ...base,
        estimated_probability: 0.6,
        probability_basis: "7 de 10 jogos acima",
      },
      NOW
    )
    expect(b.writes[0].data).toMatchObject({
      expected_value: 0.11,
      verdict: "value",
    })
    const c = prepareLineEval(
      st,
      {
        ...base,
        estimated_probability: 0.5,
        probability_basis: "5 de 10",
        verdict: "value",
      },
      NOW
    )
    expect(c.writes[0].data).toMatchObject({
      expected_value: -0.075,
      verdict: "no_value",
    })
    expect(() =>
      prepareLineEval(st, { ...base, estimated_probability: 0.6 }, NOW)
    ).toThrow(/sem fundamentação/)
  })
})

describe("registro de apostas", () => {
  it("exige confirmação, bloqueia duplicata e gera ID determinístico", () => {
    const st = emptyStore()
    expect(() =>
      prepareBet(st, betInput({ confirmed_by_user: false }), NOW)
    ).toThrow(/confirmação/)
    const p = prepareBet(st, betInput(), NOW)
    apply(st, p)
    expect(() => prepareBet(st, betInput(), NOW)).toThrow(/já registrada/)
    expect(prepareBet(emptyStore(), betInput(), NOW).ids.bets[0]).toBe(
      p.ids.bets[0]
    )
    expect(() =>
      prepareBet(st, betInput({ bet_type: "multiple" }), NOW)
    ).toThrow(/duas seleções/)
  })

  it("liquidação exige versão e preserva o estado anterior na auditoria", () => {
    const st = emptyStore()
    apply(st, prepareBet(st, betInput(), NOW))
    const s = prepareSettle(
      st,
      { bet_id: st.bets[0].id, status: "won", payout: 74, if_version: 1 },
      NOW
    )
    expect(s.writes[0].if_version).toBe(1)
    const auditData = s.writes[1].data as {
      entries: { before: { status: string } }[]
    }
    expect(auditData.entries[0].before.status).toBe("pending")
  })

  it("correção de previsão não altera o original", () => {
    const st = emptyStore()
    apply(st, prepareAnalysis(st, analysisInput(), NOW))
    const c = prepareCorrection(
      st,
      {
        target_collection: "predictions",
        target_id: st.predictions[0].id,
        field: "line",
        new_value: 6.5,
        reason: "linha digitada errada",
      },
      NOW
    )
    expect(c.writes.map((w) => w.collection)).toEqual(["corrections", "audit"])
  })
})

describe("resultados", () => {
  it("acerto/erro e margem calculados pelo código; atualização exige versão", () => {
    const st = emptyStore()
    apply(st, prepareAnalysis(st, analysisInput(), NOW))
    const pid = st.predictions[0].id
    const r = prepareResult(
      st,
      {
        target_id: pid,
        status: "confirmed",
        actual_value: 5,
        source_url: "https://exemplo.test/box",
      },
      NOW
    )
    expect(r.writes[0].data).toMatchObject({ outcome: "miss", margin: -0.5 })
    apply(st, r)
    expect(() =>
      prepareResult(
        st,
        {
          target_id: pid,
          status: "confirmed",
          actual_value: 7,
          source_url: "https://exemplo.test/box",
        },
        NOW
      )
    ).toThrow(/if_version/)
    expect(() =>
      prepareResult(
        st,
        {
          target_id: st.predictions[1].id,
          status: "confirmed",
          actual_value: 1,
        },
        NOW
      )
    ).toThrow(/qualitativas/)
    expect(() =>
      prepareResult(
        st,
        { target_id: pid, status: "confirmed", actual_value: 7, if_version: 1 },
        NOW
      )
    ).toThrow(/source_url/)
  })
})

describe("Teste B — consultas comparadas com cálculo independente", () => {
  // Cenário fictício:
  // A1 simples R$40 @1.85 ganha (retorno 74)        → +34
  // A2 simples R$50 @2.10 perdida (retorno 0)       → -50
  // M1 múltipla R$20 @3.40 perdida por 1 seleção    → -20 (uma vez só)
  // A3 simples R$30 @3.20 em aberto                 → fora do ROI
  // Total apostado resolvido = 110; lucro = -36; ROI = -32,73%; acerto 1/3.
  const st = emptyStore()
  const add = (
    over: Record<string, unknown>,
    outcomes: (number | null)[],
    settle?: { status: string; payout: number }
  ) => {
    const p = prepareBet(st, betInput(over), NOW)
    apply(st, p)
    const id = p.ids.bets[0]
    p.ids.selections.forEach((sid, i) => {
      const v = outcomes[i]
      if (v !== null && v !== undefined)
        apply(
          st,
          prepareResult(
            st,
            {
              target_id: sid,
              status: "confirmed",
              actual_value: v,
              source_url: "https://exemplo.test/box",
            },
            NOW
          )
        )
    })
    if (settle)
      apply(
        st,
        prepareSettle(st, { bet_id: id, ...settle, if_version: 1 }, NOW)
      )
    return id
  }
  add({}, [7], { status: "won", payout: 74 })
  add(
    {
      stake: 50,
      total_odds: 2.1,
      selections: [
        {
          player: "Jogador Dois",
          position: "C",
          market: "points",
          market_label: "Pontos",
          side: "over",
          line: 20.5,
        },
      ],
    },
    [19],
    { status: "lost", payout: 0 }
  )
  add(
    {
      bet_type: "multiple",
      stake: 20,
      total_odds: 3.4,
      selections: [
        {
          player: "Jogador Um",
          position: "SF",
          market: "rebounds",
          market_label: "Rebotes",
          side: "over",
          line: 4.5,
        },
        {
          player: "Jogador Três",
          position: "PG",
          market: "assists",
          market_label: "Assistências",
          side: "over",
          line: 6.5,
        },
      ],
    },
    [6, 6],
    { status: "lost", payout: 0 }
  )
  add(
    {
      stake: 30,
      total_odds: 3.2,
      selections: [
        {
          player: "Jogador Dois",
          position: "C",
          market: "points",
          market_label: "Pontos",
          side: "over",
          line: 22.5,
        },
      ],
    },
    [null]
  )

  it("ROI, lucro, acerto e odd mediana", () => {
    // Dados fictícios só existem com includeTest.
    expect(financial(st, {}).summary.bets).toBe(0)
    const { summary: s, medianOdds } = financial(st, { includeTest: true })
    expect(s.totalStaked).toBe(110)
    expect(s.profit).toBe(-36)
    expect(s.roi).toBeCloseTo(-36 / 110, 6)
    expect(s.hitRate).toBeCloseTo(1 / 3, 6)
    expect(s.pending).toBe(1)
    expect(medianOdds).toBe(2.1) // 1.85, 2.10, 3.40
  })

  it("acerto por mercado e por posição inclui seleções de múltiplas, financeiro só de simples", () => {
    const reb = selectionHits(st, { includeTest: true, market: ["rebounds"] })
    expect(reb.tally).toMatchObject({ total: 2, won: 2, lost: 0 }) // 7 > 5,5 e 6 > 4,5
    expect(reb.singles.profit).toBe(34)
    const sf = selectionHits(st, { includeTest: true, position: ["SF"] })
    expect(sf.tally.won).toBe(2)
    const pts = selectionHits(st, { includeTest: true, player: "jogador dois" })
    expect(pts.tally).toMatchObject({ won: 0, lost: 1, pending: 1 })
  })

  it("múltipla perdida por uma seleção e distância até a linha", () => {
    const one = lostByOne(st, { includeTest: true })
    expect(one).toHaveLength(1)
    expect(one[0].loser.player_name).toBe("Jogador Três")
    const near = lostByDistance(st, 1, { includeTest: true })
    expect(near.map((x) => x.s.margin)).toEqual([-0.5]) // 6 em 6,5
    expect(
      lostByDistance(st, 2, { includeTest: true })
        .map((x) => x.s.margin)
        .sort()
    ).toEqual([-0.5, -1.5]) // 19 em 20,5
  })

  it("filtro por faixa de odd", () => {
    expect(
      filterBets(st, { includeTest: true, oddsMin: 3 }).map((b) => b.total_odds)
    ).toEqual([3.4, 3.2])
  })

  it("integridade sem problemas", () => {
    expect(checkIntegrity(st)).toEqual([])
  })
})

describe("previsões do Claude separadas do financeiro", () => {
  it("taxa de acerto só com verificáveis conferidas", () => {
    const st = emptyStore()
    apply(st, prepareAnalysis(st, analysisInput(), NOW))
    apply(
      st,
      prepareResult(
        st,
        {
          target_id: st.predictions[0].id,
          status: "confirmed",
          actual_value: 8,
          source_url: "https://exemplo.test/box",
        },
        NOW
      )
    )
    const { summary, counts } = predictionStats(st, { includeTest: true })
    // A taxa oficial só contém verificáveis elegíveis; hipóteses são contadas à parte.
    expect(summary).toMatchObject({
      verifiable: 1,
      qualitative: 0,
      hits: 1,
      misses: 0,
    })
    expect(counts.qualitative).toBe(1)
  })
})

describe("refinamentos de consulta", () => {
  it("ROI por esporte não inclui múltipla mista; filtro de seleção inclui", () => {
    const st = emptyStore()
    apply(
      st,
      prepareBet(
        st,
        betInput({ stake: 10, total_odds: 2, status: "lost", payout: 0 }),
        NOW
      )
    )
    apply(
      st,
      prepareBet(
        st,
        betInput({
          bet_type: "multiple",
          sport: null,
          stake: 20,
          total_odds: 4,
          status: "lost",
          payout: 0,
          selections: [
            {
              sport: "nba",
              player: "A",
              market: "points",
              market_label: "Pontos",
              side: "over",
              line: 20.5,
            },
            {
              sport: "soccer",
              player: "B",
              market: "shots",
              market_label: "Chutes",
              side: "over",
              line: 1.5,
            },
          ],
        }),
        NOW
      )
    )
    expect(
      financial(st, { includeTest: true, sport: "nba" }).summary.totalStaked
    ).toBe(10)
    expect(
      selectionHits(st, { includeTest: true, sport: "nba", market: ["points"] })
        .selections
    ).toHaveLength(1)
  })

  it("perdida por pouco ignora linha 0,5", () => {
    const st = emptyStore()
    const p = prepareBet(
      st,
      betInput({
        status: "lost",
        payout: 0,
        selections: [
          {
            player: "QB",
            market: "passing_tds",
            market_label: "TDs",
            side: "over",
            line: 0.5,
          },
        ],
      }),
      NOW
    )
    apply(st, p)
    apply(
      st,
      prepareResult(
        st,
        {
          target_id: p.ids.selections[0],
          status: "confirmed",
          actual_value: 0,
          source_url: "https://exemplo.test/box",
        },
        NOW
      )
    )
    expect(lostByDistance(st, 1, { includeTest: true })).toHaveLength(0)
  })
})

describe("correções aplicadas nas consultas (original preservado)", () => {
  it("reclassificar previsão como qualitativa tira o acerto da taxa, sem alterar o registro nem o hash", async () => {
    const { applyCorrections } =
      await import("@/entities/records/lib/corrections")
    const st = emptyStore()
    apply(st, prepareAnalysis(st, analysisInput(), NOW))
    const pid = st.predictions.find((p) => p.kind === "verifiable")!.id
    apply(
      st,
      prepareResult(
        st,
        {
          target_id: pid,
          status: "confirmed",
          actual_value: 9,
          source_url: "https://exemplo.test/box",
        },
        later(10)
      )
    )
    expect(
      predictionStats(applyCorrections(st), { includeTest: true }).summary.hits
    ).toBe(1)
    const original = JSON.stringify(st.predictions)
    apply(
      st,
      prepareCorrection(
        st,
        {
          target_collection: "predictions",
          target_id: pid,
          field: "kind",
          new_value: "qualitative",
          reason: "veredito não direcional",
        },
        later(11)
      )
    )
    expect(JSON.stringify(st.predictions)).toBe(original)
    const q = applyCorrections(st)
    expect(q.predictions.find((p) => p.id === pid)!.kind).toBe("qualitative")
    expect(predictionStats(q, { includeTest: true }).summary.hits).toBe(0)
    expect(checkIntegrity(st).filter((p) => p.level === "error")).toEqual([])
    // Depois da correção, novo resultado para a previsão reclassificada é recusado.
    expect(() =>
      prepareResult(
        q,
        {
          target_id: pid,
          status: "confirmed",
          actual_value: 9,
          source_url: "https://exemplo.test/box",
        },
        later(12)
      )
    ).toThrow(PrepareError)
  })
})

describe("regras de contagem das previsões (B + anterioridade)", () => {
  const base = (id: string, over: Record<string, unknown>) => ({
    id,
    schema: 1,
    analysis_id: null,
    sport: "nfl",
    event_label: "Time A @ Time B",
    event_date: "2026-11-02",
    player: "Jogador X",
    team: "A",
    opponent: "B",
    position: "WR",
    role: null,
    kind: "verifiable",
    market: "receiving_yards",
    market_label: "Jardas",
    side: "over",
    line: 50.5,
    statement: "s",
    rationale: "r",
    confidence: null,
    rank: null,
    estimated_probability: null,
    probability_basis: null,
    source_urls: [],
    predicted_at: "2026-11-01T15:00:00.000Z",
    predicted_at_precision: "date",
    version: 1,
    content_hash: "",
    origin: "import",
    import_ref: null,
    raw: { etapa: "2 (linhas e odds)" },
    is_test: true,
    ...over,
  })
  const res = (target: string, outcome: "hit" | "miss") => ({
    id: `RS-${target}`,
    schema: 1,
    target_type: "prediction",
    target_id: target,
    status: "confirmed",
    actual_value: 60,
    actual_text: null,
    outcome,
    margin: null,
    source_url: "https://exemplo.test/box",
    source_note: null,
    checked_at: "2026-11-03T10:00:00.000Z",
    checked_by: "claude",
    is_test: true,
  })

  it("regra B: só a última versão de cada mercado conta; versões anteriores ficam preservadas", () => {
    const st = emptyStore() as unknown as Record<string, unknown[]>
    st.predictions.push(
      base("T-v1", {}),
      base("T-v2", { version: 2 }),
      base("T-td", { market: "anytime_td", side: "over", line: 0.5 })
    )
    st.results.push(res("T-v1", "hit"), res("T-v2", "hit"), res("T-td", "miss"))
    const s = predictionStats(st as unknown as Store, { includeTest: true })
    expect(s.rows).toHaveLength(3)
    expect(s.rows.find((r) => r.id === "T-v1")!.superseded_by).toBe("T-v2")
    expect(s.summary.hits).toBe(1)
    expect(s.summary.misses).toBe(1)
  })

  it("anterioridade: só data no dia do evento não entra na taxa oficial; dia anterior entra; depois do início nunca", () => {
    const st = emptyStore() as unknown as Record<string, unknown[]>
    st.predictions.push(
      base("T-sameday", {
        predicted_at: "2026-11-02T15:00:00.000Z",
        market: "receptions",
      }),
      base("T-daybefore", {
        predicted_at: "2026-11-01T15:00:00.000Z",
        market: "receiving_yards",
      }),
      base("T-after", {
        analysis_id: "AN-T",
        predicted_at: "2026-11-03T02:00:00.000Z",
        predicted_at_precision: "exact",
        market: "rushing_yards",
      })
    )
    st.analyses.push({
      id: "AN-T",
      event: { starts_at: "2026-11-03T01:15:00.000Z" },
    })
    st.results.push(
      res("T-sameday", "hit"),
      res("T-daybefore", "hit"),
      res("T-after", "hit")
    )
    const s = predictionStats(st as unknown as Store, { includeTest: true })
    expect(s.summary.hits).toBe(1) // só T-daybefore
    expect(s.unproven.summary.hits).toBe(1) // T-sameday, separado
    expect(s.counts.after).toBe(1)
    expect(s.rows.find((r) => r.id === "T-sameday")!.exclusion).toMatch(
      /anterioridade/
    )
  })
})
