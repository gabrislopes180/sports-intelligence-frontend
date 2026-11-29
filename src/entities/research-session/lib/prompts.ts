/** Instruções enviadas às sessões de pesquisa. */
import { ENGINE } from "@/shared/config/app"

export function researchPrompt(
  id: string,
  request: string,
  assetIds: string[]
) {
  return [
    `Pedido feito pelo aplicativo Sports Intelligence (pesquisa ${id}).`,
    "",
    "PEDIDO DO USUÁRIO:",
    request,
    "",
    "INSTRUÇÕES:",
    "- Siga integralmente o CLAUDE.md e a metodologia carregada (pesquisa independente, fontes verificáveis com URL e data, defesa por posição, últimos jogos, lesões, argumentos contrários, limitações). Use dados primários (box scores da ESPN pela API site.api.espn.com) sempre que possível.",
    "- Não invente números, probabilidades ou fontes. Diga quando os dados forem insuficientes.",
    assetIds.length
      ? `- O usuário anexou ${assetIds.length} imagem(ns) no app. Leia cada uma com a ferramenta Artifact (action "read", url ${ENGINE.artifactUrl}, path = id): ${assetIds.join(", ")}. Extraia só o que está visível.`
      : "- Não há imagens anexadas.",
    "- Economia do limite do plano, sem reduzir a profundidade: colete números por código com `./si espn player|allowed|games <nba|nfl> <time>` (box scores ESPN, saída compacta, cache local) antes de qualquer busca na web; use WebSearch/WebFetch só para lesões, escalações, notícias, contexto e futebol. Não use subagentes. Não sincronize o banco nem leia arquivos do repositório que não sejam necessários a este pedido; não releia os arquivos de metodologia já carregados. Esta sessão é só de pesquisa: não altere arquivos do repositório nem faça commit ou push; se uma ferramenta falhar, diga isso no relatório e siga por outra fonte.",
    "- Se o pedido trouxer linhas/odds, faça a Etapa 2 e registre a análise final pelo fluxo do CLAUDE.md, antes do início do jogo. Sem linhas, é Etapa 1: não registre previsões.",
    "- Nunca registre aposta sem confirmação explícita do usuário.",
    "- Sua última mensagem deve ser o relatório completo, em português, legível no celular. O aplicativo salva essa mensagem no histórico de pesquisas.",
  ].join("\n")
}

/** Observação sobre prints anexados num pedido de continuação. */
export const imageNote = (ids: string[]) =>
  ids.length
    ? `\n\nPrints anexados no app: leia cada um com a ferramenta Artifact (action "read", url ${ENGINE.artifactUrl}, path = id): ${ids.join(", ")}. Extraia só o que está visível.`
    : ""

export const continuePrompt = (id: string, text: string, assetIds: string[]) =>
  `Novo pedido do aplicativo (pesquisa ${id}), na mesma sessão: reaproveite os dados que você já coletou e só busque o que faltar.\n\n${text}${imageNote(assetIds)}\n\nSua última mensagem deve ser o relatório completo deste pedido.`

export const deltaPrompt = (since: string) =>
  `Atualize apenas o que mudou desde o relatório anterior desta sessão (${since}): lesões, escalações, jogos novos e linhas, se houver. Não refaça a coleta que já foi feita nem a análise inteira; diga o que mudou e se isso altera as conclusões.`
