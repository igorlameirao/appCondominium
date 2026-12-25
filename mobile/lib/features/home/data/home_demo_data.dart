import 'package:flutter/material.dart';

import '../../../core/constants/asset_paths.dart';
import '../domain/models/home_models.dart';

/// Fonte demonstrativa centralizada — trocar por repositório/API no futuro.
abstract final class HomeDemoData {
  static const screen = HomeScreenData(
    condominium: HomeCondominiumSelection(
      id: 'cond-vista-nobre',
      name: 'Residencial Vista Nobre',
    ),
    resident: HomeResidentContext(
      displayName: 'Danilo',
      roleLabel: 'Morador',
      unitLabel: 'Torre A — Unidade 302',
    ),
    featuredHighlights: [
      HomeFeaturedHighlight(
        id: 'highlight-assembleia-nov',
        kind: HomeHighlightKind.assembly,
        categoryLabel: 'Assembleia',
        title: 'Assembleia Geral Ordinária',
        subtitle: '20 de Nov • 19h30',
        imageAssetPath: AssetPaths.homeBannerAssembly,
        actionLabel: 'Ver detalhes',
        destination: HomeHighlightDestination.assemblyDetail,
        sortOrder: 1,
      ),
      HomeFeaturedHighlight(
        id: 'highlight-manutencao-elevador',
        kind: HomeHighlightKind.maintenance,
        categoryLabel: 'Manutenção',
        title: 'Manutenção do Elevador',
        subtitle: '25 de Nov • 08h00 — Torre A',
        imageAssetPath: AssetPaths.homeBannerElevator,
        actionLabel: 'Ver detalhes',
        destination: HomeHighlightDestination.maintenanceDetail,
        sortOrder: 2,
      ),
      HomeFeaturedHighlight(
        id: 'highlight-coleta-seletiva',
        kind: HomeHighlightKind.announcement,
        categoryLabel: 'Comunicado',
        title: 'Coleta Seletiva',
        subtitle: 'Quarta-feira • contentores na garagem',
        actionLabel: 'Saiba mais',
        destination: HomeHighlightDestination.comingSoon,
        sortOrder: 3,
      ),
    ],
    pendingItems: [
      HomePendingItem(
        id: 'taxa-condominio',
        title: 'Taxa de Condomínio',
        subtitle: 'Vencimento: 10/11/2026',
        icon: Icons.apartment_rounded,
        status: HomePendingStatus(
          label: 'Em aberto',
          kind: HomePendingStatusKind.danger,
        ),
      ),
      HomePendingItem(
        id: 'autorizacao-visita',
        title: 'Autorização de visita',
        subtitle: 'Aguardando aprovação do síndico',
        icon: Icons.badge_outlined,
        status: HomePendingStatus(
          label: 'Em aberto',
          kind: HomePendingStatusKind.neutral,
        ),
      ),
    ],
    condominiumServices: [
      HomeCondominiumServiceItem(
        id: 'controle-acesso',
        label: 'Controle de acesso',
        icon: Icons.badge_outlined,
        comingSoon: true,
      ),
      HomeCondominiumServiceItem(
        id: 'encomendas',
        label: 'Encomendas',
        icon: Icons.inventory_2_outlined,
      ),
      HomeCondominiumServiceItem(
        id: 'chamados',
        label: 'Chamados',
        icon: Icons.support_agent_outlined,
      ),
      HomeCondominiumServiceItem(
        id: 'reservas',
        label: 'Reservas',
        icon: Icons.calendar_month_rounded,
        comingSoon: true,
      ),
      HomeCondominiumServiceItem(
        id: 'financeiro',
        label: 'Financeiro',
        icon: Icons.account_balance_wallet_outlined,
        comingSoon: true,
      ),
      HomeCondominiumServiceItem(
        id: 'documentos',
        label: 'Documentos',
        icon: Icons.folder_open_outlined,
        comingSoon: true,
      ),
    ],
    announcements: HomeAnnouncementsPromo(
      title: 'Comunicados',
      description: 'Fique por dentro das novidades do condomínio.',
      imageAssetPath: AssetPaths.homeAnnouncementsCover,
    ),
  );

