---
name: prevencao-regressoes
description: Checklist de regressão AppCondominium — arquivos protegidos, catálogo homologado, impacto indireto em listagens. Use antes de concluir tarefa ou na revisão mdatec-qualidade.
disable-model-invocation: true
---

# Prevenção de regressões

## Antes de editar (orquestrador/implementador)

1. Ler `docs/mdatec-metodologia/arquivos-protegidos.json`.
2. Se match → autorização + grep consumidores + `mdatec-qualidade`.

### JSON de governança (obrigatório antes de gravar)

Em `catalogo-referencias-homologadas.json` e `arquivos-protegidos.json`:

1. **Validar sintaxe** do fragmento ou ficheiro completo (`JSON.parse`) **antes** de `Write`/`StrReplace` persistir.
2. Hooks V1 (`validateMetodologiaJson` em `mdatec-policy.mjs`): JSON inválido → **fail-closed** em mutações de metodologia.
3. Após editar: `node packages/validators/validate-governance-json.mjs <repo>` e `node packages/validators/validate-catalog-references.mjs <repo>` quando alterar entradas do catálogo.
4. Encerramento: `node scripts/mdatec-verify.mjs` (hooks + contratos UI)
5. Encerramento governança: `node .cursor/hooks/mdatec-selftest.mjs`

### Referências entre sistemas

- Skills e agents **não** devem presumir classes, rotas ou ficheiros de outro produto (ex. legado SCO).
- Antes de citar recurso técnico em implementação: `grep` no projeto ativo ou entrada no catálogo local com caminho existente.

## Gate operacional (O)

Antes de migração visual em features operacionais ou entradas `operacional-legado` / `tipoEntrega: restauracao` no catálogo: **parar** — migração SGE só com pedido explícito.

## Paliativos e correção estrutural

- Após fix estrutural homologado: rever se tolerâncias, timers, debounces ou guards adicionados na investigação ainda são necessários — **remover** o que for redundante.
- Não aceitar acúmulo de camadas “por precaução” sem evidência.

## Após diff

1. Comparar com entradas em `catalogo-referencias-homologadas.json` (**candidato** ≠ homologado).
2. Shared/CSS/shell alterado? Listar telas Cadastros afetadas.
2a. Form/lista migrados? Confirmar **prefixo** em rotas alinhado ao miolo SGE.
3. Aplicar checklist em `politica-regressoes.md`.
4. Documentar em `contradicoes-rules-pendentes.md` se rule ≠ código (não “corrigir” sozinho).

## Aceitação

- Nenhuma regressão conhecida sem mitigação ou aceite do usuário.
- Homologação visual **não** inferida de build/testes.
- Alterações em governança: nível **T** — JSON + selftest antes de encerrar.

Índice operacional: `docs/mdatec-metodologia/INDICE-mdatec.md`.
