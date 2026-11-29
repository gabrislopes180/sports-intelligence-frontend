export type Usage = {
  input_tokens: number
  output_tokens: number
  cache_read_tokens: number
  cache_write_tokens: number
  context_tokens: number | null
  model: string | null
  rate_limit: {
    type: string | null
    status: string | null
    resets_at: number | null
  } | null
}

export type SessionInfo = {
  bucket: string
  status: string
  title?: string
  usage: Usage | null
}

/** Acompanhamento ao vivo de uma pesquisa (o que a sessão informou por último). */
export type LiveSession = {
  info?: SessionInfo
  texts?: string[]
  at?: number
  err?: string
}
