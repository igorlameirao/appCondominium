---
name: tabelas-paginacao-responsiva
description: Paginação dinâmica, viewport lstSgeViewport, colunas e tolerância de pageSize em listagens AppCondominium.
disable-model-invocation: true
---

# Tabelas e paginação responsiva

## Fluxo canónico (regra)

Consultar `@hug-estilo-AppCondominium`: `agendarPrimeiraCargaLista`, `ajustarTamanhoPaginaLista`, `executarConsultaListaPaginada`, tolerância ±1 linha.

## Verificações

- Overlay só na tabela; dados anteriores esmaecidos.
- `tamanhoPaginaChange` não dispara 2ª consulta após render sem necessidade.
- Colunas: `lstSgeGradeColunas` só com conteúdo amplo; compacta sem directive.
- `listaViewportHomologada`: comportamento técnico — não confundir com homologação UX no catálogo.

## Grade embutida em formulário/consulta (`cad-card`)

Para tabelas **dentro** de detalhe (ex. plantões no lote), não listagem `lst-page`:

1. Copiar alocação de colunas de listagem homologada do mesmo domínio (ex. `plantao-escala-list`) — CSS **local** no componente, não global.
2. `table-layout: fixed`, `width: 100%`, `min-width: 0`; evitar `min-width: min-content` que force scroll horizontal.
3. Área de scroll: `overflow: auto`, teto `max-height` proporcional (`min(58dvh, 40rem)` ou similar); **não** cadeia `flex` no card que comprima a área (ver ciclo lote geração detalhe).
4. Cabeçalho sticky: classe `lst-grade` global já aplica `position: sticky` no `thead`.

## Diagnóstico

- Diagnóstico HTTP: skill `diagnostico-consultas-duplicadas` (utilitários locais, se existirem).