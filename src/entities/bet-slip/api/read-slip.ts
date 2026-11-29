/**
 * Leitura de prints pela capacidade `sample` (Claude, no plano do usuário).
 * Extrai só o que está visível; o formulário sempre pede confirmação antes de
 * gravar. Sem a capacidade, o preenchimento é manual.
 */
import { capabilities } from "@/shared/api"

import type { Slip } from "../model/types"

const PROMPT = `Você recebe prints de uma casa de apostas enviados pelo próprio apostador. Extraia SOMENTE o que está visível.
Responda apenas com um objeto JSON neste formato:
{"kind":"bet"|"market"|"other","bookmaker":string|null,"placed_at_text":string|null,"bet_type":"single"|"multiple"|null,"stake":number|null,"total_odds":number|null,"payout":number|null,"status":"pending"|"won"|"lost"|"void"|"cashout"|null,"hidden_legs":boolean,"selections":[{"event":string|null,"player":string|null,"team":string|null,"market_text":string|null,"side":"over"|"under"|"yes"|"no"|null,"line":number|null,"odds":number|null,"result_text":string|null}],"uncertain":[string]}
Regras: "bet" = boletim de aposta feita (tem valor apostado); "market" = tela de mercados/linhas sem aposta feita.
Use null para o que não aparece. Não calcule nada (não derive odd de pagamento, não some valores). "Acima" = over, "Abaixo" = under.
Números com vírgula viram ponto (1,85 -> 1.85; R$40,00 -> 40). hidden_legs = true se o print indicar pernas cortadas ou ocultas.
Liste em "uncertain" os campos que ficaram ilegíveis ou ambíguos.`

export async function canReadImages() {
  if (!capabilities.sample) return false
  try {
    return !!(await capabilities.sample.limits()).images
  } catch {
    return false
  }
}

export async function readSlip(images: Blob[]): Promise<Slip> {
  if (!capabilities.sample)
    throw new Error(
      "Leitura de imagens indisponível: preencha os campos manualmente."
    )
  const r = await capabilities.sample.json<Slip>(PROMPT, {
    images,
    modelTier: "default",
    cache: false,
  })
  if (!r || typeof r !== "object" || !Array.isArray((r as Slip).selections))
    throw new Error(
      "A leitura não devolveu um boletim reconhecível. Confira o print ou preencha manualmente."
    )
  return r
}
