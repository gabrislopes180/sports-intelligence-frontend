import type { Metadata } from "next"

import { AnalysesHistory } from "@/widgets/analyses-history"

export const metadata: Metadata = { title: "Análises · Sports Intelligence" }

export default function Page() {
  return <AnalysesHistory />
}
