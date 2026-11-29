/**
 * Registros do Sports Intelligence: análises, previsões, avaliações de linha,
 * apostas, seleções, resultados, correções, auditoria e pesquisas.
 * Esquemas (Zod), regras de gravação (`prepare*`) e consultas determinísticas.
 */
export * from "./model/schema"
export * from "./model/core"
export * from "./model/sports"
export * from "./model/labels"
export * from "./lib/stats"
export * from "./lib/analytics"
export * from "./lib/betmeta"
export * from "./lib/corrections"
export * from "./lib/integrity"
export * from "./lib/prepare"
export * from "./lib/research"
export { applyWritesToStore } from "./lib/apply"
export * from "./api/queries"
export * from "./ui/badges"
