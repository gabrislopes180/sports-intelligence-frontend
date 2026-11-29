"use client"

import { useEffect, useState } from "react"

import { canReadImages } from "@/entities/bet-slip"
import {
  checkIntegrity,
  COLLECTIONS,
  useRawRecords,
  type Store,
} from "@/entities/records"
import { usageLine } from "@/entities/research-session"
import { BackupButton } from "@/features/settings/download-backup"
import { ResetDemoButton } from "@/features/settings/reset-demo-data"
import { ModelSelect } from "@/features/settings/select-research-model"
import { capabilities } from "@/shared/api"
import { ENGINE } from "@/shared/config/app"
import { Chip } from "@/shared/ui/chip"
import {
  ItemMeta,
  ItemTitle,
  Meta,
  MiniList,
  Note,
  Pane,
  PaneHeader,
  Row,
  SubTitle,
  TableWrap,
} from "@/shared/ui/layout"
import { RecordList, RowItem } from "@/shared/ui/record-list"

function Capability({
  ok,
  label,
  off,
}: {
  ok: boolean
  label: string
  off: string
}) {
  return (
    <RowItem
      aside={
        ok ? (
          <Chip tone="pos">ativo</Chip>
        ) : (
          <Chip tone="warn">indisponível</Chip>
        )
      }
    >
      <ItemTitle>{label}</ItemTitle>
      {ok ? null : <ItemMeta>{off}</ItemMeta>}
    </RowItem>
  )
}

/** Consumo acumulado por sessão: fica a leitura mais recente de cada uma. */
function UsageRows({ store }: { store: Store }) {
  type U = NonNullable<Store["research"][number]["usage"]>
  const bySession = new Map<string, { ids: string[]; at: string; u: U }>()
  for (const r of store.research) {
    if (!r.session_id || !r.usage) continue
    const cur = bySession.get(r.session_id)
    if (!cur || r.usage.measured_at > cur.at)
      bySession.set(r.session_id, {
        ids: [...(cur?.ids ?? []), r.id],
        at: r.usage.measured_at,
        u: r.usage,
      })
    else cur.ids.push(r.id)
  }
  if (!bySession.size)
    return (
      <Meta>
        Nenhuma medição ainda. Ela aparece quando uma pesquisa feita pelo app
        termina.
      </Meta>
    )
  return (
    <RecordList>
      {[...bySession.entries()]
        .sort((a, b) => b[1].at.localeCompare(a[1].at))
        .map(([sid, v]) => (
          <RowItem key={sid}>
            <ItemTitle>{sid}</ItemTitle>
            <ItemMeta>
              {v.ids.length} pesquisa(s) · medido em{" "}
              {new Date(v.at).toLocaleString("pt-BR", {
                timeZone: "America/Sao_Paulo",
              })}
            </ItemMeta>
            <ItemMeta>{usageLine(v.u)}</ItemMeta>
          </RowItem>
        ))}
    </RecordList>
  )
}

/** Ajustes: estado do sistema, integridade, backup, motor de pesquisa e instalação no iPhone. */
export function SettingsPanel() {
  const { data: store } = useRawRecords()
  const [imgOk, setImgOk] = useState<boolean | null>(null)
  useEffect(() => {
    canReadImages().then(setImgOk)
  }, [])
  if (!store) return null

  const problems = checkIntegrity(store)
  const errors = problems.filter((p) => p.level === "error")
  const warns = problems.filter((p) => p.level === "warning")
  const counts = store as unknown as Record<string, unknown[]>

  return (
    <Pane>
      <PaneHeader title="Ajustes" />
      <SubTitle>Sistema</SubTitle>
      <RecordList>
        <Capability
          ok={!!capabilities.db}
          label="Banco de dados (memória permanente)"
          off="Abra pelo claude.ai com sua conta."
        />
        <Capability
          ok={!!capabilities.mcp}
          label={`Motor de pesquisa (${ENGINE.server})`}
          off="Sem o conector, faça as análises numa sessão do Claude Code."
        />
        <Capability
          ok={imgOk === true}
          label="Leitura de prints pelo Claude"
          off={
            imgOk === null
              ? "Verificando…"
              : "Preencha os dados da aposta manualmente."
          }
        />
        <Capability
          ok={!!capabilities.assets}
          label="Arquivo de prints"
          off="Os prints não ficam guardados nesta visualização."
        />
        <Capability
          ok={!!capabilities.downloads}
          label="Backup para download"
          off="Indisponível nesta visualização."
        />
      </RecordList>
      <SubTitle>Consumo do plano por sessão de pesquisa</SubTitle>
      <Meta>
        Números informados pela própria sessão do Claude Code. O Claude não
        publica quanto do limite de 5 horas ou do semanal cada token representa,
        então o app mostra só o que o serviço informa: os tokens e o estado do
        limite.
      </Meta>
      <UsageRows store={store} />
      <SubTitle>Modelo das pesquisas</SubTitle>
      <ModelSelect />
      <SubTitle>Integridade do banco</SubTitle>
      {errors.length ? (
        <Note>
          {errors.length} erro(s) encontrado(s). {warns.length} aviso(s).
        </Note>
      ) : (
        <Meta>Nenhum erro. {warns.length} aviso(s).</Meta>
      )}
      {problems.length ? (
        <MiniList>
          {problems.slice(0, 30).map((p, i) => (
            <li key={i}>
              {p.level === "error" ? "Erro" : "Aviso"} · {p.collection}/{p.id}:{" "}
              {p.message}
            </li>
          ))}
        </MiniList>
      ) : null}
      <TableWrap>
        <table className="data-table">
          <thead>
            <tr>
              <th>Coleção</th>
              <th>Registros</th>
            </tr>
          </thead>
          <tbody>
            {COLLECTIONS.map((c) => (
              <tr key={c}>
                <td>{c}</td>
                <td>{(counts[c] ?? []).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <Row>
        <BackupButton />
      </Row>
      <ResetDemoButton />
      <SubTitle>Usar no iPhone</SubTitle>
      <MiniList className="list-decimal">
        <li>Abra este link no Safari, já com sua conta do Claude conectada.</li>
        <li>Toque em Compartilhar e depois em “Adicionar à Tela de Início”.</li>
        <li>
          Na primeira pesquisa, permita o conector {ENGINE.server}; na primeira
          leitura de print, permita o uso do Claude.
        </li>
      </MiniList>
      <SubTitle>Como funciona</SubTitle>
      <MiniList>
        <li>
          Na versão real, os dados ficam num banco privado no claude.ai,
          acessível só ao dono. Nesta demonstração, ficam salvos só neste
          navegador.
        </li>
        <li>
          As pesquisas rodam em sessões do Claude Code no seu plano, com o
          protocolo do projeto e fontes estatísticas reais.
        </li>
        <li>
          Apostas são gravadas com as mesmas validações do sistema: sem
          duplicatas, auditoria de cada gravação e retorno só como informado por
          você.
        </li>
        <li>
          Estatísticas de previsões seguem a regra de contagem: última versão
          por mercado e anterioridade comprovada.
        </li>
      </MiniList>
    </Pane>
  )
}
