/** Nomes das coleções do banco (sem dependências, usado também no painel). */
export const COLLECTIONS = [
  "analyses",
  "predictions",
  "line_evals",
  "bets",
  "selections",
  "results",
  "corrections",
  "audit",
  "research",
] as const
export type Collection = (typeof COLLECTIONS)[number]
