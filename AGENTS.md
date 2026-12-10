# AppCondominium — guia para o Agent

Sistema multi-tenant (.NET 8 + Angular 18 + Flutter). Metodologia MDATEC materializada — versão em [`.mdatec/version.lock`](.mdatec/version.lock).

## Orquestrador

Rule permanente: **`mdatec-orquestrador-appcondominium`** ([`.cursor/rules/mdatec-orquestrador-appcondominium.mdc`](.cursor/rules/mdatec-orquestrador-appcondominium.mdc), `alwaysApply: true`).

Índice sob demanda: [`docs/mdatec-metodologia/INDICE-mdatec.md`](docs/mdatec-metodologia/INDICE-mdatec.md)

- Catálogo: [`docs/mdatec-metodologia/catalogo-referencias-homologadas.json`](docs/mdatec-metodologia/catalogo-referencias-homologadas.json)
- Protegidos: [`docs/mdatec-metodologia/arquivos-protegidos.json`](docs/mdatec-metodologia/arquivos-protegidos.json)
- Testes backend: [`docs/mdatec-metodologia/politica-testes-backend.md`](docs/mdatec-metodologia/politica-testes-backend.md)

## Agents (`.cursor/agents/`)

| Agent | Uso |
|-------|-----|
| `mdatec-ux-ui` | UX/design system Hug, listagens/forms |
| `mdatec-angular` | Implementação Angular no escopo |
| `mdatec-qualidade` | Revisão independente (preferir somente leitura) |

Composer 2.5 Standard; exceção Task só com `APP-SUBAGENT` do utilizador.

**Pré-entrega Angular (nível T):** executar `ng build --configuration=production` em `frontend/`. Detalhe de budgets e CSS: [`INDICE-mdatec.md` § Frontend (Angular)](docs/mdatec-metodologia/INDICE-mdatec.md).

## Skills (`.cursor/skills/`)

`listagens-sge-viewport`, `validacao-visual-ux`, `padronizacao-formularios`, `combobox-personalizada`, `campos-obrigatorios`, `prevencao-regressoes` — carregar pelo INDICE (mínimo necessário).

## Rules sob demanda

| Tarefa | Rule |
|--------|------|
| Estilo web | `@hug-estilo-AppCondominium` |
| Mobile | `@hug-estilo-mobile` |
| Card hug | `@lista-card-hug-escalas` |
| Armazenamento S3 | `@arquitetura-armazenamento-appcondominium` |

## Materialização

Fonte oficial: repositório `MDATEC-Metodologia`. `node scripts/mdatec-materialize.mjs --target <este-repo>` (ver `docs/integracao-novo-sistema.md` no central).