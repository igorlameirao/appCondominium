# Incidentes estruturais — piloto Chamados (projeto)

Notas **locais** (não regra universal). Princípios reutilizáveis foram consolidados em `listagens-sge-viewport`.

| Incidente | Evidência | Aprendizado |
|-----------|-----------|-------------|
| Ícone `tag` inexistente em `icone.ts` → círculo vazio | Código + homologação categoria | Validar ícone em `icone.ts` antes de homologar form (nível E) |
| `medirAlturaLinha` MAX inflava capacidade; rodapé ≠ linhas | Reprovação homologação lista + specs | Capacidade estrutural; não MAX de todas as `tr`; ver skill consolidada |
| Reload síncrono `carregar()` antes de `pageSize` atualizado | Código `lista-sge-pagina.util.ts` | `queueMicrotask` + `carregar(tamanho)`; sequência HTTP obsoleta |
| MySQL tests passavam sem execução | Tier B omitido contava como pass | SkippableFact; política Tier B |
| Catálogo só categoria; controle chamados sem referência | Gap homologação módulo | Entradas homologadas MDATEC 1.0.5 no catálogo JSON |