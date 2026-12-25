# Branch `52-vagas-de-estacionamento` — encerramento e pendências conhecidas

Documento de apoio ao versionamento (homologação funcional concluída). RDS AWS é **apenas desenvolvimento** e já reflete as migrações aplicadas neste ciclo.

## Pendências conscientes (sem correção neste encerramento)

### `schema.sql` — tabela `Banco`

- `database/schema.sql` mantém modelo legado (`CodigoBanco` como PK).
- EF Core, RDS dev e migrações recentes usam `IdBanco`, `ISPB`, `Ativo`.
- **Impacto:** ambientes criados só a partir de `schema.sql` podem divergir; RDS dev e testes com migrações estão alinhados ao modelo atual.
- **Follow-up sugerido:** alinhar `Banco` (e dependentes) em `schema.sql` num PR dedicado.

### Banner — teste E2E / integração MySQL + S3

- `AppBannerPublicacaoMySqlIntegracaoTests` falha em ambiente sem credenciais IAM/S3 (EC2 metadata); MySQL do teste segue válido.
- Módulo banner **não** foi alterado neste ciclo de veículos/unicidade.
- **CI/local:** exige perfil AWS ou exclusão/condição do teste Tier B em pipeline sem secrets.

### CBX-01 — listagens morador encomenda

- Exceção catalogada em `docs/mdatec-metodologia/listagem-sge-carregamento-consulta.md` (`morador-encomenda-list`, `morador-encomenda-autorizacoes-list`).
- Contratos `mdatec-verify` podem reportar CBX-01 até decisão de produto ou refatoração dessas telas.

## Ferramentas MySQL (substituto de `diag-runner` / `banco-schema-probe`)

Scripts SQL versionados em `database/scripts/` (ex.: `20261224_unidade_bloco_unicidade_diagnostico.sql`) e migrações em `database/migrations/`.

Operações ad hoc e diagnósticos repetíveis: **`WebApi/AppCondominium.Tools`** (User Secrets `app-condominium-api-2026`), por exemplo:

- `diagnose-unidade-bloco-unicidade`
- `probe-veiculo-modulo`, `inspect-veiculos-modulo`, `migrate-veiculos-modulo`, …
- `migrate-auditoria`, `inspect-auditoria`

Pastas locais `database/scripts/diag-runner/` e `database/scripts/banco-schema-probe/` ficam **fora do Git** (`.gitignore`); podem permanecer no disco para uso pessoal.

## Homologação SQL (manter no repositório)

Scripts de reparo/login e cenários de teste, p.ex. `database/scripts/20261218_login_danilombravo_*.sql`, são registos de homologação — **versionados** conforme pedido.