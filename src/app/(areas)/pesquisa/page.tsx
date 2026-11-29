import type { Metadata } from "next"

import { ResearchPanel } from "@/widgets/research-panel"

export const metadata: Metadata = { title: "Pesquisa · Sports Intelligence" }

export default function Page() {
  return <ResearchPanel />
}
