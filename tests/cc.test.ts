/** Leitura das respostas do conector Claude Code Remote, com os formatos reais observados em 05/11/2026. */
import { describe, expect, it } from "vitest"
import { capabilities as caps } from "@/shared/api"
import { startSession } from "@/entities/research-session/api/client"
import { parseSession, parseTexts } from "@/entities/research-session/lib/parse"

const created = {
  ccr: {
    id: "session_01DzGxKZEsu98DV63Pgo2qpY",
    session_status: "SESSION_STATUS_PENDING",
    parent_session_id: "session_01DzGxKW96JjJM5qp9eTRJns",
    status_bucket: "SESSION_STATUS_BUCKET_WORKING",
  },
}

describe("conector Claude Code Remote", () => {
  it("pega o id da sessão criada, não o da sessão-mãe", async () => {
    caps.mcp = {
      callTool: async () => ({ payload: created }),
      watchTool: () => () => {},
    }
    expect(await startSession("p", "t")).toBe(
      "session_01DzGxKZEsu98DV63Pgo2qpY"
    )
    caps.mcp = {
      callTool: async () => ({
        content: [{ type: "text", text: JSON.stringify(created) }],
      }),
      watchTool: () => () => {},
    }
    expect(await startSession("p", "t")).toBe(
      "session_01DzGxKZEsu98DV63Pgo2qpY"
    )
  })
  it("lê o estado e os textos do assistente", () => {
    expect(
      parseSession({
        payload: {
          ccr: {
            status_bucket: "SESSION_STATUS_BUCKET_COMPLETED",
            session_status: "SESSION_STATUS_IDLE",
          },
        },
      }).bucket
    ).toBe("completed")
    const ev = {
      ccr: {
        data: [
          {
            assistant: {
              internal_anthropic_catchall: {
                message: { content: [{ type: "thinking", thinking: "" }] },
              },
            },
          },
          {
            assistant: {
              internal_anthropic_catchall: {
                message: { content: [{ type: "text", text: "Relatório" }] },
              },
            },
          },
        ],
      },
    }
    expect(parseTexts({ payload: ev })).toEqual(["Relatório"])
  })
})
