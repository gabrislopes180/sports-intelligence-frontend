import { cn } from "@/shared/lib/utils"

function KpiGrid({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2",
        className
      )}
      {...props}
    />
  )
}

function Kpi({
  label,
  value,
  hint,
  valueClassName,
}: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  valueClassName?: string
}) {
  return (
    <div className="grid content-start gap-0.5 rounded-xl border bg-surface px-3 py-2.5">
      <div className="text-[.7rem] tracking-[.06em] text-muted-foreground uppercase">
        {label}
      </div>
      <div
        className={cn(
          "font-mono text-[1.3rem] [font-variant-numeric:tabular-nums]",
          valueClassName
        )}
      >
        {value}
      </div>
      {hint ? (
        <div className="text-[.76rem] text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  )
}

export { Kpi, KpiGrid }
