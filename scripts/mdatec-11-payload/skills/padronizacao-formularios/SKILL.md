---
name: padronizacao-formularios
description: Formulários SGE e legado hug — casca cad-wrapper, preservação de campos, abas. Use em forms web Cadastros ou migração visual.
disable-model-invocation: true
---

# Padronização de formulários

## Princípio universal de dimensionamento

Proporcional à complexidade e à natureza das informações; respeitar componentes do **projeto ativo** (não presumir classes de outro sistema).

- Container: `max-width` ou grade **opt-in** por tela — exemplos verificáveis no AppCondominium: modificadores existentes em `cadastro.css` (ex. `cad-page--acesso`) ou `styles` locais no componente (ex. `municipio-dados`, piloto `form-categoriachamado-piloto`).
- **Não** esticar formulários simples à largura total do viewport.
- **Não** impor larguras fixas universais nem número fixo de colunas para todos os forms.
- Antes de aplicar qualquer classe/token mencionada nesta skill: **`grep` no repositório**; se não existir, usar alternativa homologada local ou propor evolução shared **com autorização** — não inventar só porque a skill cita.

## Integração shell SGE + miolo (obrigatório em migrações)

Avaliar **em conjunto** — build ok com miolo `cad-wrapper` **não** garante UX homologada.

| Camada | O que verificar |
|--------|-----------------|
| **Prefixo de rota** | Primeiro segmento em `app.routes.ts` presente em `CADASTROS_VISUAL_SGE_PREFIXES` quando aplicável. |
| **Shell app** | `isCadastrosVisualSgeUrl` → `content-wrapper--cadastros-sge` e `router-outlet` **sem** `content-card` legado. Sintomas de falha: card branco externo, margens somadas, scroll no container errado. |
| **Miolo** | `cad-wrapper` → `cad-page` → `cad-card` + `cad-conteudo` + `cad-formulario` / `form-scroll`; evitar caixa interna redundante. |
| **Proporção** | Dimensionar ao conteúdo; ver princípio acima. |

Checklist mínima antes de declarar migração de form concluída:

1. `grep` do prefixo em rotas de entity form/list (não só no componente).
2. Confirmar ausência de **duplo card** (shell + casca).
3. Natureza **operacional** do form **não** dispensa identidade SGE quando aplicável — preservar campos e fluxos.

