# Home mobile — layout reformulado

Documentação da estrutura da **Home** do aplicativo Flutter (`mobile/`) após a reformulação visual homologada.

## Ordem vertical

1. Cabeçalho (`HomeHeader`) — menu, marca, condomínio, sino, avatar
2. Saudação e troca de unidade (`HomeGreeting`)
3. Carrossel de banners (`HomeFeaturedBannerCarousel`) — implementação homologada preservada
4. Minhas Pendências (`HomePendingSection`)
5. **Financeiro da unidade** *ou* **Últimas atividades** (mutuamente exclusivos)
6. Serviços do condomínio (`HomeCondominiumServicesSection`)
7. Menu inferior (`HomeBottomNavigation`)

Se não houver banners elegíveis, o carrossel não ocupa espaço.

## Cabeçalho

- Avatar abre **Configurações da conta** (`/home/configuracoes-conta`).
- Foto via `contaFotoPerfilProvider`; sem foto, iniciais do nome (`HomeUserAvatar`).
- Sino, menu hambúrguer, saudação e seleção de contexto preservados.

## Elegibilidade ao financeiro da unidade

- Fonte: campo **`podeVerFinanceiroUnidade`** em cada item de `GET /api/auth/minhas-unidades`, calculado na API a partir de `PessoaVinculo` / `PapelVinculo` (sem RBAC).
- **Elegível** na unidade selecionada quando há vínculo ativo de **Proprietário** nessa unidade, ou quando a pessoa é **Representante legal** (código 20, escopo Pessoa) de uma PJ que é **Proprietária** ativa na mesma unidade.
- O app deriva `homeUnitFinancialAccessProvider` da unidade selecionada e invalida após login e troca de condomínio, perfil ou unidade (`tenantContextGenerationProvider` + `minhasUnidadesProvider`).
- Usuários **não** elegíveis veem **Últimas atividades**; atalhos **Financeiro** somem do rodapé e da grade de serviços.

## Financeiro da unidade (estrutura — módulo futuro)

- **Implementação operacional:** futura; UI homologada como anteverso «Em breve».
- Visível apenas quando `homeUnitFinancialAccessProvider` é verdadeiro.
- Valores iniciam **ocultos** (`homeFinancialRevealedProvider`); ícone de olho alterna revelação.
- Ocultação automática ao **trocar contexto** ou ao **sair do app** (pausa/detach).
- Módulo rotulado **Em breve**; botão «Ver cobranças» usa `showComingSoonMessage`.
- Dados demonstrativos **somente** quando `homeFinancialDemoDataAllowed` é verdadeiro (elegível + preview ativo). `APP_ENV=production` / `prod` **desativa sempre** o preview, mesmo com `HOME_FINANCEIRO_DEMO=true`. Fora de produção: debug/profile ativo; release interno pode usar `--dart-define=HOME_FINANCEIRO_DEMO=true`.
- Card compacto (altura ao conteúdo); divisor abaixo do cabeçalho; valores do gráfico sem prefixo `R$` (moeda na legenda «Valor mensal (R$)»); legenda com Pago, Vencido e A vencer; chevron de recolher à direita do olho / «Ver todas».
- Seções recolhíveis na Home (pendências, financeiro, atividades, serviços): chevron no cabeçalho, animação ~220ms; preferência por usuário (`idPessoa`) em `SharedPreferences` (`home_sec_exp_*`); «Ver todas» e olho de privacidade permanecem independentes do toque de recolher.

## Últimas atividades

- Exibida para usuários **sem** acesso financeiro na unidade.
- Até três itens na Home; fonte: `homeRecentActivitiesAsyncProvider` (encomendas pendentes/retiradas + chamados já carregados para notificações, mais uma página de retiradas).
- «Ver todas» → `/home/atividades` (`HomeActivitiesListPage`).

## Serviços do condomínio

Grade 2×3 (sem o tile Financeiro quando inelegível):

| Linha | Serviços |
|-------|----------|
| 1 | Controle de acesso, Encomendas, Chamados |
| 2 | Reservas, Financeiro (se elegível), Documentos |

