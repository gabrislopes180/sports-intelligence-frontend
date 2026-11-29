/** Texto do mercado no print → chave de mercado do sistema. */
const MAP: [RegExp, string][] = [
  [
    /chutes? no gol|finaliza[çc][õo]es? no gol|shots? on target/i,
    "shots_on_target",
  ],
  [/chutes?|finaliza/i, "shots"],
  [/rebot/i, "rebounds"],
  [/assist/i, "assists"],
  [/(bolas? de )?3 pontos|triplos?|threes|cestas de 3/i, "threes"],
  [/pontos.*rebotes.*assist|pra\b/i, "pts_reb_ast"],
  [/jardas recebidas|receiving yards/i, "receiving_yards"],
  [/jardas corridas|rushing yards/i, "rushing_yards"],
  [/jardas passadas|passing yards/i, "passing_yards"],
  [/recep[çc]/i, "receptions"],
  [/tentativas de (passe|passada)|pass attempts/i, "pass_attempts"],
  [/passes? completos|completions/i, "pass_completions"],
  [/passes? de touchdown|passing td/i, "passing_tds"],
  [/touchdown|anytime td/i, "anytime_td"],
  [/intercep/i, "interceptions"],
  [/tentativas de invas|tentativas de corrida|rush attempts/i, "rush_attempts"],
  [/cart[õo]es|cards/i, "cards"],
  [/gols?\b|goals?/i, "goals"],
  [/chance dupla|double chance/i, "double_chance"],
  [/pontos|points/i, "points"],
]

export function marketKey(text: string | null | undefined) {
  if (!text) return "other"
  for (const [re, k] of MAP) if (re.test(text)) return k
  return "other"
}
