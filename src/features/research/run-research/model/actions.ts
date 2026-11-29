/**
 * Assistente de Pesquisa: cada pedido abre (ou continua) uma sessão do motor,
 * que pesquisa com a metodologia do projeto. Acompanha a sessão, guarda o
 * relatório e o consumo informado pela própria sessão.
 */
import type { QueryClient } from "@tanstack/react-query"

import {
  commitWrites,
  prepareResearchCreate,
  prepareResearchUpdate,
  readRecords,
  type Research,
} from "@/entities/records"
import {
  continuePrompt,
  getSession,
  getTexts,
  isFinished,
  modelChoice,
  researchPrompt,
  sendMessage,
  startSession,
  useLiveSessions,
} from "@/entities/research-session"
import { capabilities, errorCode } from "@/shared/api"
import { notify } from "@/shared/ui/notice"

import { useResearchUi } from "./store"

const FIRST_CHECK_MS = 15000

const records = (qc: QueryClient) => {
  const s = readRecords(qc)
  if (!s) throw new Error("Banco ainda não carregado.")
  return s
}

/** Lê a sessão; concluída, guarda a última mensagem como relatório e o consumo (uma vez). */
export async function refreshResearch(qc: QueryClient, id: string) {
  const r = records(qc).research.find((x) => x.id === id)
  if (!r?.session_id || !capabilities.mcp) return
  const { patch } = useLiveSessions.getState()
  try {
    const [info, texts] = await Promise.all([
      getSession(r.session_id),
      getTexts(r.session_id),
    ])
    patch(id, { info, texts, at: Date.now(), err: undefined })
    // Em continuação, a sessão pode ainda mostrar o turno anterior como concluído: só aceita um texto novo.
    const prevReport = r.reused_from
      ? records(qc)
          .research.find((x) => x.id === r.reused_from)
          ?.report?.trim()
      : null
    const fresh =
      texts.length > 0 &&
      (!prevReport || texts[texts.length - 1].trim() !== prevReport)
    const current = records(qc).research.find((x) => x.id === id)
    if (isFinished(info) && current?.status !== "done" && fresh) {
      const usage = info.usage
        ? { ...info.usage, measured_at: new Date().toISOString() }
        : null
      const p = prepareResearchUpdate(records(qc), id, {
        status: info.bucket === "failed" ? "failed" : "done",
        report: texts[texts.length - 1],
        finished_at: new Date().toISOString(),
        error: info.bucket === "failed" ? "A sessão terminou com erro." : null,
        usage,
      })
      await commitWrites(qc, p.writes)
    }
  } catch (e) {
    patch(id, {
      err: `Não consegui ler a sessão agora (${errorCode(e)}).`,
    })
  }
}

async function uploadAll(files: File[]) {
  if (files.length && !capabilities.assets)
    throw new Error(
      "Envio de imagens indisponível nesta visualização. Descreva as linhas no texto."
    )
  return files.length
    ? Promise.all(files.map((f) => capabilities.assets!.upload(f)))
    : []
}

/** Abre uma sessão nova para o pedido. */
export async function startResearch(qc: QueryClient, text: string) {
  const ui = useResearchUi
  ui.setState({ busy: true })
  let id: string | null = null
  try {
    const up = await uploadAll(ui.getState().pendingFiles)
    const p = prepareResearchCreate(
      text,
      up.map((u) => u.id)
    )
    id = p.ids.research![0]
    await commitWrites(qc, p.writes)
    ui.setState({ openId: id })
    const sid = await startSession(
      researchPrompt(
        id,
        text,
        up.map((u) => u.id)
      ),
      `SI app: ${text.slice(0, 60)}`,
      modelChoice() || undefined
    )
    await commitWrites(
      qc,
      prepareResearchUpdate(records(qc), id, {
        status: "running",
        session_id: sid,
      }).writes
    )
    ui.setState({ pendingFiles: [], draft: "" })
    notify("Pesquisa iniciada. Acompanhe aqui.")
    const rid = id
    setTimeout(() => refreshResearch(qc, rid), FIRST_CHECK_MS)
  } catch (err) {
    const msg =
      errorCode(err) === "not_granted"
        ? "Você não autorizou o conector nesta página."
        : (err as Error).message
    notify(`A pesquisa não foi iniciada. ${msg}`, "err")
    if (id && records(qc).research.some((r) => r.id === id))
      await commitWrites(
        qc,
        prepareResearchUpdate(records(qc), id, {
          status: "failed",
          error: msg,
        }).writes
      ).catch(() => {})
  }
  ui.setState({ busy: false })
}

/** Continua uma sessão existente com um pedido novo (reaproveita contexto e dados já coletados). */
export async function continueResearch(
  qc: QueryClient,
  prev: Research,
  text: string,
  files: File[]
) {
  const ui = useResearchUi
  ui.setState({ busy: true })
  try {
    const up = await uploadAll(files)
    const p = prepareResearchCreate(
      text,
      up.map((u) => u.id)
    )
    const id = p.ids.research![0]
    await commitWrites(qc, p.writes)
    await sendMessage(
      prev.session_id!,
      continuePrompt(
        id,
        text,
        up.map((u) => u.id)
      )
    )
    await commitWrites(
      qc,
      prepareResearchUpdate(records(qc), id, {
        status: "running",
        session_id: prev.session_id,
        reused_from: prev.id,
      }).writes
    )
    ui.setState({ openId: id, draft: "" })
    notify("Enviado na mesma sessão.")
    setTimeout(() => refreshResearch(qc, id), FIRST_CHECK_MS)
  } catch (err) {
    notify(`Não enviado (${errorCode(err)}).`, "err")
  }
  ui.setState({ busy: false })
}

/** Ao abrir o app: confere pesquisas que terminaram enquanto ele estava fechado. */
export async function reconcileResearch(qc: QueryClient) {
  if (!capabilities.mcp) return
  for (const r of records(qc).research.filter(
    (x) => x.status === "running" && x.session_id
  ))
    await refreshResearch(qc, r.id)
}
