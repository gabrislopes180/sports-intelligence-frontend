"use client"

import { useState } from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { day, signed, tone } from "@/shared/lib/format"
import { Meta } from "@/shared/ui/layout"
import { toneClass } from "@/shared/ui/chip"

export type CurvePoint = {
  id: string
  date: string
  profit: number
  acc: number
}

function niceStep(raw: number) {
  if (raw <= 0) return 10
  const p = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p
}

// O original desenha num viewBox de 640 px que escala com a tela: ~13 px na largura do app.
const AXIS = {
  fill: "var(--muted-foreground)",
  fontFamily: "var(--font-mono)",
  fontSize: 13,
}

/** Datas do eixo X: a primeira e a última ficam ancoradas dentro do gráfico. */
function DateTick({
  x,
  y,
  payload,
  last,
  points,
}: {
  x?: number
  y?: number
  payload?: { value: number }
  last: number
  points: CurvePoint[]
}) {
  const i = payload?.value ?? 0
  return (
    <text
      x={x}
      y={(y ?? 0) + 14}
      {...AXIS}
      textAnchor={i === 0 ? "start" : i === last ? "end" : "middle"}
    >
      {day(points[i]?.date)}
    </text>
  )
}

/** Resultado acumulado (R$) das apostas confirmadas e resolvidas, em ordem de data. */
export function ProfitCurve({ points }: { points: CurvePoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  if (points.length < 2) return <Meta>Poucos registros para a curva.</Meta>

  const vals = points.map((p) => p.acc)
  let lo = Math.min(0, ...vals)
  let hi = Math.max(0, ...vals)
  const step = niceStep((hi - lo) / 4)
  lo = Math.floor(lo / step) * step
  hi = Math.ceil(hi / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + 1e-9; v += step)
    ticks.push(Math.round(v * 100) / 100)
  const last = points.length - 1
  const data = points.map((p, i) => ({ ...p, i }))
  const tip = active !== null ? points[active] : null

  return (
    <figure className="relative mt-1 rounded-xl border bg-surface p-2.5">
      <figcaption className="mb-1.5 text-[.8rem] text-muted-foreground">
        Resultado acumulado (R$) — apostas confirmadas e resolvidas, em ordem de
        data
      </figcaption>
      <div className="max-w-full overflow-x-auto">
        <div
          className="min-w-[360px] touch-pan-y"
          role="img"
          aria-label={`Resultado acumulado: ${signed(points[last].acc)} em ${points.length} apostas`}
        >
          <ResponsiveContainer width="100%" aspect={640 / 220}>
            <AreaChart
              data={data}
              margin={{ top: 14, right: 12, bottom: 0, left: 0 }}
              onMouseMove={(s) =>
                setActive(
                  s.activeTooltipIndex != null
                    ? Number(s.activeTooltipIndex)
                    : null
                )
              }
              onMouseLeave={() => setActive(null)}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--line)"
                strokeDasharray=""
              />
              <XAxis
                dataKey="i"
                type="number"
                domain={[0, last]}
                ticks={[0, Math.floor(last / 2), last]}
                tick={<DateTick last={last} points={points} />}
                axisLine={false}
                tickLine={false}
                height={34}
              />
              <YAxis
                domain={[lo, hi]}
                ticks={ticks}
                tickFormatter={(v: number) => v.toLocaleString("pt-BR")}
                tick={AXIS}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <ReferenceLine
                y={0}
                stroke="var(--muted-foreground)"
                strokeDasharray="3 3"
              />
              <Tooltip
                content={() => null}
                cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
                isAnimationActive={false}
              />
              <Area
                type="linear"
                dataKey="acc"
                stroke="var(--primary)"
                strokeWidth={2}
                strokeLinejoin="round"
                fill="var(--primary)"
                fillOpacity={0.12}
                baseValue={0}
                isAnimationActive={false}
                activeDot={false}
              />
              <ReferenceDot
                x={last}
                y={points[last].acc}
                r={4.5}
                fill="var(--primary)"
                stroke="var(--surface)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      {tip ? (
        <div className="pointer-events-none absolute top-[34px] right-3.5 grid gap-0.5 rounded-lg border bg-raised px-[9px] py-1.5">
          <div className="text-[.82rem] text-muted-foreground">
            {day(tip.date)} · {tip.id}
          </div>
          <div className="font-mono text-[.8rem]">
            aposta {signed(tip.profit)}
          </div>
          <div className={`font-mono text-[.8rem] ${toneClass(tone(tip.acc))}`}>
            acumulado {signed(tip.acc)}
          </div>
        </div>
      ) : null}
    </figure>
  )
}
