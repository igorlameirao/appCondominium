# Listagem SGE — carregamento de consultas paginadas

Documento de referência (homologado dez/2025). Skill operacional: [`listagens-sge-viewport`](../../.cursor/skills/listagens-sge-viewport/SKILL.md) § Carregamento.

## Objetivo

Padronizar feedback de **consulta paginada** em listagens SGE sem `app-list-loading-modal`, preservando a última resposta válida na UI até sucesso da consulta em curso e bloqueando ações concorrentes.

## Artefactos shared

| Ficheiro | Responsabilidade |
|----------|------------------|
| `lista-sge-carregamento.util.ts` | `EstadoConsultaLista`, `iniciarConsultaLista`, `podeDispararConsulta`, rótulos, `gradeListaEmAtualizacao`, modos do indicador |
| `lista-sge-consulta-paginada.util.ts` | `processarSucessoConsultaPaginada` / `processarErroConsultaPaginada` |
| `lista-sge-pagina.util.ts` | `SequenciaConsultaListaPaginada`, `ajustarTamanhoPaginaLista`, `agendarPrimeiraCargaLista` |
| `lst-acoes-filtro.component.ts` | Filtrar/Limpar homologados (spinner no ícone, bloqueio) |
| `lst-indicador-carregamento.component.ts` | Indicador compacto (`vazio` \| `sobreposicao`) |
| `lista-sge.css` | `is-atualizando-grade` (opacidade no `tbody`), painel do indicador |
| `paginacao.ts` / `paginacao.html` | `[consultaEmAndamento]` — controlos inertes durante consulta |

## Contrato na feature

1. `implements EstadoConsultaLista` com `loading`, `erroCarregamento`, `motivoConsulta`, `possuiResultadosAnteriores`, `sequenciaConsulta`.
2. `loadPage(p, tamanho?, motivo)`:
   - `podeDispararConsulta` antes de HTTP;
   - **não** atribuir `this.page` / `this.pageSize` antes da resposta;
   - `iniciarConsultaLista(this, motivo)`;
   - subscribe → `processarSucessoConsultaPaginada` / `processarErroConsultaPaginada`.
3. `aplicarTamanhoPagina`: `ajustarTamanhoPaginaLista`; só sincroniza `page`/`pageSize` localmente se **não** agendou reload (`motivo` `redimensionar` na carga).
4. Template: `app-lst-acoes-filtro`, `[class.is-atualizando-grade]`, `app-lst-indicador-carregamento`, `app-paginacao` com `[consultaEmAndamento]="loading"`.
5. Navegação por linha / exclusão: guard `if (this.loading) return` quando aplicável.

## Comportamento de UI

| Estado | Grade / rodapé | Indicador |
|--------|----------------|-----------|
| 1ª carga (`!possuiResultadosAnteriores`) | Vazio ou erro | Modo `vazio` |
| Atualização com dados prévios | Mantém linhas; opacidade só no `tbody` | Modo `sobreposicao` |
| Erro HTTP | Preserva `paged`, `page`, `pageSize` exibidos | Esconde loading; mensagem de erro |

## Motivos de consulta

`inicial` · `filtrar` · `limpar` · `paginar` · `redimensionar`

Apenas `redimensionar` pode disparar consulta enquanto outra está em curso (viewport). Demais motivos: bloqueados se `loading`.

## Referências (pilotos)

- `unidade-list.component.ts`
- `veiculo-list.component.ts`
- `auditoria-list.component.ts`

## Exceções justificadas (fora do rollout padrão)

| Listagem | Motivo |
|----------|--------|
| `app-banner-list` | Shell/mídia; carregamento legado (`lista-sge-erro.util`) |
| `fila-email-list` | Consulta periódica/silenciosa; overlay `is-loading` |
| `morador-encomenda-list` | UX morador; grelha não SGE cadastro |
| `morador-encomenda-autorizacoes-list` | Idem + combos dependentes (CBX-01 conhecido) |
| `guardaencomenda-autorizacoes-list` | Fluxo portaria autorizações |
| `convite-list` | Cadastro convite — shell distinto |
| `guardaencomenda-list` | **Carregamento homologado** (filtros/indicador/paginação), mas estado em `itensPagina`/`totalCount` — não `PagedResult` em `paged`; usa `finalizarConsultaLista*` no subscribe, com `page`/`pageSize` atualizados juntos no sucesso |

Pilotos de referência (fora do script de rollout em massa): `unidade-list`, `veiculo-list`, `auditoria-list`.

## Pós-rollout (manutenção)

- Listagens com `processarSucessoConsultaPaginada` **não** devem importar `finalizarConsultaListaSucesso/Erro` (mortos após migração).
- Em `applyFilter` / `clearFilter`: **não** atribuir `this.page = 1` antes do HTTP — só `loadPage(1, undefined, motivo)`.
- Script de limpeza: `node scripts/mdatec-lst-rollout-cleanup.mjs` (requer grant em `frontend/src/app/features/**/*.ts`).

## Chamados (operacional)

Grade **estrutural** sempre visível (thead + tbody, mesmo sem linhas). Carregamento usa os mesmos utilitários; filtros L2 embutem `app-lst-acoes-filtro` com `display: contents` (CSS da grelha usa descendentes `.btn-filtrar` / `.btn-limpar`).

## O que não usar

- `app-list-loading-modal` para `getPaged` / listagem paginada (reservado a operações bloqueantes).
- `is-loading` global na área da grade (substituído por `is-atualizando-grade` + indicador).
- Zerar `paged` no erro de consulta (quebra consistência rodapé/linhas).

## Validação técnica

- Specs: `lista-sge-consulta-paginada.util.spec.ts`, utilitários de carregamento.
- `node scripts/mdatec-verify.mjs` — contrato LST-02 (`app-lst-acoes-filtro` nas listagens SGE cadastro).
- `ng build --configuration=production` em `frontend/`.