import type { Metadata } from "next"

import { StatsDashboard } from "@/widgets/stats-dashboard"

export const metadata: Metadata = {
  title: "Estatísticas · Sports Intelligence",
}

export default function Page() {
  return <StatsDashboard />
}
