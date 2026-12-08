# Índice operacional MDATEC (sob demanda)

Consultar **após** triagem no orquestrador. Não carregar este ficheiro inteiro em tarefas triviais.


## Validadores locais (1.1)

| Comando | Uso |
|---------|-----|
| `node scripts/mdatec-verify.mjs` | Selftest hooks + contratos + scan `features/` |
| `node scripts/mdatec-validators/run-contracts.mjs --selftest` | Fixtures +/- apenas |

Estados de entrega: IMPLEMENTADO → VALIDADO_TECNICAMENTE → homologação V/R/F (utilizador).

## Skills por gatilho

| Gatilho | Skill |
|---------|--------|
| Form / casca `cad-*` / migração visual | `padronizacao-formularios` |
| Lista, viewport, pageSize, HTTP duplicado | `listagens-sge-viewport` |
| Homologação UI / pré-entrega visual | `validacao-visual-ux` |
| Protegidos, catálogo, impacto shared | `prevencao-regressoes` |
| Obrigatórios no controle | `campos-obrigatorios` |
| Combobox shared | `combobox-personalizada` |

## Evidências (tipos)

| Tipo | Uso |
|------|-----|
| Hipótese | Ainda não comprovada — declarar como tal |
| Código | leitura estática, diff, grep, spec que exercita o trecho |
| Execução | build, `dotnet test`, rede, logs, browser |
| Homologação | aceite explícito do utilizador |

**Proibido** apresentar hipótese como causa comprovada. Build/teste **não** substituem homologação visual (V) nem funcional de negócio (F).

## Pré-entrega proporcional

| Nível | Quando |
|-------|--------|
| **T** | Sempre com edição de código — build/teste; `JSON.parse` em governança |
| **E** | Form/lista/migração — árvore de classes vs catálogo; ícones em `icone.ts` |
| **B** | Shell / duplo card — `app.component` + rotas |
| **C** | Mapa, RBAC, grade embutida |
| **V / R** | Só utilizador |
| **F** | Fluxo de negócio — execução real ou aceite; diferenciar compilação, testes Tier A/B e binário em uso |

Detalhe checklist visual: skill `validacao-visual-ux`.

## Backend (AppCondominium)

Ver [`politica-testes-backend.md`](politica-testes-backend.md): Tier A (InMemory/CI), Tier B (`MySqlIntegration`), homologação funcional.

## Delegação e subagents

| Classe | Subagents |
|--------|-----------|
| Simples | Nenhum — orquestrador executa |
| Média | No máximo `mdatec-angular` **ou** `mdatec-ux-ui` |
| Complexa (protegidos, shared, conflito catálogo) | Especialistas + `mdatec-qualidade` |

Se `Task`/subagent **indisponível:** registar limitação; orquestrador assume implementação **e** revisão com as mesmas validações (build, spec, grep impacto) — **não** simular saída YAML de revisor independente.

## Aprendizado contínuo

Após homologação do utilizador ou defeito estrutural comprovado: rever iterações (incl. paliativos descartados). Princípio reutilizável → consolidar em skill/rule **existente** (ex. `listagens-sge-viewport`) se faltar cobertura; caso específico → [`incidentes-piloto-chamados.md`](incidentes-piloto-chamados.md) ou nota no catálogo. Evitar nova camada de governança.

## Espelhos de ferramentas

- **Canónico:** `.cursor/` + `docs/mdatec-metodologia/`.
- **`.codex/`:** hooks Codex (`.codex/hooks.json`) — sincronizar manualmente após materialização; **não remover**.
- **`.agents/skills/`:** cópia opcional; não é fonte de verdade.