# Scripts SQL e ferramentas MySQL

## Scripts nesta pasta

- **Diagnóstico antes de migração:** `20261224_unidade_bloco_unicidade_diagnostico.sql` → depois `database/migrations/20261224_unidade_bloco_unicidade.sql`.
- **Homologação / cenários dev:** scripts `20261218_login_*`, catálogos veículo, índices pontuais — ver nome e cabeçalho de cada ficheiro.

## Diagnóstico e migração via aplicação

Preferir **`WebApi/AppCondominium.Tools`** (connection string em User Secrets) em vez de projetos ad hoc em subpastas locais:

| Comando (args) | Uso |
|----------------|-----|
| `diagnose-unidade-bloco-unicidade` | Mesmas checagens do script de diagnóstico de unicidade |
| `migrate-veiculo-catalogo`, `migrate-veiculos-modulo`, … | Migrações modularizadas veículos |
| `migrate-auditoria`, `inspect-auditoria` | Módulo auditoria |

```text
dotnet run --project WebApi/AppCondominium.Tools -- diagnose-unidade-bloco-unicidade
```

Subpastas `diag-runner/` e `banco-schema-probe/` são utilitários de sessão — ignoradas pelo Git; não duplicar lógica nova aí.