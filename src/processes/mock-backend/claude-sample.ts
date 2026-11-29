/**
 * Claude simulado: leitura de print devolve um boletim de exemplo e a pergunta
 * ao histórico devolve os registros que seriam usados, com texto em fluxo.
 */
import type { Sample } from "@/shared/api"

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const EXAMPLE_SLIP = {
  kind: "bet",
  bookmaker: "Casa A",
  placed_at_text: null,
  bet_type: "multiple",
  stake: 30,
  total_odds: 3.4,
  payout: null,
  status: "pending",
  hidden_legs: false,
  selections: [
    {
      event: "Denver Nuggets x Phoenix Suns",
      player: "Nikola Jokic",
      team: "Denver Nuggets",
      market_text: "Assistências",
      side: "over",
      line: 9.5,
      odds: 1.85,
      result_text: null,
    },
    {
      event: "Denver Nuggets x Phoenix Suns",
      player: "Devin Booker",
      team: "Phoenix Suns",
      market_text: "Pontos",
      side: "over",
      line: 26.5,
      odds: 1.84,
      result_text: null,
    },
  ],
  uncertain: [
    "Demonstração: leitura simulada. Na versão real, o Claude extrai do print só o que está visível.",
  ],
}

export function createMockSample(): Sample {
  return Object.assign(
    async (input: unknown, o?: Record<string, unknown>) => {
      const s = typeof input === "string" ? input : JSON.stringify(input)
      const q = s.match(/PERGUNTA: (.*)/)?.[1] ?? ""
      const recs = (s.split("REGISTROS:\n")[1] ?? "")
        .split("\n")
        .filter(Boolean)
      const ids = recs
        .slice(0, 6)
        .map((r) => `- ${r.split(" | ").slice(0, 3).join(" · ").slice(0, 140)}`)
      const text = `**Demonstração** — na versão real, o Claude responde à pergunta usando **somente** os registros guardados que combinam com ela e cita os IDs.\n\nPergunta: ${q}\n\nRegistros que seriam usados (${recs.length}):\n${ids.join("\n")}${recs.length > 6 ? `\n- … e mais ${recs.length - 6}` : ""}`
      let shown = ""
      const onText = o?.onText as ((x: { text: string }) => void) | undefined
      for (const w of text.split(" ")) {
        shown += (shown ? " " : "") + w
        onText?.({ text: shown })
        await wait(8)
      }
      return { text }
    },
    {
      async json<T>() {
        await wait(1500)
        return JSON.parse(JSON.stringify(EXAMPLE_SLIP)) as T
      },
      async limits() {
        return { images: { maxCount: 5 } }
      },
    }
  ) as Sample
}
