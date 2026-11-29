import { IS_DEMO } from "@/shared/config/app"
import {
  AppHeader,
  BottomNav,
  DemoBanner,
  RecordsGate,
} from "@/widgets/app-shell"

/** Coluna única pensada para o iPhone: cabeçalho curto, conteúdo em painéis, navegação fixa embaixo. */
export default function AreasLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <div className="mx-auto grid max-w-[780px] gap-3">
        <AppHeader />
        {IS_DEMO ? <DemoBanner /> : null}
        <main>
          <RecordsGate>{children}</RecordsGate>
        </main>
      </div>
      <BottomNav />
    </>
  )
}
