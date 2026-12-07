# Política de regressões — AppCondominium (MDATEC v1.0)

## Precedência

1. Pedido explícito do utilizador.
2. Entrada **homologada** no catálogo JSON (`homologacaoVisual` / `homologacaoFuncional` confirmadas).
3. Rules `.cursor/rules/` (Hug, armazenamento, etc.).
4. Skills `.cursor/skills/`.

## Impacto indireto

Alterações em CSS shared, `app.component`, combobox, paginação ou lista-sge podem alterar telas não tocadas no diff. Exigir grep de consumidores e `mdatec-qualidade` em mudanças de risco alto.

## Checklist resumido

- Consultas duplicadas / pageSize (skill `listagens-sge-viewport`).
- Scroll de lista e viewport (`listagens-sge-viewport`).
- Obrigatórios no controle, não na label (`campos-obrigatorios`).
- Build ok **não** implica homologação visual.
- Índice: `INDICE-mdatec.md`.

