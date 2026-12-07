---
name: combobox-personalizada
description: Combobox digitável SGE e pesquisa híbrida remota+local. Use ao adicionar ou revisar combos web/mobile.
disable-model-invocation: true
---

# Combobox personalizada

## Implementação (adaptar paths ao sistema ativo)

- Web: componente shared de combobox digitável (**protegido** no AppCondominium — `APP-AUTORIZAR` antes de editar).
- Estilos de campo: CSS shared da combo (não borda/estilo local da tela).
- Doc de layout (quando existir no sistema): referência visual da combobox.
- **Algoritmo híbrido (fonte reutilizável):** `references/hybrid-remote-search.angular.ts` e `references/hybrid-remote-search.flutter.dart` neste skill — copiar/adaptar; não reinventar debounce/sessão na feature.

## Pesquisa híbrida (aprovada)

Contrato: remoto a partir de `minLength` (tipicamente 3); pai informa `totalCount` do lote (ex. `remoteTotalCount`).

| Situação | Ação |
|----------|------|
| Termo &lt; mínimo | Limpar lista; sem remoto (ou notificar pai para cancelar) |
| Sem lote carregado / termo fora do escopo (prefixo) | Remoto (debounce) |
| Lote **completo** (`items.length >= totalCount`) e termo no escopo | Refinar **local**; sem nova requisição |
| Apagar caracteres ainda no escopo do lote completo | Reutilizar lote; filtrar local |
| Lote **incompleto** e termo ≠ consulta carregada | Novo remoto |
| Termo **idêntico** ao da consulta remota | Exibir lote **integral** (critério do servidor; não reaplicar `contains` e descartar itens) |

Critério de texto local ≡ remoto: normalizar (NFD/sem diacríticos, lower, trim) + `includes`. Debounce, cancelamento de respostas obsoletas (seq) e isolamento por chave de contexto são obrigação do shared — **não** duplicar na tela.

## Regras de uso

- UF e demais combos SGE: componente customizado (não `select` nativo), salvo exceção já homologada no sistema.
- **Não** duplicar debounce/cache/híbrido na feature.
- Filtros: opções via API de combo independente da grade quando aplicável (rule de estilo do sistema).
- Listas paginadas: propagar `totalCount`; se a API devolver lista completa do filtro, `totalCount = items.length`.

## Aceitação

- Estilos de campo só no CSS shared da combo/cadastro.
- Híbrido: lote completo não gera HTTP ao digitar/apagar no escopo; incompleto ou fora do escopo gera novo remoto.
- Regressão: modo só-local e `fetchItems` (quando existir) permanecem corretos.

## Homologação de origem

AppCondominium — pesquisa híbrida aprovada pelo responsável na evolução MDATEC **v1.0.4**, com ressalvas em testes manuais de lotes incompletos, Encomendas e Flutter (ver catálogo local do sistema).
