/**
 * Listas em cartão do app: itens expansíveis (apostas, análises, pesquisas)
 * e linhas simples (seleções, previsões, estado do sistema).
 */
import { cn } from "@/shared/lib/utils"

function RecordList({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn(
        "m-0 grid list-none overflow-hidden rounded-xl border bg-surface p-0",
        className
      )}
      {...props}
    />
  )
}

function RecordItem({
  open = false,
  className,
  ...props
}: React.ComponentProps<"li"> & { open?: boolean }) {
  return (
    <li
      className={cn("border-b last:border-b-0", open && "bg-raised", className)}
      {...props}
    />
  )
}

/** Cabeçalho clicável do item: conteúdo à esquerda, resumo à direita. */
function RecordToggle({
  aside,
  children,
  className,
  ...props
}: React.ComponentProps<"button"> & { aside?: React.ReactNode }) {
  return (
    <button
      type="button"
      data-slot="list-toggle"
      className={cn(
        "box-border flex w-full cursor-pointer justify-between gap-2.5 border-0 bg-transparent p-3 text-left text-[15px] text-inherit focus-visible:-outline-offset-2",
        className
      )}
      {...props}
    >
      <div className="grid min-w-0 gap-[3px]">{children}</div>
      {aside ? (
        <div className="grid shrink-0 content-start justify-items-end gap-1 text-right">
          {aside}
        </div>
      ) : null}
    </button>
  )
}

function RecordBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid min-w-0 gap-2.5 px-3 pb-3.5 [&>*]:min-w-0",
        className
      )}
      {...props}
    />
  )
}

function RecordEmpty({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      className={cn(
        "list-none px-3 py-[18px] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

/** Linha simples: conteúdo à esquerda e um selo à direita. */
function RowItem({
  aside,
  children,
  className,
}: {
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <li
      className={cn(
        "flex justify-between gap-2.5 border-b px-3 py-2.5 last:border-b-0",
        className
      )}
    >
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
      {aside}
    </li>
  )
}

export {
  RecordBody,
  RecordEmpty,
  RecordItem,
  RecordList,
  RecordToggle,
  RowItem,
}
