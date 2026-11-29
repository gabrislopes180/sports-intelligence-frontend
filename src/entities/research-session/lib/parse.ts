/** Leitura das respostas do conector (formatos reais observados em 05/11/2026). */
import type { CallResult } from "@/shared/api"

import type { SessionInfo, Usage } from "../model/types"

export function body(res: CallResult): unknown {
  let p = res.payload
  if (p === undefined) {
    const t = res.content?.find((c) => c.type === "text")?.text
    try {
      p = t ? JSON.parse(t) : undefined
    } catch {
      p = t
    }
  }
  if (p && typeof p === "object" && "ccr" in (p as Record<string, unknown>))
    p = (p as Record<string, unknown>).ccr
  return p
}

/** Id da sessão criada (nunca o da sessão-mãe). */
export function sessionIdFrom(res: CallResult): string {
  const b = body(res) as Record<string, unknown> | string | undefined
  // Formato real observado: {ccr: {id: "session_…", parent_session_id: …, status_bucket: …}}.
  const direct =
    b && typeof b === "object"
      ? (b.id ?? (b.session as Record<string, unknown> | undefined)?.id)
      : null
  if (typeof direct === "string" && direct.startsWith("session_")) return direct
  const s = typeof b === "string" ? b : JSON.stringify(b)
  const m = s
    .replace(/"parent_session_id"\s*:\s*"[^"]*"/g, "")
    .match(/session_[A-Za-z0-9]{8,}/)
  if (!m)
    throw new Error(
      `A sessão foi pedida, mas a resposta não trouxe o id: ${s.slice(0, 160)}`
    )
  return m[0]
}

/* eslint-disable @typescript-eslint/no-explicit-any -- resposta livre do conector */
export function parseSession(res: CallResult): SessionInfo {
  const b = body(res) as Record<string, any> | undefined
  const md = b?.external_metadata ?? {}
  const u = md.usage
  const n = (x: unknown) =>
    typeof x === "number" && Number.isFinite(x) ? x : 0
  const usage: Usage | null = u
    ? {
        input_tokens: n(u.input_tokens),
        output_tokens: n(u.output_tokens),
        cache_read_tokens: n(u.cache_read_tokens),
        cache_write_tokens: n(u.cache_write_tokens),
        context_tokens:
          typeof md.context_usage?.used_tokens === "number"
            ? md.context_usage.used_tokens
            : null,
        model: md.last_served_model ?? b?.session_context?.model ?? null,
        rate_limit: md.rate_limit_info
          ? {
              type: md.rate_limit_info.rateLimitType ?? null,
              status: md.rate_limit_info.status ?? null,
              resets_at: md.rate_limit_info.resetsAt ?? null,
            }
          : null,
      }
    : null
  return {
    bucket: String(b?.status_bucket ?? "")
      .replace("SESSION_STATUS_BUCKET_", "")
      .toLowerCase(),
    status: String(b?.session_status ?? b?.status ?? ""),
    title: b?.title as string | undefined,
    usage,
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Textos do assistente, em ordem, a partir dos eventos da sessão. */
export function parseTexts(res: CallResult): string[] {
  const b = body(res) as { data?: unknown[] } | undefined
  const out: string[] = []
  for (const ev of b?.data ?? []) {
    const e = ev as Record<string, Record<string, unknown>>
    const a = e.assistant
    if (!a) continue
    const msg = ((
      a.internal_anthropic_catchall as Record<string, unknown> | undefined
    )?.message ?? a.message) as
      { content?: { type: string; text?: string }[] } | undefined
    for (const c of msg?.content ?? [])
      if (c.type === "text" && c.text?.trim()) out.push(c.text)
  }
  return out
}

export const isFinished = (s: SessionInfo) =>
  ["completed", "review_ready", "failed"].includes(s.bucket)
