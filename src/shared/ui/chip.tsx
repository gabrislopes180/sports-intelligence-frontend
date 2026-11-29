import { cn } from "@/shared/lib/utils"

export type Tone = "" | "pos" | "neg" | "warn"

const TONES: Record<Tone, string> = {
  "": "border-line text-muted-foreground",
  pos: "border-current text-pos",
  neg: "border-current text-neg",
  warn: "border-current text-warn",
}

function Chip({
  tone = "",
  className,
  ...props
}: React.ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      data-slot="chip"
      className={cn(
        "inline-block rounded-full border px-[9px] py-0.5 text-[.72rem] font-medium whitespace-nowrap",
        TONES[tone],
        className
      )}
      {...props}
    />
  )
}

/** Classe de cor do texto para valores com sinal (lucro, ROI). */
function toneClass(tone: Tone) {
  return tone === "pos"
    ? "text-pos"
    : tone === "neg"
      ? "text-neg"
      : tone === "warn"
        ? "text-warn"
        : ""
}

export { Chip, toneClass }
