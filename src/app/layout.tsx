import type { Metadata, Viewport } from "next"
import {
  Barlow_Condensed,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
} from "next/font/google"

import "./globals.css"
import { AppProviders } from "@/processes/providers/app-providers"
import { APP_NAME } from "@/shared/config/app"
import { cn } from "@/shared/lib/utils"

const display = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
})
const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
})
const code = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-code",
})

export const metadata: Metadata = {
  title: APP_NAME,
  description:
    "Assistente pessoal de inteligência esportiva: pesquisas, apostas, estatísticas e análises (NFL, NBA e futebol).",
  appleWebApp: { title: "Sports Intel", capable: true },
}

export const viewport: Viewport = {
  themeColor: "#10161f",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        display.variable,
        body.variable,
        code.variable
      )}
    >
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
