# MDATEC 1.1.0 — aplicar no ambiente local

## O que já está no AppCondominium (sem materializar)

- `scripts/mdatec-validators/` — contratos `ui-sge.json`, engine, fixtures +/-, `run-contracts.mjs`
- `scripts/mdatec-verify.mjs` — wrapper local (selftest hooks + contratos + scan)
- `scripts/mdatec-11-install-central.mjs` — instalação na fonte `MDATEC-Metodologia`
- `scripts/mdatec-11-payload/` — fonte completa do pacote

## Passos (utilizador — fora do Agent ou com `APP-AUTORIZAR`)

1. Central:
   ```text
   node scripts/mdatec-11-install-central.mjs
   ```
   (definir `MDATEC_CENTRAL_ROOT` se o clone não for irmão de `appCondominium`.)

2. Materializar App:
   ```text
   node <MDATEC-Metodologia>/scripts/mdatec-materialize.mjs --target <appCondominium> --force-same-version
   ```

3. Validar:
   ```text
   node scripts/mdatec-verify.mjs
   ```

4. Catálogo: fundir `catalogo-lista-fila-email.fragment.json` em `docs/mdatec-metodologia/catalogo-referencias-homologadas.json` (`JSON.parse` antes de gravar).

5. SCO: repetir materialização quando o repositório SCO existir no workspace.

## Grants típicos

```text
APP-AUTORIZAR: .cursor/hooks/, docs/mdatec-metodologia/catalogo-referencias-homologadas.json | MDATEC 1.1.0 materializar | 2h
```

Sem CI/GitHub/commits — conforme aprovação do pacote.