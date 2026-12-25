---
name: listagens-sge-viewport
description: Padrão de listagem AppCondominium (modo SGE/legado), viewport, pageSize, consultas HTTP e consistência API/UI/rodapé. Use em listas web, bugs de paginação ou scroll.
disable-model-invocation: true
---

# Listagens SGE, viewport e consultas paginadas

## Dimensionamento e shell

Listagens proporcionais ao conteúdo — alinhado a `validacao-visual-ux` / `padronizacao-formularios`.

1. Prefixo em `CADASTROS_VISUAL_SGE_PREFIXES` (`app.routes.ts`)? **Sim** → `lst-wrapper` / `cad-wrapper`, sem `content-card`. **Não** → legado (`@lista-card-hug-escalas` / `content-card`).
2. Escolher **um** modo por tela (catálogo `modoDimensionamentoListagem` quando homologado):

| Modo | Quando | Largura `lst-page` |
|------|--------|--------------------|
| `hug-piso` | Várias colunas, filtros próximos | `fit-content`, `max-width: 100%` |
| `cadastro-compacto` | Poucas colunas | `lst-page--cadastro-compacto` |
| `conteudo-amplo` | Coluna longa dominante | `lst-page--lista-conteudo-amplo` + `<colgroup>`/classes `%` feature |
| `teto-fixo` / `operacional-largo` | Operacional denso (ex. controle chamados) | teto em `rem` ou `width: 100%` |
| Legado hug | Menu não migrado SGE | `@lista-card-hug-escalas` |

3. **Não** batch `fit-content` → `100%`. Contrato lst: `@hug-estilo-AppCondominium`.

## Paginação e viewport (princípios estruturais)

1. **Capacidade** = espaço estrutural fixo para a área rolável — **não** `MAX` de alturas de linhas com badges que inflam `pageSize`.
2. Sem ciclo: medição → `pageSize` → HTTP → mais linhas → layout → resize → medição.
3. Separar cálculo de capacidade de `max-height` / scroll da grade.
4. Mudança de layout real (sidebar, breakpoint) recalcula; foco/clique **sem** mudança de espaço útil não deve alterar `pageSize`.
5. **Consistência:** request paginado = resposta = linhas renderizadas = rodapé; rejeitar `items.length > pageSize` e respostas obsoletas (sequência/cancelamento).
6. `ajustarTamanhoPaginaLista`: reload **após** `pageSize` sincronizado (ex. `queueMicrotask` + `carregar(tamanho)`). Confirmar utilitários com `grep` no projeto ativo.
7. **Não** mascarar com `pageSize` fixo, debounce ou tolerância de pixels antes de investigar ciclo.

## Carregamento de consultas (obrigatório em listagens SGE paginadas)

Listagens com `lst-wrapper`, `lstSgeViewport` e consulta paginada **devem** usar utilitários e componentes homologados (não duplicar spinners locais nem `app-list-loading-modal` para consulta paginada). Detalhe: [`listagem-sge-carregamento-consulta.md`](../../docs/mdatec-metodologia/listagem-sge-carregamento-consulta.md).

| Artefacto | Função |
|-----------|--------|
| `lista-sge-carregamento.util.ts` | `EstadoConsultaLista`, `iniciarConsultaLista`, `podeDispararConsulta`, rótulos, `gradeListaEmAtualizacao`, modos do indicador |
| `lista-sge-consulta-paginada.util.ts` | `processarSucessoConsultaPaginada` / `processarErroConsultaPaginada` — atualiza `paged`, `page` e `pageSize` **juntos** no sucesso; erro preserva estado exibido |
| `SequenciaConsultaListaPaginada` | Descartar respostas HTTP obsoletas |
| `app-lst-acoes-filtro` | Filtrar/Limpar com spinner no ícone (substitui `::before`), bloqueio concorrente |
| `app-lst-indicador-carregamento` | Modo `vazio` (1ª carga) ou `sobreposicao` (atualização); painel compacto sem reflow |
| `app-paginacao` `[consultaEmAndamento]` | Bloqueio de página durante consulta |

**Regras de UI durante `loading`:**

- Manter registros, contador do rodapé, `page` e `pageSize` exibidos da **última resposta válida** até o sucesso da consulta em curso (não atribuir `this.page` / `this.pageSize` antes do HTTP).
- Opacidade só no `tbody` quando `possuiResultadosAnteriores`; indicador legível por cima.
- Redimensionamento viewport: só `motivo === 'redimensionar'` pode disparar consulta concorrente; `aplicarTamanhoPagina` só atualiza `page`/`pageSize` localmente quando **não** agenda reload.
- **`app-list-loading-modal`:** apenas operações **bloqueantes** (gravar, excluir em massa, fluxos modais), não listagem paginada.

**Integração mínima na feature:** `implements EstadoConsultaLista`, `sequenciaConsulta`, `loadPage(p, tamanho?, motivo)`, getters `estadoConsulta` / indicador, template alinhado aos pilotos Unidades/Veículos/Auditoria. **Chamados:** grade estrutural permanente; mesmo contrato de carregamento.

## Consultas duplicadas e HTTP

**Sintomas:** duas `getPaged` na abertura; consulta ao expandir menu; overlay após dados visíveis; rodapé desalinhado do número de linhas.

**Causas frequentes:** `resolve: { prefetch }` + `lstSgeViewport`; `agendarPrimeiraCargaLista` antes do viewport com `itensCarregados === 0`; reload síncrono com `pageSize` anterior; resposta HTTP fora de ordem.

**Após reprovação na homologação:** evidência de execução (rede, specs, logs) **antes** de novo patch; não repetir a mesma hipótese com tweak cosmético.

**OnPush (telas operacionais, não listagem SGE):** `markForCheck()` após HTTP; `detectChanges` em microtask **só** no host da feature se persistir e causas de lista descartadas.

## Diagnóstico (ordem)

1. Reproduzir com evidência de execução (spec que cobre o sintoma, rede, instrumentação existente `grep diag`).
2. Mapear ciclo layout ↔ medição ↔ HTTP.
3. Corrigir na origem; remover paliativos obsoletos; validar com teste que falhava antes.

## Grade embutida em formulário (`cad-card`)

`table-layout: fixed`, `width: 100%`, `min-width: 0`; scroll `overflow: auto` com `max-height` proporcional; não comprimir área de medição com cadeia `flex` inadequada.

## Anti-padrões

- `resolve: { prefetch }` + viewport na mesma rota.
- Script/regex em massa em `LISTA_HOST_ESTILOS` sem classificar modo por tela.
- Dois subagents no mesmo escopo de listagem.
- Apresentar hipótese de causa raiz sem evidência de código ou execução.
- Importar `finalizarConsultaListaSucesso/Erro` em listagens que já usam `processarSucesso/ErroConsultaPaginada`.
- `this.page = 1` em `applyFilter`/`clearFilter` antes do sucesso HTTP.