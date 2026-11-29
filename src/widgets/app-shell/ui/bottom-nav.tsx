"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { ROUTES } from "@/shared/config/app"

/** Ícones de traço do protótipo (24×24). */
const ITEMS: { href: string; label: string; icon: React.ReactNode }[] = [
  {
    href: ROUTES.research,
    label: "Pesquisa",
    icon: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m20 20-4.2-4.2" />
      </>
    ),
  },
  {
    href: ROUTES.bets,
    label: "Apostas",
    icon: (
      <>
        <rect x="4" y="3.5" width="16" height="17" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    ),
  },
  {
    href: ROUTES.stats,
    label: "Estatísticas",
    icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  },
  {
    href: ROUTES.analyses,
    label: "Análises",
    icon: (
      <>
        <path d="M5 4h10l4 4v12H5z" />
        <path d="M15 4v4h4M8 12h8M8 16h8" />
      </>
    ),
  },
  {
    href: ROUTES.settings,
    label: "Ajustes",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
      </>
    ),
  },
]

/** Navegação fixa embaixo (áreas seguras do iPhone). */
export function BottomNav() {
  const path = usePathname()
  return (
    <nav
      aria-label="Áreas do app"
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-surface pt-1.5 pr-[max(8px,env(safe-area-inset-right,0px))] pb-[calc(6px+env(safe-area-inset-bottom,0px))] pl-[max(8px,env(safe-area-inset-left,0px))]"
    >
      <ul className="mx-auto grid max-w-[780px] list-none grid-cols-5 p-0">
        {ITEMS.map(({ href, label, icon }) => {
          const current = path === href
          return (
            <li key={href}>
              <Link
                href={href}
                data-slot="nav-link"
                aria-current={current ? "page" : undefined}
                className="grid min-h-11 justify-items-center gap-0.5 rounded-[10px] px-0.5 py-1.5 text-[.68rem] font-medium text-muted-foreground no-underline aria-[current=page]:bg-raised aria-[current=page]:text-primary"
                onClick={() => window.scrollTo(0, 0)}
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden
                  className="size-[22px] fill-none stroke-current [stroke-width:1.8] [stroke-linecap:round] [stroke-linejoin:round]"
                >
                  {icon}
                </svg>
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
