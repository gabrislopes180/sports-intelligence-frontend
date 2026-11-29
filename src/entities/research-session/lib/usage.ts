/** Consumo do plano informado pela sessão (tokens e estado do limite). */
import { day, int } from "@/shared/lib/format"

import type { Usage } from "../model/types"

type UsageLike = Pick<
  Usage,
  | "input_tokens"
  | "output_tokens"
  | "cache_read_tokens"
  | "cache_write_tokens"
  | "context_tokens"
  | "model"
  | "rate_limit"
>

const RL: Record<string, string> = {
  allowed: "dentro do limite",
  allowed_warning: "perto do limite",
  rejected: "limite atingido",
}
const RLT: Record<string, string> = {
  five_hour: "limite de 5 horas",
  seven_day: "limite semanal",
}

export function usageLine(u: UsageLike | null | undefined) {
  if (!u) return ""
  const rl = u.rate_limit?.status
    ? ` · ${RLT[u.rate_limit.type ?? ""] ?? "limite"}: ${RL[u.rate_limit.status] ?? u.rate_limit.status}`
    : ""
  return `Saída ${int(u.output_tokens)} tokens · entrada ${int(u.input_tokens)} · cache lido ${int(u.cache_read_tokens)} · cache gravado ${int(u.cache_write_tokens)} · contexto final ${int(u.context_tokens)}${u.model ? ` · ${u.model}` : ""}${rl}`
}

/** "Última leitura do serviço (…): limite de 5 horas dentro do limite." */
export function rateLimitLine(
  u:
    | { measured_at: string; rate_limit: UsageLike["rate_limit"] }
    | null
    | undefined
) {
  if (!u?.rate_limit?.status) return ""
  return `Última leitura do serviço (${day(u.measured_at, true)}): ${RLT[u.rate_limit.type ?? ""] ?? "limite"} ${RL[u.rate_limit.status] ?? u.rate_limit.status}.`
}

/** Estado da sessão → rótulo e tom do selo. */
export const BUCKET: Record<string, [string, "warn" | "pos" | "neg"]> = {
  working: ["pesquisando", "warn"],
  blocked: ["aguardando você", "warn"],
  review_ready: ["concluída", "pos"],
  completed: ["concluída", "pos"],
  failed: ["falhou", "neg"],
}
