import { readLocal, writeLocal } from "@/shared/lib/storage"

const KEY = "si.model"

/** Modelo escolhido para as próximas pesquisas neste aparelho ("" = padrão da conta). */
export const modelChoice = () => readLocal(KEY) ?? ""

export const saveModelChoice = (model: string) => writeLocal(KEY, model)

export const MODEL_OPTIONS = [
  { value: "", label: "Padrão da conta (atual: o mesmo do Claude Code)" },
  {
    value: "claude-sonnet-5-5",
    label:
      "Sonnet 5.5 — mais econômico (qualidade ainda não comparada neste projeto)",
  },
]
