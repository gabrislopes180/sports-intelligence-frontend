import type { Metadata } from "next"

import { BetsPanel } from "@/widgets/bets-panel"

export const metadata: Metadata = { title: "Apostas · Sports Intelligence" }

export default function Page() {
  return <BetsPanel />
}
