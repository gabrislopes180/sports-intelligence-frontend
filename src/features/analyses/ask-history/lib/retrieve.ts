import { predictionStats, type Store } from "@/entities/records"
import { normalize } from "@/shared/lib/format"

const STOP = new Set(
  "qual quais foi foram nossa nosso nossas sobre analise analises analisamos de da do das dos e o a os as em na no para com que por ultima ultimo semana mercados recomendacoes erraram porque por que".split(
    " "
  )
)

/** Limite do contexto: só os registros mais relevantes. */
const MAX_CONTEXT = 30000

/** Seleciona registros reais relevantes para a pergunta (busca por termos, sem inventar nada). */
export function retrieve(store: Store, question: string) {
  const terms = normalize(question)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP.has(t))
  const score = (txt: string) =>
    terms.reduce((n, t) => n + (normalize(txt).includes(t) ? 1 : 0), 0)
  const items: { s: number; txt: string }[] = []
  for (const p of predictionStats(store, {}).rows) {
    const txt = `PREVISÃO ${p.id} | ${p.event_label} | ${p.event_date ?? ""} | ${p.player ?? ""} | ${p.market_label} ${p.side ?? ""} ${p.line ?? ""} | ${p.kind}${p.superseded_by ? " (versão substituída)" : ""} | fundamento: ${p.rationale} | resultado: ${p.result ? `${p.result.status} ${p.result.outcome ?? ""} real ${p.result.actual_value ?? p.result.actual_text ?? "?"}` : "sem resultado"} | taxa oficial: ${p.counts ? "conta" : p.exclusion}`
    items.push({ s: score(txt), txt })
  }
  for (const a of store.analyses.filter((x) => !x.is_test)) {
    const txt = `ANÁLISE ${a.id} | ${a.event.label} | v${a.version} | ${a.researched_at} | conclusões: ${a.conclusions} | relatório: ${a.report.slice(0, 2500)}`
    items.push({ s: score(txt), txt })
  }
  for (const e of store.line_evals.filter((x) => !x.is_test)) {
    const txt = `LINHA ${e.id} | ${e.event_label} | ${e.player ?? ""} ${e.market_label} ${e.side} ${e.line ?? ""} @${e.odds} | ${e.evaluated_at} | ${e.historical ?? ""}`
    items.push({ s: score(txt), txt })
  }
  for (const r of store.research.filter((x) => x.status === "done")) {
    const txt = `PESQUISA ${r.id} | ${r.created_at} | pedido: ${r.request} | relatório: ${(r.report ?? "").slice(0, 2500)}`
    items.push({ s: score(txt), txt })
  }
  // Apelidos (JSN, LeBron…) nem sempre aparecem no texto: sem correspondência, envia todos os registros (limitados).
  let hits = items.filter((i) => i.s > 0).sort((a, b) => b.s - a.s)
  if (!hits.length) hits = items
  let out = ""
  for (const h of hits) {
    if (out.length + h.txt.length > MAX_CONTEXT) break
    out += `${h.txt}\n`
  }
  return { context: out, n: hits.length }
}

export const askPrompt = (question: string, context: string) =>
  `Você responde perguntas sobre o histórico do Sports Intelligence usando APENAS os registros abaixo. Não use conhecimento externo, não invente números, datas ou resultados. Cite os IDs dos registros usados. Diferencie previsões verificáveis, hipóteses, versões substituídas e resultados. Se os registros não bastarem, diga exatamente o que falta. Responda em português, de forma curta e legível no celular.\n\nPERGUNTA: ${question}\n\nREGISTROS:\n${context}`
