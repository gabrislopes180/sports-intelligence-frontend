import { redirect } from "next/navigation"

import { ROUTES } from "@/shared/config/app"

export default function Home() {
  redirect(ROUTES.research)
}