**Casca de referência (catálogo AppCondominium):** `form-municipio-padrao-simples`, `form-condominio-referencia-oficial`. Sequência típica: `cad-card form-page` → `cad-abas` → `cad-conteudo` — **sem** `display:flex` no card que comprima `cad-abas`. Níveis **E**/**B** do orquestrador.

## Operacional hug e mapas

- Entradas `tipoPadrao: operacional-legado` ou `tipoEntrega: restauracao` no catálogo: **não** migrar para `cad-wrapper` salvo pedido explícito (gate **O**).
- Mapa Leaflet: preservar altura explícita do host homologado.

## Loading global (`LoadingService`)

| Contexto | Splash |
|----------|--------|
| 1ª carga de **listagem** SGE | Evitar (overlay na tabela) |
| Transição **lista → detalhe/edição** | `show` até dados do miolo; `hide` no sucesso/erro/cancelar |
| Singleton configurado | Ver § Configuração singleton |

## Migração de tela existente

- **Preservar** sequência, linhas e seções de campos, centralização e disposição original salvo pedido explícito.
- Aplicar shell/casca/tokens (`cad-wrapper`, `cad-card`, ícones, botões).

## Tela nova ou reestruturação pedida

- Referências visuais **locais** (confirmar no catálogo e no disco):
  - `form-municipio-padrao-simples` — grade `form-grid` com colunas proporcionais (`municipio-dados`).
  - `form-condominio-referencia-oficial` — referência rule Hug.
  - `form-categoriachamado-piloto` — form minimalista; **candidato**; uma linha Nome + Ordem + Situação quando couber.
- Contrato: `@hug-estilo-AppCondominium` (cad-*, obrigatórios, combobox, `cad-segment` / switches homologados).

## Ordens de trabalho (impacto)

1. **Primeiro** — composição com classes/grades **existentes** no projeto (opt-in por tela).
2. **Depois** — tokens ou modificadores em `cadastro.css`, só com necessidade e autorização (grep consumidores).
3. **Evitar** — CSS local desnecessário; larguras fixas por entidade sem proporção; mudanças globais para corrigir uma tela.

## Princípios de alinhamento e proporção (UX)

Aplicar **na tela solicitada**, sem alterar outras por iniciativa do Agent.

| Princípio | Orientação |
|-----------|------------|
| Proporção | Espaço conforme o tipo e volume do campo; form simples com container mais estreito que listagens amplas. |
| Controles compactos | Ordem, código, segmento Ativo/Inativo — dimensões naturais; não esticar para preencher o card. |
| Nome / texto longo | Destaque sem ocupar 100% da linha quando há outros campos na mesma linha. |
| Disposição / responsivo | Empilhar nos breakpoints (`@media` local ou padrões de `cadastro.css`); não criar rolagem horizontal. |

## Grades e layouts (quando usar)

### Padrão `form-grid` local (recomendado no AppCondominium)

- Uma classe no bloco (ex. `municipio-dados`, `categoria-dados`) com `grid-template-columns` proporcional ao conteúdo.
- Breakpoint típico ~720px: uma coluna.
- Ver implementação em `municipio-form.component.ts` e catálogo `form-municipio-padrao-simples`.

### Contrato obrigatório — filhos diretos da grade SCO (`form-grid`)

A grade base (`styles-sco.css`: `grid-template-columns: repeat(12, …)`) exige **dimensionamento explícito** em cada filho direto:

| Filho direto | Obrigatório |
|--------------|-------------|
| `div` / bloco de campos | `fg-col-*` (em geral `fg-col-12` para seção inteira, ou `form-group fg-col-N`) |
| Host Angular (`app-*`, `app-app-*`, etc.) | **Wrapper** `div.fg-col-12` (ou `form-group fg-col-12`) — o host **não** herda span de coluna |
| `ng-container`, `input type="hidden"` | Ignorados pelo layout |

**Proibido** mover um bloco de Publicação/flex para dentro de `.form-grid` sem `fg-col-*`: o item ocupa ~1/12 da largura (sintoma: título quebrado, combo estreito).

**Grades locais** que redefinem colunas (classe com `grid-template-columns` no CSS do componente, ou sufixos homologados `*-dados`, `*-linha`, `__destino-linha`): filhos diretos devem ser `.form-group` proporcionais à grade local — não aplicar `fg-col-12` SCO em cada célula.

**Labels:** contrato canônico `cad-card` / `styles-sco` — `.form-group > label`. Campos em linha composta: um `.form-group` por célula com `label` filho direto; não replicar tipografia de label em CSS local.

**Fiscalização:** `FRM-01` em `node scripts/mdatec-verify.mjs` (lista legada em `scripts/mdatec-validators/contracts/form-grid-legacy.json`).

### Booleano lateral e grades SCO-legado

Classes como `cad-linha-campo-booleano`, `cad-page--enquadra-grade-campos`, `--cad-form-grade-max` **não** fazem parte do AppCondominium atual. **Não** referenciá-las nem criá-las automaticamente. Em outro sistema, só após `grep` confirmar existência.

### Outras grades em `cadastro.css`

- Grades nomeadas por domínio (`smtp-dados`, `pessoa-pf-dados`, etc.) — reutilizar padrão só se a classe existir no projeto.

## Configuração singleton (cad — paridade SMTP)

Telas com um único registro global:

- Referências no catálogo local quando existirem (ex. configuracao-email, configuracoes-gerais).
- Uma navegação; dados no **`ngOnInit`**.
- **Proibido** na carga inicial: guard com `UrlTree` bloqueando 2ª navegação, `resolve` bloqueando `NavigationEnd`, `LoadingService.show` na abertura.

## Aceitação

- Casca simples sem scroll/card redundante.
- Obrigatórios: skill `campos-obrigatorios`.
- Dimensionamento proporcional verificado (estruturalmente via grade/`max-width`; visual pelo utilizador).
- Validação: skill `validacao-visual-ux` (homologação só o usuário confirma no catálogo).