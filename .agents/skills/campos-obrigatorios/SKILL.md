---
name: campos-obrigatorios
description: Contorno vermelho em campos obrigatórios vazios/inválidos em forms SGE (controle, não form/card). Use em formulários cad-wrapper/lst-wrapper.
disable-model-invocation: true
---

# Campos obrigatórios

## Contrato (fonte: `@hug-estilo-AppCondominium`)

- Contorno `1px solid` `#dc3545` (`--cad-campo-erro`) no **controle** desde a abertura se vazio/inválido (input, select, textarea, `.combo-input`).
- **Não** depender de `ng-touched`, blur ou Gravar.
- **Nunca** borda vermelha em `form`, `.cad-card`, aba ou `form-group` como caixa.
- CSS em `cadastro.css` + `combobox-sge.css`.

## Verificação qualidade

- Obrigatório com asterisco no rótulo (`.cad-obrigatorio`).
- Tema claro/escuro: token `--cad-campo-erro`.