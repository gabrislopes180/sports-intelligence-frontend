/** Formatadores pt-BR (moeda, percentuais, datas em Brasília) e leitura de números digitados. */
import type { Tone } from "@/shared/ui/chip"

type Num = number | null | undefined

export const brl = (v: Num) =>
  v === null || v === undefined || Number.isNaN(v)
    ? "—"
    : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

export const signed = (v: Num) =>
  v === null || v === undefined ? "—" : `${v > 0 ? "+" : ""}${brl(v)}`

export const pct = (v: Num) =>
  v === null || v === undefined
    ? "—"
    : `${(v * 100).toFixed(1).replace(".", ",")}%`

/** Percentual com sinal (CLV). */
export const signedPct = (v: Num) =>
  v === null || v === undefined
    ? "—"
    : `${v > 0 ? "+" : ""}${(v * 100).toFixed(1).replace(".", ",")}%`

export const num2 = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === ""
    ? "—"
    : Number(v).toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })

export const int = (n: Num) =>
  n === null || n === undefined ? "—" : n.toLocaleString("pt-BR")

export const tone = (v: Num): Tone =>
  v === null || v === undefined || v === 0 ? "" : v > 0 ? "pos" : "neg"

/** Data (e hora, opcional) no fuso de Brasília. Datas AAAA-MM-DD são lidas ao meio-dia UTC. */
export function day(iso: string | null | undefined, withTime = false) {
  if (!iso) return "—"
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso)
  if (Number.isNaN(d.getTime())) return "—"
  const o: Intl.DateTimeFormatOptions = {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  }
  if (withTime) Object.assign(o, { hour: "2-digit", minute: "2-digit" })
  return d.toLocaleString("pt-BR", o)
}

/** Número digitado no padrão brasileiro ("R$ 1.234,50", "1,85") ou com ponto. NaN se inválido. */
export function toNum(s: string) {
  let t = String(s).replace(/R\$|\s/g, "")
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".")
  const v = t === "" ? NaN : Number(t)
  return Number.isFinite(v) ? v : NaN
}

/** Texto sem acentos e em minúsculas, para buscas. */
export const normalize = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()

/** Agora no formato do campo datetime-local (hora local). */
export function nowLocalInput() {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}
