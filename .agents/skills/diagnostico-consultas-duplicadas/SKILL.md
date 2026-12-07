---
name: diagnostico-consultas-duplicadas
description: Diagnostica consultas HTTP duplicadas em listagens SGE (prefetch, viewport, menu lateral, última página). Use em bugs de carregamento ou revisão qualidade.
disable-model-invocation: true
---

# Diagnóstico de consultas duplicadas

## Sintomas

- Duas `getPaged` na abertura.
- Consulta ao expandir/recolher menu lateral.
- Consulta desnecessária na última página.
- Overlay após dados já visíveis.

## Causas frequentes

- `resolve: { prefetch }` **com** `lstSgeViewport`.
- `tamanhoPaginaChange` após pageSize do resolver ≠ capacidade medida.
- **`agendarPrimeiraCargaLista` antes do viewport** + `ajustarTamanhoPaginaLista` com `itensCarregados === 0` → 2ª `getPaged` com os mesmos parâmetros (comprovar com rede/F12 antes de patch).
- ResizeObserver reemitindo sem tolerância (`TOLERANCIA_CAPACIDADE_PAGINA_LISTA`).
- OnPush sem `markForCheck` após HTTP (dados “só após clique”).

## Após reprovação funcional

1. **Evidência de execução** (rede, timestamps, sequência de eventos) **antes** de nova intervenção.
2. Ordem: diagnosticar → comprovar → corrigir na **origem** → validar.
3. Não empilhar tolerâncias, guards, resolvers, overlays ou timers sem remover o mecanismo que falhou.
4. Ao alterar fluxo de consulta, **preservar** overlay homologado (`app-list-loading-overlay`, grade de medição, rodapé sem “0 registros” durante 1ª carga).

## OnPush — UI presa após HTTP (telas operacionais, não listagens SGE)

**Sintoma:** combo/overlay permanece em «Carregando…» / «Consultando registros...» até o usuário clicar na página — estado interno já correto.

**Passo 1 (padrão):** `ChangeDetectorRef.markForCheck()` no host OnPush após cada `subscribe` (sucesso/erro/`finalize`), inclusive em filhos expostos via `@Input` setter quando o pai atualiza bindings.

**Passo 2 (condicional — só após diagnóstico):** Se o sintoma persistir **e** estiverem descartadas causas de consulta duplicada/viewport/prefetch, no **host da feature** (não em shared):

```typescript
private notificarAposHttp(): void {
  this.cdr.markForCheck();
  queueMicrotask(() => this.cdr.detectChanges());
}
```

Usar **apenas** nos callbacks HTTP que atualizam UI visível (combos `remoteLoading`, overlay de composição, etc.). **Não** é solução obrigatória nem para aplicar em massa em listagens SGE nem em `list-loading-overlay` shared sem autorização.

**Passo 3 (filho OnPush opcional):** componente filho com `loading`/`@Input` setter pode repetir `markForCheck` + microtask `detectChanges()` **só na feature** quando o overlay filho não refletir a mudança.

**Referência:** entrada correspondente no catálogo local, se existir.

## Ferramentas

- Instrumentação de listagem: só citar flags/utilitários **presentes no projeto** (`grep` por `diag`, `LST_DIAG`, `lista-sge` no frontend).
- Rede/F12 e contagem de requests permanecem o método primário.
- Scripts em `scripts/` do repositório ativo, quando existirem.

## Saída

Sequência de requests, origem provável, ficheiro a ajustar (preferir feature; shared só com autorização).