Badges em Encomendas e Chamados. Itens não implementados: ícones suaves, «Em breve», sem rota inexistente.

## Menu inferior

| Com acesso financeiro | Sem acesso financeiro |
|----------------------|------------------------|
| Encomendas · Chamados · **Início** · Financeiro (Em breve) · Mais | Encomendas · Chamados · **Início** · Reservas (Em breve) · Mais |

Sempre **cinco** itens de largura igual; «Início» no índice central (posição 3).

**Início** permanece centralizado e com destaque visual. «Mais» abre o drawer.

## Homologação MDATEC (definitiva)

| Campo | Registro |
|-------|----------|
| **Registro de aceite** | [`docs/homologacao-home-mobile-2026-12-11.md`](../../docs/homologacao-home-mobile-2026-12-11.md) |
| **Catálogo MDATEC** | `home-mobile-reformulacao` → [`catalogo-referencias-homologadas.json`](../../docs/mdatec-metodologia/catalogo-referencias-homologadas.json) (entrada formal) |
| **Status** | `homologado` — homologação final **10/10** requisitos, **sem reprovação** nem pendência visual/funcional |
| **Data** | 2026-12-11 (aceite explícito do responsável) |
| **V / F / R** | Visual, funcional e responsiva **aprovadas** |

### Financeiro (módulo futuro)

O **Financeiro da unidade** nesta entrega é **estrutura de interface** homologada (card, privacidade, recolher, elegibilidade), rotulado **Em breve** até o módulo operacional. **Não** há cobranças reais na Home em produção.

Dados **demonstrativos** do card (`HomeFinancialPreviewData`) servem **somente** homologação interna, controlados por `homeFinancialDemoDataAllowed`. Em **`APP_ENV=production`** / **`prod`** o preview permanece **desligado**, inclusive com `HOME_FINANCEIRO_DEMO=true`.

Alterações futuras ao shell homologado devem respeitar o catálogo MDATEC ou passar por nova homologação.

## Notas de validação (referência técnica)

Um único APK: o layout financeiro depende do usuário e da unidade após login na API homologada.

- **Últimas atividades:** listagem paginada de retiradas exige `retiradaDe`/`retiradaAte` na API (`GET /api/morador/encomendas?page=…`); a Home usa os últimos 90 dias.
- **Serviços:** grade 2×3 fixa; sem elegibilidade financeira o slot «Financeiro» fica vazio (não remove o item da lista interna).
- **Rodapé:** cinco `Expanded` iguais; com acesso financeiro o 4.º item é Financeiro, sem acesso é Reservas (Em breve).
- **Unidade:** somente uma unidade na lista é auto-selecionada; com várias e sem preferência salva, o morador escolhe na sheet (elegibilidade financeira segue a unidade **selecionada**).
- **Homologação RDS:** `APP_INTEGRATION_RDS=1` + túnel SSH (user-secrets `Database:Ssh`) → `dotnet test --filter FinanceiroHomologacaoRdsReadTests`. O teste usa `IUsuarioIdentificacaoService` (mesmo critério do login).

Testes: `test/home_page_layout_test.dart`, `test/home_homologacao_sections_test.dart`, goldens em `test/goldens/home_*.png` (`flutter test test/home_homologacao_golden_test.dart --update-goldens`).

## Arquivos principais

| Área | Caminho |
|------|---------|
| Página | `lib/features/home/presentation/home_page.dart` |
| Acesso financeiro | `lib/features/home/application/home_financial_access.dart` |
| DTO | `lib/features/auth/data/models/auth_dtos.dart` (`MinhaUnidadeDto.podeVerFinanceiroUnidade`) |
| Atividades | `lib/features/home/application/home_recent_activities_provider.dart` |
| Card financeiro | `lib/features/home/presentation/widgets/home_unit_financial_card.dart` |
| Serviços / rodapé | `lib/features/home/presentation/providers/home_providers.dart` |
| API | `WebApi/.../FinanceiroUnidadeElegibilidade.cs`, `AuthController.MinhasUnidades` |

Banners: inalterados em `lib/features/home/application/home_banners_notifier.dart` e widgets `app_banner_*` / `home_featured_banner.dart`.