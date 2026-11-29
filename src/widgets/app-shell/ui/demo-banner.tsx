/** Aviso de demonstração (backend simulado): o que é fictício e como o sistema funciona. */
export function DemoBanner() {
  return (
    <aside
      role="note"
      className="grid gap-1.5 rounded-xl border border-primary bg-[color-mix(in_srgb,var(--primary)_14%,var(--surface))] px-3 py-2.5 text-[.86rem] [&_b]:text-primary"
    >
      <div>
        <b>DEMONSTRAÇÃO</b> · apostas e resultados das apostas são fictícios; as
        análises e pesquisas são exemplos reais (só dados públicos da NBA/NFL).
        Pode explorar tudo: o que você registrar fica salvo só neste navegador
        (Ajustes → Restaurar dados de demonstração volta ao início).
      </div>
      <details>
        <summary className="cursor-pointer text-primary">
          Como o sistema funciona
        </summary>
        <ul className="mt-1.5 grid list-disc gap-1 pl-[18px]">
          <li>
            <b>Interface:</b> pensada para o iPhone: Pesquisa, Apostas,
            Estatísticas, Análises e Ajustes.
          </li>
          <li>
            <b>Memória permanente:</b> na versão real, um banco privado; toda
            gravação passa pelas mesmas validações (esquemas, duplicatas,
            previsões retroativas bloqueadas) e gera auditoria.
          </li>
          <li>
            <b>Pesquisa:</b> o app abre uma sessão do Claude Code no repositório
            do projeto, com a metodologia carregada; dados primários vêm por
            código (box scores da ESPN) e o relatório volta para o app. Aqui é
            simulada com relatórios reais salvos.
          </li>
          <li>
            <b>Duas etapas:</b> scouting independente sem odds; depois avaliação
            das linhas (probabilidade implícita, veredito, sem probabilidades
            inventadas) e registro da análise final antes do jogo.
          </li>
          <li>
            <b>Prints:</b> o Claude lê o boletim e preenche o formulário; a
            aposta só é gravada após confirmação. Aqui a leitura devolve um
            exemplo.
          </li>
          <li>
            <b>Estatísticas:</b> cálculo determinístico (ROI, acerto por
            mercado/jogador/odd, múltiplas perdidas por uma perna) e taxa de
            acerto das previsões com regras de contagem auditáveis.
          </li>
        </ul>
      </details>
    </aside>
  )
}
