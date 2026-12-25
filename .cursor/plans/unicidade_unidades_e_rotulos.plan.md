---
name: Unicidade unidades e rótulos
overview: Unicidade real no MySQL (Numero NOT NULL, IdBloco sempre opcional, índice funcional) e validação centralizada nos repositórios existentes; unicidade de Bloco.Descricao por condomínio (trim + case-insensitive); descrição canônica «Unidade»; sem rotas /validado.
todos:
  - id: sql-diagnostico
    content: Script diagnóstico Unidade (duplicatas, Numero NULL) + Bloco.Descricao duplicada (trim/case); resolução manual pré-migração
    status: completed
  - id: migration-unique
    content: Migração Numero NOT NULL + IdBloco NULL + UNIQUE unidade + UNIQUE bloco (LOWER(TRIM(Descricao))) + schema.sql
    status: completed
  - id: validacao-centralizada
    content: UnidadeGravacaoRegras + BlocoGravacaoRegras nos repositórios existentes; IdBloco sempre opcional; sem rotas /validado
    status: completed
  - id: unidade-exibicao
    content: Simplificar UnidadeExibicao; AuthController distinct IdUnidade; remover sufixo colisão
    status: completed
  - id: angular-unidade-ui
    content: Numero obrigatório; IdBloco sempre opcional (condomínios mistos); erros API; auditoria textos Apto
    status: completed
  - id: flutter-tests-ux
    content: Alinhar demo/testes Flutter; fallbacks de exibição
    status: completed
  - id: tests-tier-a
    content: Tests unicidade API + integração MySQL (unidade com/sem bloco + bloco descricao); AuthMinhasUnidadesDescricao; UnidadeExibicaoTests
    status: completed
isProject: false
---

# Plano — Unicidade cadastral, descrição canônica e nomenclatura «Unidade» (aprovado + alterações definitivas)

Decisões mantidas: remover sufixo `#IdUnidade` por colisão após unicidade + dedupe de vínculos; padronizar «Unidade»; preservar vínculos/RBAC; sem merge automático; sem rotas `/validado`; Numero NOT NULL; índice funcional; teste MySQL real obrigatório; helper estático.

## Alterações definitivas (aprovação da implementação)

1. **IdBloco sempre opcional**, independentemente da existência de blocos no condomínio. **Condomínios mistos permitidos.** Eliminada a regra EXISTS/COUNT de blocos.
2. **Unicidade da descrição dos blocos** no mesmo condomínio, API e MySQL, considerando espaços nas extremidades e maiúsculas/minúsculas.
3. Unicidade de blocos no **diagnóstico SQL**, **migração**, **validações de cadastro/edição** e **testes reais MySQL**.

---

## 1. Unicidade cadastral

### 1.1 Diagnóstico SQL (antes de qualquer DDL)

Incluir: duplicatas de unidade com/sem bloco; `Numero` NULL; `IdBloco` inválido; `IdBloco = 0`; **blocos com `LOWER(TRIM(Descricao))` duplicado no mesmo condomínio**.

Se houver inconsistências: apresentar registros e **pedir autorização** antes de corrigir. Sem DELETE/merge automático.

### 1.2 Migração MySQL

1. Dados corrigidos manualmente se necessário.
2. `Unidade.Numero NOT NULL`; `Unidade.IdBloco NULL`.
3. Índice funcional: `UNIQUE (IdCondominio, (IFNULL(IdBloco, 0)), Numero)`.
4. Índice funcional em Bloco: `UNIQUE (IdCondominio, (LOWER(TRIM(Descricao))))`.
5. Fallback coluna gerada só se o índice funcional falhar.

### 1.3 Validação API — rotas existentes

- `UnidadeGravacaoRegras`: Numero obrigatório; unicidade `(IdCondominio, IdBloco, Numero)` com IdBloco NULL; IdBloco pertence ao tenant **se informado**. **Não** exigir bloco.
- `BlocoGravacaoRegras`: Trim da descrição; unicidade case-insensitive por condomínio.
- Hooks: `UnidadeRepository`, `BlocoRepository`, `UnidadeOperacoesController`.

### 1.4 IdBloco

Sempre opcional. UI: combo de bloco **não** obrigatória; número obrigatório.

---

## 2. Descrição das unidades

Simplificar `UnidadeExibicao` (sem sufixo de colisão). `minhas-unidades`: GroupBy IdUnidade. Unicidade de `Bloco.Descricao` elimina colisão visual entre blocos distintos.

---

## 3. Padronização «Unidade»

Default em `UnidadeExibicao`; remover «Apto» em produção; demos/specs Angular/Flutter.

---

## 4–7. Simplificação, riscos, testes, sequência

Validação nos repositórios; testes Tier A + **MySQL real** (unidade com/sem bloco + bloco descricao trim/case). Sequência: diagnóstico → (autorização se inconsistência) → migração → código → testes.

**Fora de escopo:** APK, commit, push, PR, deploy, merge de unidades, RBAC/vínculos.

## Pendências pós-homologação (2026-12-24)

- **CBX-01** em `morador-encomenda-list` e `morador-encomenda-autorizacoes-list`: exceção catalogada em [listagem-sge-carregamento-consulta.md](docs/mdatec-metodologia/listagem-sge-carregamento-consulta.md); sem alteração neste ciclo.
- **`schema.sql` × `Banco`:** repositório ainda com modelo legado; alinhar em migração dedicada (ver relatório de divergência).
