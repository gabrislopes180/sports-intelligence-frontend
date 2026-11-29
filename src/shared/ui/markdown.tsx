/**
 * Markdown mínimo e seguro para relatórios: títulos, negrito, código, listas,
 * tabelas e links https. Gera elementos React (sem HTML injetado).
 */
import { Fragment, type ReactNode } from "react"

import { cn } from "@/shared/lib/utils"

const INLINE = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = i++
    if (m[1] !== undefined) out.push(<strong key={key}>{inline(m[1])}</strong>)
    else if (m[2] !== undefined) out.push(<code key={key}>{m[2]}</code>)
    else
      out.push(
        <a key={key} href={m[4]} target="_blank" rel="noopener">
          {m[3]}
        </a>
      )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function renderMarkdown(src: string): ReactNode[] {
  const out: ReactNode[] = []
  let list: ReactNode[] | null = null
  let table: string[][] = []
  const flushList = () => {
    if (list) out.push(<ul key={`ul${out.length}`}>{list}</ul>)
    list = null
  }
  const flushTable = () => {
    if (!table.length) return
    const rows = table.filter(
      (r) => !r.every((c) => /^:?-{2,}:?$/.test(c.trim()))
    )
    out.push(
      <div key={`t${out.length}`} className="max-w-full overflow-x-auto">
        <table className="data-table">
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  i === 0 ? (
                    <th key={j}>{inline(c.trim())}</th>
                  ) : (
                    <td key={j}>{inline(c.trim())}</td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
    table = []
  }
  for (const l of src.split("\n")) {
    if (/^\s*\|.*\|\s*$/.test(l)) {
      flushList()
      table.push(l.trim().slice(1, -1).split("|"))
      continue
    }
    flushTable()
    const h = l.match(/^(#{1,4})\s+(.*)$/)
    const li = l.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/)
    if (li) {
      list ??= []
      list.push(<li key={list.length}>{inline(li[1])}</li>)
      continue
    }
    flushList()
    if (h) out.push(<h4 key={`h${out.length}`}>{inline(h[2])}</h4>)
    else if (l.trim()) out.push(<p key={`p${out.length}`}>{inline(l)}</p>)
  }
  flushTable()
  flushList()
  return out
}

export function Markdown({
  source,
  className,
}: {
  source: string
  className?: string
}) {
  return (
    <div className={cn("prose-report", className)}>
      <Fragment>{renderMarkdown(source)}</Fragment>
    </div>
  )
}
