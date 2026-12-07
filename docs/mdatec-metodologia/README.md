# Metodologia MDATEC — AppCondominium

Integração piloto da metodologia corporativa. Versão materializada: ver [`.mdatec/version.lock`](../../.mdatec/version.lock).

## Ficheiros

| Ficheiro | Função |
|----------|--------|
| `INDICE-mdatec.md` | Roteiro sob demanda (skills, evidências, delegação) |
| `catalogo-referencias-homologadas.json` | Candidatos e homologações |
| `arquivos-protegidos.json` | Paths com `APP-AUTORIZAR` |
| `politica-regressoes.md` | Precedência e regressões |
| `politica-testes-backend.md` | Tier A/B/C testes .NET |
| `incidentes-piloto-chamados.md` | Lições locais do piloto Chamados |
| `homologacao-hooks-v1.md` | Testes dos hooks |

## Comandos do utilizador

Ver [`.cursor/mdatec/README-hooks.md`](../../.cursor/mdatec/README-hooks.md).

## Atualização da metodologia central

1. Nova tag no repo central.
2. `node <central>/scripts/mdatec-materialize.mjs --target <este-repo>`.
3. Selftest + diff-lock.
4. Commit quando autorizado.
