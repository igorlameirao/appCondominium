# Homologação — Home mobile (reformulação)

Registro de aceite alinhado à metodologia MDATEC. Entrada de catálogo **`home-mobile-reformulacao`** gravada em `docs/mdatec-metodologia/catalogo-referencias-homologadas.json` (`statusHomologacao`: `homologado`).

| Campo | Valor |
|-------|--------|
| **Data** | 2026-12-11 |
| **Resultado** | Homologação final **10/10** requisitos — **sem reprovação** nem pendência visual/funcional |
| **V / F / R** | Aprovadas |
| **Documentação técnica** | [`mobile/docs/home-layout-reformulacao.md`](../mobile/docs/home-layout-reformulacao.md) |

## Escopo homologado

Shell pós-login Flutter: cabeçalho, saudação, banners, minhas pendências, financeiro da unidade **ou** últimas atividades, serviços do condomínio (grade 2×3), menu inferior cinco itens (Início central), selos «Em breve», seções recolhíveis com persistência local, card financeiro compacto e elegibilidade por `podeVerFinanceiroUnidade`.

## Financeiro — módulo futuro

Interface do **Financeiro da unidade** homologada como anteverso **Em breve**; cobranças operacionais são implementação futura. Dados demonstrativos (`HomeFinancialPreviewData`) **apenas** para homologação interna via `homeFinancialDemoDataAllowed`. Em **`APP_ENV=production`** / **`prod`** o preview permanece **bloqueado**, inclusive com `HOME_FINANCEIRO_DEMO=true`.

## Referência MDATEC

Catálogo: `id` **`home-mobile-reformulacao`** — critérios V/F/R conforme este ficheiro e `mobile/docs/home-layout-reformulacao.md`.