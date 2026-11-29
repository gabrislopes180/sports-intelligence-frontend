/**
 * Motor de pesquisa simulado (no lugar das sessões do Claude Code): cada sessão
 * segue um roteiro de mensagens no tempo e termina com um relatório real já
 * salvo no banco. As sessões ficam no localStorage, então continuam após recarregar.
 */
import type { CallResult, LocalDocumentDb, Mcp } from "@/shared/api"
import { normalize } from "@/shared/lib/format"
import { readLocal, removeLocal, writeLocal } from "@/shared/lib/storage"

type Step = { at: number; text: string }
type Sess = { id: string; started: number; texts: Step[] }

const KEY = "si.mock-sessions.v1"
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const label = (a: Record<string, unknown> | undefined) =>
  String((a?.event as { label?: string } | undefined)?.label ?? "")

export function createMockResearchEngine(db: LocalDocumentDb): Mcp & {
  clear(): void
} {
  const sessions = new Map<string, Sess>()
  try {
    for (const s of JSON.parse(readLocal(KEY) ?? "[]") as Sess[])
      sessions.set(s.id, s)
  } catch {
    // sessões salvas ilegíveis: começa sem nenhuma
  }
  const persist = () => writeLocal(KEY, JSON.stringify([...sessions.values()]))

  const realReports = () =>
    db
      .peek("research")
      .map((r) => String(r.report ?? ""))
      .filter(Boolean)

  /** Análise real salva cujo jogo combina com o pedido (por nome de time); senão, a mais recente. */
  const realAnalysis = (ask = "") => {
    const all = db
      .peek("analyses")
      .sort((a, b) =>
        String(b.researched_at).localeCompare(String(a.researched_at))
      )
    const words = normalize(ask)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 3)
    return (
      all.find((a) => words.some((w) => normalize(label(a)).includes(w))) ??
      all[0]
    )
  }

  function script(prompt: string, first: boolean): Step[] {
    const ask = (prompt.split("PEDIDO DO USUÁRIO:\n")[1] ?? prompt)
      .split("\n\nINSTRUÇÕES")[0]
      .trim()
    const all = db.peek("analyses")
    const a = realAnalysis(ask)
    const matched =
      !!a &&
      normalize(ask)
        .split(/[^a-z0-9]+/)
        .some((w) => w.length > 3 && normalize(label(a)).includes(w))
    const useAnalysis = !first || (matched && all.length > 0)
    const example = useAnalysis
      ? String(a?.report ?? "")
      : (realReports()[0] ?? "")
    const games = [...new Set(all.map(label))].join(" · ")
    const intro = `> **Demonstração:** a pesquisa não roda de verdade aqui. Abaixo, um **relatório real** já produzido pelo sistema${useAnalysis ? ` (análise de ${label(a)})` : ""}, como exemplo do que você receberia para o pedido “${ask.slice(0, 120)}”. Jogos com análise real salva: ${games}.\n\n`
    return [
      {
        at: 2500,
        text: "Confirmando jogo, horário (Brasília) e elenco atual pela ESPN…",
      },
      {
        at: 6000,
        text: "Coletando dados primários por código: box scores jogo a jogo, defesa por posição e contexto do confronto (ritmo, eficiência, rebote)…",
      },
      {
        at: 10000,
        text: "Verificando lesões e escalações; montando argumentos a favor e contra e as limitações…",
      },
      { at: 13000, text: intro + example },
    ]
  }

  const sessPayload = (s: Sess): CallResult => {
    const done = Date.now() - s.started >= s.texts[s.texts.length - 1].at
    return {
      payload: {
        ccr: {
          id: s.id,
          status_bucket: done
            ? "SESSION_STATUS_BUCKET_COMPLETED"
            : "SESSION_STATUS_BUCKET_WORKING",
          session_status: done
            ? "SESSION_STATUS_IDLE"
            : "SESSION_STATUS_RUNNING",
          title: "Pesquisa (demonstração)",
          external_metadata: done
            ? {
                usage: {
                  input_tokens: 8,
                  output_tokens: 3618,
                  cache_read_tokens: 370826,
                  cache_write_tokens: 47011,
                },
                context_usage: { used_tokens: 107769 },
                last_served_model: "exemplo",
                rate_limit_info: {
                  rateLimitType: "five_hour",
                  status: "allowed",
                  resetsAt: null,
                },
              }
            : {},
        },
      },
    }
  }

  const fail = (message: string) =>
    Object.assign(new Error(message), { code: "tool_error" })

  const engine = {
    async callTool(_server: string, tool: string, input?: unknown) {
      const i = (input ?? {}) as Record<string, string>
      await wait(400)
      if (tool === "create_session") {
        const id = `session_DEMO${Math.random().toString(36).slice(2, 10)}`
        sessions.set(id, {
          id,
          started: Date.now(),
          texts: script(i.prompt ?? "", true),
        })
        persist()
        return {
          payload: {
            ccr: { id, status_bucket: "SESSION_STATUS_BUCKET_WORKING" },
          },
        }
      }
      const s = sessions.get(i.session_id ?? "")
      if (!s) throw fail("Sessão de demonstração não encontrada.")
      if (tool === "send_message") {
        const elapsed = Date.now() - s.started
        s.texts = [
          ...s.texts.filter((t) => t.at <= elapsed),
          ...script(i.message ?? "", false).map((t) => ({
            ...t,
            at: t.at + elapsed,
          })),
        ]
        persist()
        return { payload: { ok: true } }
      }
      if (tool === "get_session") return sessPayload(s)
      if (tool === "list_events") {
        const el = Date.now() - s.started
        return {
          payload: {
            ccr: {
              data: s.texts
                .filter((t) => t.at <= el)
                .map((t) => ({
                  assistant: {
                    message: { content: [{ type: "text", text: t.text }] },
                  },
                })),
            },
          },
        }
      }
      throw fail(`Ferramenta ${tool} não existe na demonstração.`)
    },
    watchTool(
      server: string,
      tool: string,
      input: unknown,
      h: Parameters<Mcp["watchTool"]>[3]
    ) {
      const t = setInterval(
        () =>
          engine.callTool(server, tool, input).then(
            (result) => h({ type: "data", result }),
            () => h({ type: "error", error: { code: "tool_error" } })
          ),
        4000
      )
      return () => clearInterval(t)
    },
    clear() {
      sessions.clear()
      removeLocal(KEY)
    },
  }
  return engine
}
