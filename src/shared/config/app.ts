/** Configuração do app (lida de variáveis NEXT_PUBLIC_*, com os valores da demonstração como padrão). */

export const APP_NAME = "Sports Intelligence"

/** Rotas das áreas do app, na ordem da navegação inferior. */
export const ROUTES = {
  research: "/pesquisa",
  bets: "/apostas",
  stats: "/estatisticas",
  analyses: "/analises",
  settings: "/ajustes",
} as const

/** Motor de pesquisa: conector oficial e ambiente das sessões do Claude Code. */
export const ENGINE = {
  server: process.env.NEXT_PUBLIC_ENGINE_SERVER ?? "Claude Code Remote",
  environmentId: process.env.NEXT_PUBLIC_ENGINE_ENVIRONMENT ?? "env_demo",
  repository:
    process.env.NEXT_PUBLIC_ENGINE_REPOSITORY ??
    "https://example.invalid/sports-intelligence",
  branch: process.env.NEXT_PUBLIC_ENGINE_BRANCH ?? "demo",
  /** Onde a sessão lê os prints anexados (Artifact do app). */
  artifactUrl: process.env.NEXT_PUBLIC_ARTIFACT_URL ?? "(demonstração)",
  /** Link para abrir uma sessão; vazio na demonstração (sem sessões reais). */
  sessionUrlBase: process.env.NEXT_PUBLIC_ENGINE_SESSION_URL ?? "",
}

/** O backend ainda não existe: os dados vêm da simulação local. */
export const IS_DEMO = (process.env.NEXT_PUBLIC_BACKEND ?? "mock") === "mock"