  static const drawerNavGroupsWithContext = [
    HomeDrawerNavGroup(
      title: 'Contexto',
      items: [
        HomeDrawerNavItem(
          id: 'trocar-condominio',
          label: 'Trocar condomínio',
          icon: Icons.apartment_rounded,
        ),
        HomeDrawerNavItem(
          id: 'trocar-perfil',
          label: 'Trocar perfil',
          icon: Icons.badge_outlined,
        ),
        HomeDrawerNavItem(
          id: 'trocar-unidade',
          label: 'Trocar unidade',
          icon: Icons.door_front_door_outlined,
        ),
      ],
    ),
    HomeDrawerNavGroup(
      title: 'Meu Condomínio',
      items: [
        HomeDrawerNavItem(
          id: 'inicio',
          label: 'Início',
          icon: Icons.home_rounded,
        ),
        HomeDrawerNavItem(
          id: 'comunicados',
          label: 'Comunicados',
          icon: Icons.campaign_outlined,
        ),
        HomeDrawerNavItem(
          id: 'assembleias',
          label: 'Assembleias e Votações',
          icon: Icons.how_to_vote_outlined,
        ),
        HomeDrawerNavItem(
          id: 'documentos',
          label: 'Documentos',
          icon: Icons.folder_open_outlined,
        ),
      ],
    ),
    HomeDrawerNavGroup(
      title: 'Serviços',
      items: [
        HomeDrawerNavItem(
          id: 'reservas',
          label: 'Reservas de Áreas',
          icon: Icons.calendar_month_rounded,
        ),
        HomeDrawerNavItem(
          id: 'encomendas',
          label: 'Encomendas',
          icon: Icons.inventory_2_outlined,
        ),
        HomeDrawerNavItem(
          id: 'veiculos-morador',
          label: 'Veículos da unidade',
          icon: Icons.directions_car_outlined,
        ),
        HomeDrawerNavItem(
          id: 'encomendas-portaria',
          label: 'Encomendas — portaria',
          icon: Icons.local_shipping_outlined,
        ),
        HomeDrawerNavItem(
          id: 'veiculos-portaria',
          label: 'Veículos — portaria',
          icon: Icons.local_parking_outlined,
        ),
        HomeDrawerNavItem(
          id: 'chamados',
          label: 'Chamados',
          icon: Icons.support_agent_outlined,
        ),
        HomeDrawerNavItem(
          id: 'chamados-portaria',
          label: 'Chamados — operação',
          icon: Icons.engineering_outlined,
        ),
        HomeDrawerNavItem(
          id: 'visitantes',
          label: 'Visitantes e Acessos',
          icon: Icons.people_outline_rounded,
        ),
        HomeDrawerNavItem(
          id: 'autorizacoes',
          label: 'Autorizações',
          icon: Icons.badge_outlined,
        ),
      ],
    ),
    HomeDrawerNavGroup(
      title: 'Financeiro',
      items: [
        HomeDrawerNavItem(
          id: 'taxas',
          label: 'Taxas e Boletos',
          icon: Icons.receipt_long_outlined,
        ),
        HomeDrawerNavItem(
          id: 'historico-financeiro',
          label: 'Histórico Financeiro',
          icon: Icons.history_rounded,
        ),
      ],
    ),
  ];

  static const bottomNavItemsWithFinancialAccess = [
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.encomendas,
      label: 'Encomendas',
      icon: Icons.inventory_2_outlined,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.ocorrencias,
      label: 'Chamados',
      icon: Icons.support_agent_outlined,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.inicio,
      label: 'Início',
      icon: Icons.home_rounded,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.financeiro,
      label: 'Financeiro',
      icon: Icons.account_balance_wallet_outlined,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.mais,
      label: 'Mais',
      icon: Icons.apps_rounded,
    ),
  ];

  static const bottomNavItemsWithoutFinancialAccess = [
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.encomendas,
      label: 'Encomendas',
      icon: Icons.inventory_2_outlined,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.ocorrencias,
      label: 'Chamados',
      icon: Icons.support_agent_outlined,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.inicio,
      label: 'Início',
      icon: Icons.home_rounded,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.reservas,
      label: 'Reservas',
      icon: Icons.calendar_month_rounded,
    ),
    HomeBottomNavItem(
      destination: HomeBottomNavDestination.mais,
      label: 'Mais',
      icon: Icons.apps_rounded,
    ),
  ];
}
