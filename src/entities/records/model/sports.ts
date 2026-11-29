/** Configuração dos esportes: rotas, mercados e seções de cada aba. */

export type SportCode = "nfl" | "nba" | "soccer"
export type SportSlug = "nfl" | "nba" | "futebol"

export interface MarketDef {
  key: string
  label: string
}

export interface SectionDef {
  slug: string
  label: string
  /** Para seções de mercado: quais mercados a seção agrega. */
  markets?: string[]
}

export interface SportDef {
  code: SportCode
  slug: SportSlug
  label: string
  markets: MarketDef[]
  positions: string[]
  sections: SectionDef[]
}

const NFL_MARKETS: MarketDef[] = [
  { key: "passing_yards", label: "Jardas de passe" },
  { key: "passing_tds", label: "TDs de passe" },
  { key: "pass_completions", label: "Passes completos" },
  { key: "pass_attempts", label: "Tentativas de passe" },
  { key: "interceptions", label: "Interceptações lançadas" },
  { key: "rushing_yards", label: "Jardas terrestres" },
  { key: "rush_attempts", label: "Tentativas de corrida" },
  { key: "receiving_yards", label: "Jardas recebidas" },
  { key: "receptions", label: "Recepções" },
  { key: "rush_rec_yards", label: "Jardas corrida + recepção" },
  { key: "anytime_td", label: "TD a qualquer momento" },
  { key: "longest_reception", label: "Maior recepção" },
  { key: "tackles_assists", label: "Tackles + assistências" },
  { key: "sacks", label: "Sacks" },
]

const NBA_MARKETS: MarketDef[] = [
  { key: "points", label: "Pontos" },
  { key: "rebounds", label: "Rebotes" },
  { key: "assists", label: "Assistências" },
  { key: "threes", label: "Bolas de três" },
  { key: "pts_reb_ast", label: "Pontos + rebotes + assistências" },
  { key: "pts_reb", label: "Pontos + rebotes" },
  { key: "pts_ast", label: "Pontos + assistências" },
  { key: "reb_ast", label: "Rebotes + assistências" },
  { key: "steals", label: "Roubos de bola" },
  { key: "blocks", label: "Tocos" },
  { key: "double_double", label: "Duplo-duplo" },
]

const SOCCER_MARKETS: MarketDef[] = [
  { key: "shots", label: "Chutes totais" },
  { key: "shots_on_target", label: "Chutes no gol" },
  { key: "goals", label: "Gols" },
  { key: "assists", label: "Assistências" },
  { key: "fouls_committed", label: "Faltas cometidas" },
  { key: "fouls_drawn", label: "Faltas sofridas" },
  { key: "tackles", label: "Desarmes" },
  { key: "cards", label: "Cartões" },
]

export const SPORTS: SportDef[] = [
  {
    code: "nfl",
    slug: "nfl",
    label: "NFL",
    markets: NFL_MARKETS,
    positions: ["QB", "RB", "WR", "TE", "K", "DL", "LB", "CB", "S"],
    sections: [
      { slug: "nova-analise", label: "Nova análise" },
      { slug: "analises", label: "Análises anteriores" },
      { slug: "jogadores", label: "Jogadores" },
      {
        slug: "mercados",
        label: "Mercados individuais",
        markets: NFL_MARKETS.map((m) => m.key),
      },
      { slug: "defesa-por-posicao", label: "Defesa por posição" },
      { slug: "historico", label: "Histórico de previsões" },
    ],
  },
  {
    code: "nba",
    slug: "nba",
    label: "NBA",
    markets: NBA_MARKETS,
    positions: ["PG", "SG", "SF", "PF", "C"],
    sections: [
      { slug: "nova-analise", label: "Nova análise" },
      { slug: "analises", label: "Análises anteriores" },
      { slug: "jogadores", label: "Jogadores" },
      { slug: "pontos", label: "Pontos", markets: ["points"] },
      { slug: "rebotes", label: "Rebotes", markets: ["rebounds"] },
      { slug: "assistencias", label: "Assistências", markets: ["assists"] },
      { slug: "bolas-de-tres", label: "Bolas de três", markets: ["threes"] },
      { slug: "defesa-por-posicao", label: "Defesa por posição" },
      { slug: "historico", label: "Histórico de previsões" },
    ],
  },
  {
    code: "soccer",
    slug: "futebol",
    label: "Futebol",
    markets: SOCCER_MARKETS,
    positions: [
      "GK",
      "DF",
      "LB",
      "RB",
      "CB",
      "DM",
      "CM",
      "AM",
      "LW",
      "RW",
      "FW",
      "ST",
    ],
    sections: [
      { slug: "nova-analise", label: "Nova análise" },
      { slug: "analises", label: "Análises anteriores" },
      { slug: "jogadores", label: "Jogadores" },
      { slug: "chutes", label: "Chutes totais", markets: ["shots"] },
      {
        slug: "chutes-no-gol",
        label: "Chutes no gol",
        markets: ["shots_on_target"],
      },
      { slug: "confrontos-taticos", label: "Confrontos táticos" },
      { slug: "historico", label: "Histórico de previsões" },
    ],
  },
]

export function sportBySlug(slug: string): SportDef | undefined {
  return SPORTS.find((s) => s.slug === slug)
}

export function sportByCode(
  code: string | null | undefined
): SportDef | undefined {
  return SPORTS.find((s) => s.code === code)
}

export function sportLabel(code: string | null | undefined): string {
  return sportByCode(code)?.label ?? "Múltiplos esportes"
}

export function marketLabel(
  sport: string | null | undefined,
  market: string | null | undefined
): string {
  if (!market) return "—"
  const all = sport
    ? (sportByCode(sport)?.markets ?? [])
    : SPORTS.flatMap((s) => s.markets)
  return all.find((m) => m.key === market)?.label ?? market
}

export const SIDE_LABELS: Record<string, string> = {
  over: "Mais de",
  under: "Menos de",
  yes: "Sim",
  no: "Não",
}
