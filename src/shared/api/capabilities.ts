/**
 * Contratos das capacidades de backend usadas pelo app — os mesmos do protótipo
 * (banco de documentos, arquivos, downloads, Claude e conectores MCP).
 *
 * As camadas de cima só conhecem estes contratos. Quem fornece a implementação
 * (a simulação local hoje, um backend real depois) registra com `registerCapabilities`.
 */

export type Snapshot = {
  docs: { id: string; data(): Record<string, unknown> }[]
}
export type DocRef = {
  set(d: Record<string, unknown>): Promise<void>
  delete(): Promise<void>
}
export type DocumentDb = {
  doc(path: string): DocRef
  collection(path: string): {
    onSnapshot(ok: (s: Snapshot) => void, err: (e: unknown) => void): () => void
  }
}
export type Downloads = {
  save(o: { filename: string; data: string | Blob }): Promise<unknown>
}
export type Assets = {
  upload(b: Blob): Promise<{ id: string; url: string }>
  /** Endereço exibível de um arquivo já enviado (null se não existir mais). */
  url(id: string): Promise<string | null>
}
export type Sample = ((
  input: unknown,
  o?: Record<string, unknown>
) => Promise<{ text: string; truncated?: boolean }>) & {
  json<T>(input: unknown, o?: Record<string, unknown>): Promise<T>
  limits(): Promise<{ images?: { maxCount?: number; mediaTypes?: string[] } }>
}
export type CallResult = {
  payload?: unknown
  content?: { type: string; text?: string }[]
}
export type WatchEvent = {
  type: string
  result?: CallResult
  error?: { code: string }
}
export type Mcp = {
  callTool(
    server: string,
    tool: string,
    input?: unknown,
    o?: Record<string, unknown>
  ): Promise<CallResult>
  watchTool(
    server: string,
    tool: string,
    input: unknown,
    h: (e: WatchEvent) => void,
    o?: Record<string, unknown>
  ): () => void
}
/** Manutenção do ambiente simulado (só existe fora de produção). */
export type Maintenance = { resetData(): Promise<void> }

export type Capabilities = {
  db: DocumentDb | null
  downloads: Downloads | null
  assets: Assets | null
  sample: Sample | null
  mcp: Mcp | null
  maintenance: Maintenance | null
}

export const capabilities: Capabilities = {
  db: null,
  downloads: null,
  assets: null,
  sample: null,
  mcp: null,
  maintenance: null,
}

export function registerCapabilities(c: Partial<Capabilities>) {
  Object.assign(capabilities, c)
}

/** Erro com código (como os do conector: not_granted, tool_error…). */
export const errorCode = (e: unknown) =>
  (e as { code?: string } | null)?.code ?? (e as Error | null)?.message
