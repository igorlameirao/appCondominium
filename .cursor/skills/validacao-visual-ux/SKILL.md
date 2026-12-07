---
name: validacao-visual-ux
description: Validação visual UX em telas SGE (viewports, sidebar, filtros, grade). Use quando o usuário pedir revisão visual ou antes de declarar tarefa UI concluída.
disable-model-invocation: true
---

# Validação visual UX

## Validação estrutural × visual

| Tipo | O que cobre | Conclusão permitida |
|------|-------------|---------------------|
| **Estrutural** | Classes, casca `cad-*`/`lst-*`, rotas, componentes padronizados, ícones **existentes no projeto** (`grep` em `icone` / catálogo de nomes), build | OK técnico/estrutural — **não** equivale a harmonia visual |
| **Visual** | Proporcionalidade, densidade, espaços vazios, harmonia entre controles, responsividade percebida | Só com interface renderizada (browser/print do utilizador) ou pedido explícito; senão listar **pendências objetivas** |
| **Homologação** | Aceite formal no catálogo | **Somente** o utilizador — nunca promover `candidato` → homologado automaticamente |

**Sem acesso à UI renderizada:** não afirmar que proporcionalidade ou harmonia foram comprovadas.

## Princípio universal de dimensionamento

O dimensionamento da interface deve ser **proporcional** à complexidade, quantidade e natureza das informações, respeitando identidade visual e componentes homologados **do sistema ativo**.

Formulários (orientação — **não** regras rígidas de px ou contagem de colunas):

- Não ocupar toda a largura disponível sem necessidade.
- Dimensionar o container ao conteúdo (ex.: `max-width` opt-in no `cad-page` ou grade local, como em referências do catálogo).
- Distribuir campos conforme finalidade e volume esperado; evitar campos excessivamente largos ou estreitos.
- Aproveitar o horizontal em telas maiores; evitar quebras de linha desnecessárias e vazios excessivos.
- Manter alinhamento, equilíbrio e hierarquia; empilhar naturalmente em resoluções menores; **sem** rolagem horizontal indesejada.

Avaliar cada contexto com bom senso, referências do [catálogo](docs/mdatec-metodologia/catalogo-referencias-homologadas.json) e recursos **verificados** no repositório (`grep` antes de citar classe, token ou ficheiro).

## Pré-entrega (proporcional ao risco)

Alinhar com rule `mdatec-orquestrador-appcondominium` § Pré-entrega. Resumo:

| Tipo | Quem valida | Agent pode fazer |
|------|-------------|------------------|
| **Técnica** | Build/testes | `ng build`, lint se relevante |
| **Estrutural** | Agent (níveis E/B/C/O) | Greps casca/shell; compare referência do catálogo; confirmar ícones usados existem |
| **Visual** | **Utilizador** | Listar pendências objetivas — **nunca** homologar |
| **F — Funcional** | Utilizador (salvo teste/spec que reproduz o fluxo) | Declarar não executado; build genérico **não** basta |
| **R — Responsiva** | Utilizador ou pedido explícito | Browser/prints só se pedido; pageSize/viewport exigem evidência de execução |

**T** (técnico) aprovado **não implica** V, F ou R resolvidos.

## Referências (AppCondominium — verificar existência no catálogo local)

- Catálogo: `docs/mdatec-metodologia/catalogo-referencias-homologadas.json` (preferir entradas `statusHomologacao: homologado` quando existirem; senão `candidato` com ressalva).
- Form simples com grade local: `form-municipio-padrao-simples`, `form-condominio-referencia-oficial`.
- Piloto em evolução: `form-categoriachamado-piloto` (**candidato** até aprovação expressa).
- Contrato: `@hug-estilo-AppCondominium`
- Composição de campos: skill `padronizacao-formularios`

## Procedimento

1. Identificar padrão (lista compacta / amplo / form cad) via catálogo ou prefixo em `app.routes.ts`.
2. Validar em main ~1280 e ~390, sidebar 268 e 64 quando possível (browser ou prints existentes).
3. Verificar scroll no container certo, sem rolagem horizontal indesejada, filtros/paginação quando lista.
4. Para cada `app-icone` / `nome="..."`: confirmar que o nome é suportado no projeto antes de encerrar.

## Critérios — listagens (`lst-wrapper`)

- Card proporcional aos dados; scroll na área da tabela; overlay só na consulta — ver catálogo e `@hug-estilo-AppCondominium`.

## Critérios — formulários (`cad-wrapper`)

Priorizar **somente a tela em revisão**; não propor refatoração em cascata.

| Critério | O que verificar |
|----------|-----------------|
| Casca | Breadcrumb, título, `cad-card`, abas quando aplicável, `cad-acoes`, tokens |
| Shell vs miolo | Um único painel branco útil — **sem** `content-card` externo + `cad-wrapper` duplicado |
| Obrigatórios | Contorno no controle desde a abertura (skill `campos-obrigatorios`) |
| Disposição | Sequência/linhas/seções acordadas; campos não realocados sem pedido |
| Alinhamento | Grades e extremidades coerentes na mesma seção |
| Proporção | Container e campos proporcionais ao conteúdo; sem faixa vazia óbia à direita; sem campo nome “full bleed” em form minimalista |
| Harmonia | Título, ícones, rótulos e ações coerentes entre si |
| Responsivo | Grades empilham nos breakpoints; centralização preservada |

Registar no catálogo apenas o que o usuário homologar (visual ≠ funcional ≠ responsivo completo).

## Aceitação

- Problemas listados de forma objetiva.
- **Não** declarar homologação definitiva — só o usuário confirma no catálogo, com escopo explícito.