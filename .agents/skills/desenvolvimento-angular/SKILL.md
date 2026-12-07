---
name: desenvolvimento-angular
description: Convensões Angular no monorepo AppCondominium (standalone, Cadastros SGE, OnPush quando aplicável). Use em implementação ou revisão de código em frontend/src/app.
disable-model-invocation: true
---

# Desenvolvimento Angular — AppCondominium

## Antes de editar

Verificar `docs/mdatec-metodologia/arquivos-protegidos.json`.

## Convenções

- Features em `frontend/src/app/features/`; shared só com autorização.
- Cadastros SGE: shell no componente (`lst-wrapper` / `cad-wrapper`); rota listada em `cadastros-visual-sge.routes.ts`.
- Listagens: contrato em `@hug-estilo-AppCondominium` (não copiar aqui).
- Ficheiros grandes: Grep + Read com offset.
- Testes: manter/ajustar `*.spec.ts` da feature quando alterar comportamento.

## UI e dimensionamento

- Forms: grades `form-grid` proporcionais ao conteúdo (skill `padronizacao-formularios`); não assumir classes de outros repositórios.
- Ícones: usar nomes suportados por `app-icone`; confirmar existência antes de encerrar.
- Build ok **não** substitui validação visual (skill `validacao-visual-ux`).

## Critérios de aceitação

- Escopo limitado aos ficheiros autorizados.
- Shared protegido intocado ou com qualidade aprovada.