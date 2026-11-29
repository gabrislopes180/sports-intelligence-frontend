import { fileURLToPath } from "node:url"
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Há um package-lock.json fora do projeto (pasta do usuário): fixa a raiz aqui.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
}

export default nextConfig
