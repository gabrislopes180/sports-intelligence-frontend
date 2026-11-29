/**
 * Motor de pesquisa: sessões do Claude Code abertas pelo conector oficial
 * "Claude Code Remote". Rodam no plano do usuário, no ambiente com acesso às
 * fontes esportivas, no repositório do projeto — com o CLAUDE.md e a metodologia carregados.
 */
import { capabilities, type CallResult, type WatchEvent } from "@/shared/api"
import { ENGINE } from "@/shared/config/app"

import { parseSession, parseTexts, sessionIdFrom } from "../lib/parse"

const need = () => {
  if (!capabilities.mcp)
    throw new Error(
      `O conector ${ENGINE.server} não está disponível nesta visualização.`
    )
  return capabilities.mcp
}

export const engineAvailable = () => !!capabilities.mcp

export async function startSession(
  prompt: string,
  title: string,
  model?: string
): Promise<string> {
  const mcp = need()
  const input: Record<string, unknown> = {
    prompt,
    title,
    environment_id: ENGINE.environmentId,
    source_url: ENGINE.repository,
    source_revision: ENGINE.branch,
    permission_mode: "auto",
    tags: ["sports-intelligence-app"],
  }
  if (model) input.model = model
  let res: CallResult
  try {
    res = await mcp.callTool(ENGINE.server, "create_session", input, {
      cache: false,
    })
  } catch (e) {
    // Uma única tentativa sem modo de permissão explícito, caso o modo seja recusado.
    if (!/permission/i.test(String((e as { message?: string })?.message ?? "")))
      throw e
    const rest = { ...input }
    delete rest.permission_mode
    res = await mcp.callTool(ENGINE.server, "create_session", rest, {
      cache: false,
    })
  }
  return sessionIdFrom(res)
}

export async function sendMessage(sessionId: string, message: string) {
  await need().callTool(
    ENGINE.server,
    "send_message",
    { session_id: sessionId, message },
    { cache: false }
  )
}

export async function getSession(sessionId: string) {
  return parseSession(
    await need().callTool(
      ENGINE.server,
      "get_session",
      { session_id: sessionId },
      { cache: false }
    )
  )
}

export async function getTexts(sessionId: string) {
  return parseTexts(
    await need().callTool(
      ENGINE.server,
      "list_events",
      { session_id: sessionId, kinds: ["assistant"], limit: 100 },
      { cache: false }
    )
  )
}

/** Acompanhamento oficial da sessão (~30 s); devolve a função que o encerra. */
export function watchSession(sessionId: string, h: (e: WatchEvent) => void) {
  return need().watchTool(
    ENGINE.server,
    "get_session",
    { session_id: sessionId },
    h,
    { refetchInterval: 30000 }
  )
}

/** Link para abrir a sessão no Claude (vazio quando não há sessões reais). */
export const sessionLink = (id: string) =>
  ENGINE.sessionUrlBase ? `${ENGINE.sessionUrlBase}${id}` : ""
