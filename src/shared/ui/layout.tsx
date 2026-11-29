/** Blocos de layout e tipografia das telas (painéis, fichas, textos de apoio). */
import { cn } from "@/shared/lib/utils"

function Pane({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("grid min-w-0 gap-2.5 [&>*]:min-w-0", className)}
      {...props}
    />
  )
}

function PaneHeader({
  title,
  children,
}: {
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <h2 className="m-0 font-display text-[1.45rem] font-semibold tracking-[.02em] text-balance uppercase">
        {title}
      </h2>
      {children}
    </div>
  )
}

/** Superfície destacada (formulários, confirmações, conversas). */
function Sheet({
  render: Tag = "div",
  className,
  ...props
}: React.ComponentProps<"div"> & { render?: "div" | "form" | "article" }) {
  const Component = Tag as "div"
  return (
    <Component
      className={cn(
        "grid min-w-0 gap-2.5 rounded-xl border bg-surface p-3",
        className
      )}
      {...props}
    />
  )
}

function SubTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      className={cn("mt-[18px] mb-2 text-[.95rem] font-semibold", className)}
      {...props}
    />
  )
}

function SectionTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return <h3 className={cn("section-title", className)} {...props} />
}

/** Texto de apoio em cinza. */
function Meta({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn("m-0 text-[.82rem] text-muted-foreground", className)}
      {...props}
    />
  )
}

/** Título curto de um item de lista. */
function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("font-semibold", className)} {...props} />
}

/** Linha de apoio de um item de lista (aceita conteúdo de bloco). */
function ItemMeta({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "text-[.82rem] [overflow-wrap:anywhere] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

/** Aviso em âmbar. */
function Note({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("m-0 text-[.85rem] text-warn", className)} {...props} />
  )
}

function Row({
  wrap,
  space,
  className,
  ...props
}: React.ComponentProps<"div"> & { wrap?: boolean; space?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 [&>input]:min-w-0 [&>input]:flex-1",
        wrap && "flex-wrap",
        space && "justify-between",
        className
      )}
      {...props}
    />
  )
}

function Grid2({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("grid grid-cols-2 gap-2 [&>*]:min-w-0", className)}
      {...props}
    />
  )
}

/** Rótulo empilhado sobre o campo. */
function FieldLabel({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn(
        "grid min-w-0 gap-1 text-[.8rem] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function CheckLabel({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      className={cn(
        "flex items-center gap-2 text-[.88rem] text-ink [&>input]:w-auto",
        className
      )}
      {...props}
    />
  )
}

/** Pares rótulo/valor em duas colunas. */
function Facts({ items }: { items: [string, React.ReactNode, string?][] }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2">
      {items.map(([label, value, cls]) => (
        <div key={label}>
          <dt className="text-[.7rem] tracking-[.05em] text-muted-foreground uppercase">
            {label}
          </dt>
          <dd className={cn("m-0 [overflow-wrap:anywhere]", cls)}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function MiniList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "m-0 grid list-disc gap-1 pl-[18px] [&>li]:[overflow-wrap:anywhere]",
        className
      )}
      {...props}
    />
  )
}

function TableWrap({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div className={cn("max-w-full overflow-x-auto", className)} {...props} />
  )
}

function Mono({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "font-mono text-[.8rem] [font-variant-numeric:tabular-nums]",
        className
      )}
      {...props}
    />
  )
}

/** Miniaturas de imagens anexadas. */
function Thumbs({
  images,
  alt,
  link = true,
}: {
  images: string[]
  alt: string
  link?: boolean
}) {
  if (!images.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {images.map((src, i) => {
        const img = (
          // eslint-disable-next-line @next/next/no-img-element -- URLs locais (blob:), sem otimização possível
          <img
            src={src}
            alt={alt}
            className="h-[120px] w-[88px] rounded-lg border object-cover"
          />
        )
        return link ? (
          <a key={i} href={src} target="_blank" rel="noopener">
            {img}
          </a>
        ) : (
          <span key={i}>{img}</span>
        )
      })}
    </div>
  )
}

export {
  CheckLabel,
  Facts,
  FieldLabel,
  Grid2,
  ItemMeta,
  ItemTitle,
  Meta,
  MiniList,
  Mono,
  Note,
  Pane,
  PaneHeader,
  Row,
  SectionTitle,
  Sheet,
  SubTitle,
  TableWrap,
  Thumbs,
}
