import type { Metadata } from "next"

import { SettingsPanel } from "@/widgets/settings-panel"

export const metadata: Metadata = { title: "Ajustes · Sports Intelligence" }

export default function Page() {
  return <SettingsPanel />
}
