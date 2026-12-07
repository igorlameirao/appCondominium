---
name: padronizacao-listagens
description: Escolher e aplicar padrão de listagem AppCondominium (SGE compacta, conteúdo amplo, legado hug Escalas). Use ao criar ou alterar listas web.
disable-model-invocation: true
---

# Padronização de listagens

## Dimensionamento

Listagens devem ser proporcionais ao conteúdo (modo abaixo) — alinhado ao princípio universal em `validacao-visual-ux` / `padronizacao-formularios`. Não forçar `width: 100%` nem `fit-content` em massa.

## Árvore de decisão

1. Prefixo em `CADASTROS_VISUAL_SGE_PREFIXES` (`app.routes.ts (rotas de entity form/list)`)? **Sim** → shell SGE em **listagem** (`/{prefixo}`) **e** em **novo/editar** (`/{prefixo}/novo`, `/{prefixo}/:id`, UF `/{sigla}`): `router-outlet` direto, sem `content-card`. **Não** → legado (`list-hug` / `content-card`). Verificar `app.routes.ts`, não só o agrupamento do menu.
2. **Modo de dimensionamento** (escolher **um** por tela — ver catálogo `modoDimensionamentoListagem` quando homologado):

| Modo | Quando | Largura `lst-page` | Cabeçalho/painel |
|------|--------|--------------------|-------------------|
| `hug-piso` | Várias colunas, filtros próximos | `fit-content`, `max-width: 100%`, `align-self: center` | `min-width: 100%` |
| `cadastro-compacto` | Poucas colunas, tipo/subtipo | `lst-page--cadastro-compacto`, grade `table-layout: auto` | conforme compacto |
| `conteudo-amplo` | Coluna longa dominante | `lst-page--lista-conteudo-amplo` + `lstSgeGradeColunas` | `width: 100%` na grade fixa |
| `teto-fixo` | Operacional largo (auditoria, fila e-mail) | `min(100%, Nrem)` ou classe dedicada | painel 100% do teto |
| `operacional-largo` | Ocorrência operacional, mapa densidade | `width: 100%` na página | painel 100% |
| Legado hug | Menu não migrado SGE | `@lista-card-hug-escalas` | não batch SGE |

3. **Não** substituir `fit-content` → `100%` em massa. **Não** usar `fit-content` onde o catálogo fixa `operacional-largo` ou `teto-fixo`.

## Anti-padrões (ver skill `diagnostico-consultas-duplicadas`)

- `resolve: { prefetch }` + `lstSgeViewport` na mesma rota.
- `agendarPrimeiraCargaLista` em telas com viewport que mede capacidade ≠ `TAMANHO_PAGINA_LISTA_PADRAO` — preferir `prepararEstadoPrimeiraCargaLista` + `aplicarTamanhoPaginaListaSge` (referência: `auditoria-list`, catálogo teste de fogo 2).
- Script/regex em `LISTA_HOST_ESTILOS` de várias telas sem classificação por modo.
- Dois subagents analisando o mesmo escopo visual.

## Fonte canónica

Rule `@hug-estilo-AppCondominium` — checklist lst, vertical/viewport. Contradições: `docs/mdatec-metodologia/contradicoes-rules-pendentes.md`.