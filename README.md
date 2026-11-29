# Sports Intelligence — frontend

Assistente pessoal de inteligência esportiva (NFL, NBA e futebol): **Pesquisa**, **Apostas**, **Estatísticas**,
**Análises** e **Ajustes**. Migração do protótipo v5 (página única em TS/HTML) para Next.js, com o mesmo visual,
os mesmos textos e as mesmas regras de negócio.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) ·
TanStack Query · Zustand · Zod · React Hook Form · Recharts · Vitest.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento (abre em `/pesquisa`) |
| `npm run build` / `npm start` | build e execução de produção |
| `npm test` | testes (regras de gravação, consultas, motor e banco simulados) |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |
| `npm run check` | tudo acima |

Configuração opcional: `cp .env.example .env.local`.

## Backend simulado

O backend ainda não existe. As camadas de cima só conhecem os contratos de `src/shared/api/capabilities.ts`
(banco de documentos, arquivos, downloads, Claude e conector de pesquisa), e a simulação em
`src/processes/mock-backend/` os registra ao iniciar:

- **Banco:** carga inicial com os dados da demonstração original (`seed.json`), gravações persistidas no
  `localStorage` do navegador. *Ajustes → Restaurar dados de demonstração* volta ao início.
- **Prints:** guardados no IndexedDB.
- **Pesquisa:** sessões roteirizadas (≈13 s) que terminam com um relatório real salvo; continuam após recarregar.
- **Leitura de print e pergunta ao histórico:** respostas de exemplo, como na demonstração original.

Para ligar o backend real, implemente os mesmos contratos e registre-os com `registerCapabilities` no lugar de
`installMockBackend` (`src/processes/providers/app-providers.tsx`).

## Arquitetura (Feature-Sliced Design)

Dependências só de cima para baixo: `app → processes → widgets → features → entities → shared`.

```
src/
├── app/                      rotas: /pesquisa /apostas /estatisticas /analises /ajustes (páginas enxutas)
├── processes/
│   ├── providers/            QueryClient, tema, avisos
│   ├── mock-backend/         simulação do backend (dados, motor de pesquisa, Claude)
│   └── records-sync/         sincronização ao vivo + conferência de pesquisas ao abrir
├── widgets/                  app-shell, research-panel, bets-panel, stats-dashboard, analyses-history, settings-panel
├── features/
│   ├── research/run-research iniciar, continuar e acompanhar pesquisas
│   ├── bets/                 create-bet, settle-bet, record-closing-odds, filter-bets
│   ├── stats/filter-stats
│   ├── analyses/             search-history, ask-history
│   └── settings/             download-backup, select-research-model, reset-demo-data
├── entities/
│   ├── records/              esquemas Zod, regras de gravação (prepare*), consultas e estatísticas, queries
│   ├── research-session/     cliente do motor de pesquisa (sessões do Claude Code)
│   └── bet-slip/             leitura de boletim (print)
└── shared/                   api (contratos + mocks genéricos), config, lib (formatação pt-BR), ui (design system)
```

As regras de integridade do sistema (previsões imutáveis, sem duplicatas, retorno nunca calculado por
valor × odd, auditoria de cada gravação, contagem oficial das previsões) ficam em `src/entities/records/lib`
e são cobertas pelos testes em `tests/`.
