# Homologação — Dashboard Angular `/inicio` (reformulação)

Registro de aceite alinhado à metodologia **MDATEC v1.1.0**. Entrada de catálogo **`inicio-dashboard-angular-reformulacao`** gravada em `docs/mdatec-metodologia/catalogo-referencias-homologadas.json` (`statusHomologacao`: `homologado`).

| Campo | Valor |
|-------|--------|
| **Data** | 2026-12-11 |
| **Responsável** | Aceite explícito para homologação **definitiva** |
| **Resultado** | Todas as reprovações identificadas (homologação inicial e complementar) **corrigidas e aprovadas** |
| **V / F / R** | Visual aprovada; funcional aprovada com ressalvas documentadas; responsiva aprovada nos viewports validados |

## Funcionalidades entregues

### Área superior (`/inicio`)

- Grade **65% / 35%**: card de boas-vindas e faixa de banners, com altura estável (`--home-topo-altura`) para evitar salto entre slides.
- Card de boas-vindas com divisão interna **50% / 50%** (identificação do utilizador/condomínio | previsão do tempo).
- **Previsão do tempo**: consumo de `GET /api/painel/previsao-tempo` (MET Norway Locationforecast 2.0; município derivado do endereço do condomínio; geocodificação Open-Meteo apenas em memória no backend, com cache/deduplicação).
- **Carrossel de banners** ativos: rotação automática a cada **6 s**, com pausa legítima por hover, foco na secção do carrossel e modal aberto; navegação por setas; integração com destinos cadastrados (detalhe «Saiba mais», ampliar, link interno).
- **Modal «Saiba mais» / ampliar**: overlay `confirm-overlay` anexado ao `body` (padrão SGE), backdrop cobrindo shell incluindo menu lateral, HTML sanitizado, fecho por Fechar, X, backdrop e **Escape** (com retoma do auto-play alinhada às demais formas de fecho homologadas).

### Corpo do dashboard (KPIs e gráficos)

- KPIs em disposição **horizontal** homologada (ícone | valor/rótulo | variação).
- Grade de gráficos **1fr / 1fr** com barras «Despesas mensais» corrigidas (trilha de referência para percentagens).
- Layout **compacto** sem breadcrumb na rota, adequado a **1920×1080** e **1366×768** sem scroll vertical desnecessário no painel validado.

### Fora de escopo preservado (intacto)

- Cadastro/listagem/API/mobile de **banners** (sem regressão contratual).
- Demais módulos e KPIs/gráficos existentes fora da reformulação visual estrutural acordada.

## Homologação complementar (encerrada)

Itens reprovados na homologação complementar — incluindo backdrop do modal, UX do «Saiba mais» e **retoma da rotação automática** após fecho do modal (todas as vias, inclusive **Escape**) — foram corrigidos e **reaprovados** pelo responsável em 2026-12-11.

## Testes não executados (aceite para encerramento)

| ID / descrição | Estado | Aceite |
|----------------|--------|--------|
| Teste manual — banner **arte completa** (cenário 1) | Não executado | Aceite explícito do responsável para encerramento sem reexecução |
| Teste manual — banner **arte completa** (cenário 2) | Não executado | Aceite explícito do responsável para encerramento sem reexecução |

Os demais formatos de banner e fluxos do carrossel/modal foram homologados nos testes realizados.

## Ressalvas para produção

1. **Open-Meteo (geocodificação)** — Confirmar a **licença comercial gratuita** aplicável ao uso da geocodificação Open-Meteo **antes da publicação em produção**. Registro mantido como ressalva de governança; não bloqueia o aceite de homologação funcional interna de 2026-12-11.
2. **Arte completa** — Lacuna de teste manual registrada acima; aceite formal do responsável.

## Referência MDATEC

- Catálogo: `id` **`inicio-dashboard-angular-reformulacao`**
- Estilos globais da feature: `frontend/src/styles/inicio-dashboard.css`
- API painel: `WebApi/AppCondominium.API/Controllers/PainelInicioController.cs` e serviços em `WebApi/AppCondominium.Application/Meteorologia/` / `WebApi/AppCondominium.Infrastructure/Services/Meteorologia/`