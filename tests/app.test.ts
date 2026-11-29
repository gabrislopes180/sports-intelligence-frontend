/** Camadas novas da migração: rascunho de aposta, filtros, banco e motor simulados. */
import { describe, expect, it, vi } from "vitest"

import { applyWritesToStore } from "@/entities/records/lib/apply"
import { prepareBet } from "@/entities/records/lib/prepare"
import { emptyStore, type Store } from "@/entities/records/model/core"
import { parseSession, parseTexts } from "@/entities/research-session/lib/parse"
import {
  fromSlip,
  newDraft,
  toInput,
} from "@/features/bets/create-bet/model/draft"
import { filterBetRows } from "@/features/bets/filter-bets/model/filters"
import { similarRecent } from "@/features/research/run-research/lib/similar"
import { createMockResearchEngine } from "@/processes/mock-backend/research-engine"
import seed from "@/processes/mock-backend/seed.json"
import { createLocalDocumentDb } from "@/shared/api/mock/document-db"
import { toNum } from "@/shared/lib/format"

const NOW = new Date("2026-11-20T15:00:00Z")
const demo = () =>
  JSON.parse(
    JSON.stringify((seed as unknown as { store: Store }).store)
  ) as Store

describe("rascunho de aposta → regras do sistema", () => {
  it("aceita o formulário manual preenchido em pt-BR", () => {
    const d = {
      ...newDraft(),
      placed: "2026-11-20T10:30",
      stake: "40,00",
      odds: "1,85",
      sels: [
        {
          ...newDraft().sels[0],
          player: "Nikola Jokic",
          market: "assists",
          line: "9,5",
        },
      ],
    }
    const p = prepareBet(emptyStore(), toInput(d), NOW)
    const st = applyWritesToStore(emptyStore(), p.writes)
    expect(st.bets).toHaveLength(1)
    expect(st.bets[0].stake).toBe(40)
    expect(st.bets[0].total_odds).toBe(1.85)
    expect(st.selections[0].line).toBe(9.5)
    expect(st.audit).toHaveLength(1)
  })
  it("calcula a odd total pela odd aumentada quando o campo fica vazio", () => {
    const d = { ...newDraft(), odds: "", base: "2", boost: "25" }
    expect(toInput(d).total_odds).toBe(2.25)
  })
  it("converte o boletim lido do print, sempre com a data a conferir", () => {
    const d = fromSlip(
      {
        kind: "bet",
        bookmaker: "Casa A",
        placed_at_text: null,
        bet_type: null,
        stake: 30,
        total_odds: 3.4,
        payout: null,
        status: "pending",
        hidden_legs: true,
        selections: [
          {
            event: null,
            player: "Devin Booker",
            team: null,
            market_text: "Pontos",
            side: "over",
            line: 26.5,
            odds: 1.84,
            result_text: null,
          },
        ],
        uncertain: [],
      },
      ["a1"],
      ["blob:x"]
    )
    expect(d).toMatchObject({
      source: "print",
      bet_type: "single",
      stake: "30",
      odds: "3,4",
      complete: false,
      precision: "date",
    })
    expect(d.sels[0]).toMatchObject({ market: "points", line: "26,5" })
    expect(d.uncertain.at(-1)).toMatch(/data e hora/)
  })
  it("lê números no padrão brasileiro", () => {
    expect(toNum("R$ 1.234,50")).toBe(1234.5)
    expect(toNum("1.85")).toBe(1.85)
    expect(toNum("")).toBeNaN()
  })
})

describe("filtros de apostas sobre os dados da demonstração", () => {
  const store = demo()
  const all = {
    sport: "",
    from: "",
    to: "",
    q: "",
    market: "",
    book: "",
    result: "",
  }
  it("sem filtro, lista todas, mais recentes primeiro", () => {
    const rows = filterBetRows(store, all)
    expect(rows).toHaveLength(store.bets.length)
    for (let i = 1; i < rows.length; i++)
      expect(rows[i - 1].placed_at >= rows[i].placed_at).toBe(true)
  })
  it("filtra por resultado confirmado e por fora dos cálculos, sem sobrepor", () => {
    const won = filterBetRows(store, { ...all, result: "won" })
    const excluded = filterBetRows(store, { ...all, result: "excluded" })
    expect(won.every((b) => b.status === "won")).toBe(true)
    expect(excluded.every((b) => b.record_status !== "confirmed")).toBe(true)
    expect(won.some((b) => excluded.includes(b))).toBe(false)
  })
})

describe("pesquisa parecida recente", () => {
  it("só reaproveita pesquisas com sessão dos últimos 3 dias", () => {
    const st = emptyStore()
    const base = {
      id: "R1",
      request: "Analise Lakers x Celtics rebotes",
      session_id: "session_X",
      status: "done",
      is_test: false,
      created_at: "2026-11-19T12:00:00Z",
    }
    st.research.push(base as Store["research"][number])
    const now = Date.parse("2026-11-20T12:00:00Z")
    expect(
      similarRecent(st, "Lakers x Celtics, rebotes e assistências", now)?.id
    ).toBe("R1")
    expect(
      similarRecent(st, "Lakers x Celtics rebotes", now + 5 * 86400000)
    ).toBeNull()
  })
})

describe("banco simulado", () => {
  it("entrega o retrato inicial e avisa as gravações", async () => {
    vi.useFakeTimers()
    const db = createLocalDocumentDb({
      storageKey: "test",
      seed: () => ({ bets: [{ id: "A" }] }),
    })
    const seen: string[][] = []
    db.collection("bets").onSnapshot(
      (s) => seen.push(s.docs.map((d) => d.id)),
      () => {}
    )
    await vi.advanceTimersByTimeAsync(200)
    await db.doc("bets/B").set({ id: "B" })
    await vi.advanceTimersByTimeAsync(10)
    expect(seen).toEqual([["A"], ["A", "B"]])
    db.reset()
    expect(db.peek("bets").map((d) => d.id)).toEqual(["A"])
    vi.useRealTimers()
  })
  it("o motor simulado conclui a sessão com um relatório real salvo", async () => {
    vi.useFakeTimers()
    const db = createLocalDocumentDb({
      storageKey: "t2",
      seed: () =>
        (seed as unknown as { store: Record<string, { id: string }[]> }).store,
    })
    const mcp = createMockResearchEngine(db)
    const created = mcp.callTool("s", "create_session", {
      prompt: "PEDIDO DO USUÁRIO:\nAnalise 76ers x Cavaliers\n\nINSTRUÇÕES: …",
    })
    await vi.advanceTimersByTimeAsync(500)
    const id = ((await created).payload as { ccr: { id: string } }).ccr.id
    await vi.advanceTimersByTimeAsync(14000)
    const [info, events] = [
      mcp.callTool("s", "get_session", { session_id: id }),
      mcp.callTool("s", "list_events", { session_id: id }),
    ]
    await vi.advanceTimersByTimeAsync(500)
    expect(parseSession(await info).bucket).toBe("completed")
    const texts = parseTexts(await events)
    expect(texts).toHaveLength(4)
    expect(texts[3]).toMatch(/Demonstração/)
    expect(texts[3]).toMatch(/Cavaliers/)
    vi.useRealTimers()
  })
})
