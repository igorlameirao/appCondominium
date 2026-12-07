# Hooks MDATEC — AppCondominium (v1.0)

Motor: `node .cursor/hooks/mdatec-policy.mjs`. Governança: `docs/mdatec-metodologia/arquivos-protegidos.json`. Perfil: `.mdatec/project.json`.

## Comandos (uma linha, só o utilizador)

- `APP-AUTORIZAR: path1, path2 | finalidade | 2h` — editar protegidos (máx. 8h); **vinculado ao `repoKey` do workspace**
- `APP-GIT-COMMIT: finalidade | 45m` — fluxo git commit autorizado
- `APP-GIT-PR: finalidade | 60m` — fluxo PR (push, gh)
- `APP-SUBAGENT: modelo-slug | agentes-csv-ou-* | finalidade | 30m` — exceção de modelo na Task
- `APP-REVOGAR: todas` | `protegidos` | `git-commit` | `git-pr` | `subagent` | `<id>`
- `APP-HOOKS-PAUSA: motivo | 30m` — pausa emergência

Concessões incluem `repoKey` e `systemId`; o Agent não pode autoautorizar. Comandos `SCO-*` **não** valem neste projeto.

## Teste

`node .cursor/hooks/mdatec-selftest.mjs`

## Recuperação

Renomear `.cursor/hooks.json` ou apagar `.cursor/mdatec/hooks.pausa`. Shell com `MDATEC_HOOKS_DISABLE` é bloqueado no Agent.

## Limitações (técnicas inevitáveis)

| Área | Limite |
|------|--------|
| Tab / edição manual | Fora do `preToolUse` |
| Scripts npm/make | Git sem token `git`/`gh` visível na linha pode escapar ao matcher |
| MCP sem path | Mutações sem path explícito |
| Task / modelo | Bloqueia `model` não-Composer-2.5-Standard sem `APP-SUBAGENT` |
| JSON metodologia inválido | Deny mutações/Task até corrigir catálogo/protegidos |
| Multi-repo workspace | Fail-closed em mutações se ambíguo; grant válido só no `repoKey` emitido |
| Finalidade `APP-AUTORIZAR` | Auditoria humana; hooks não comparam finalidade ao diff — ver orquestrador § 4a |

Operações destrutivas (`push -f`, `reset --hard`, …) e `--no-verify` permanecem **sempre** bloqueadas.