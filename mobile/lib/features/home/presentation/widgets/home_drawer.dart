import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../auth/presentation/login_controller.dart';
import '../../../context/presentation/context_switch_sheets.dart';
import '../../../context/presentation/home_context_switch_availability.dart';
import '../../../../shared/widgets/auth/coming_soon_message.dart';
import '../providers/home_providers.dart';
import '../theme/home_surface.dart';
import 'home_drawer_bottom_section.dart';
import 'home_drawer_header.dart';
import 'home_drawer_nav_group.dart';
import '../../domain/models/home_models.dart';

/// Menu lateral da Home — navegação demonstrativa e preferências locais.
class HomeDrawer extends ConsumerWidget {
  const HomeDrawer({super.key});

  Future<void> _signOut(BuildContext context, WidgetRef ref) async {
    Navigator.of(context).pop();
    await ref.read(authSessionProvider.notifier).logout();
    ref.read(loginControllerProvider.notifier).resetAfterLogout();
    if (context.mounted) {
      context.go(AppRoute.login.path);
    }
  }

  void _onNavItem(BuildContext context, WidgetRef ref, HomeDrawerNavItem item) {
    switch (item.id) {
      case 'inicio':
        Navigator.of(context).pop();
        return;
      case 'trocar-condominio':
        if (ref.read(homePrincipalCarregandoParaTrocaContextoProvider)) {
          return;
        }
        Navigator.of(context).pop();
        showTrocarCondominioSheet(context, ref);
        return;
      case 'trocar-perfil':
        if (ref.read(homePrincipalCarregandoParaTrocaContextoProvider)) {
          return;
        }
        Navigator.of(context).pop();
        showTrocarPerfilSheet(context, ref);
        return;
      case 'trocar-unidade':
        if (ref.read(homePrincipalCarregandoParaTrocaContextoProvider)) {
          return;
        }
        Navigator.of(context).pop();
        showTrocarUnidadeSheet(context, ref);
        return;
      case 'encomendas':
        Navigator.of(context).pop();
        context.push(AppRoute.encomendasLista.path);
        return;
      case 'encomendas-portaria':
        Navigator.of(context).pop();
        context.push(AppRoute.portariaEncomendasLista.path);
        return;
      case 'veiculos-morador':
        Navigator.of(context).pop();
        context.push(AppRoute.veiculosMorador.path);
        return;
      case 'veiculos-portaria':
        Navigator.of(context).pop();
        context.push(AppRoute.portariaVeiculos.path);
        return;
      case 'chamados':
        Navigator.of(context).pop();
        context.push(AppRoute.chamadosLista.path);
        return;
      case 'chamados-portaria':
        Navigator.of(context).pop();
        context.push(AppRoute.chamadosAdminLista.path);
        return;
      default:
        Navigator.of(context).pop();
        showComingSoonMessage(context);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final screen = ref.watch(homeScreenDataProvider);
    final auth = ref.watch(authSessionProvider);
    final trocaContextoBloqueada =
        ref.watch(homePrincipalCarregandoParaTrocaContextoProvider);
    final groups = ref.watch(homeDrawerNavGroupsProvider).map((group) {
      final items = group.items.where((item) {
        if (item.id == 'encomendas-portaria') {
          return auth.podeVerGuardaEncomenda;
        }
        if (item.id == 'chamados-portaria') {
          return auth.podeVerChamado;
        }
        if (item.id == 'veiculos-portaria') {
          return auth.podeVerVeiculoAcesso;
        }
        return true;
      }).map((item) {
        if (trocaContextoBloqueada && idNavDrawerTrocaContexto(item.id)) {
          return HomeDrawerNavItem(
            id: item.id,
            label: item.label,
            icon: item.icon,
            enabled: false,
          );
        }
        return item;
      }).toList();
      return HomeDrawerNavGroup(title: group.title, items: items);
    }).where((g) => g.items.isNotEmpty).toList();
    final width = math.min(MediaQuery.sizeOf(context).width * 0.86, 304.0);

    return Drawer(
      width: width,
      backgroundColor: HomeSurface.pageBackground(context),
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HomeDrawerHeader(
              resident: screen.resident,
              condominium: screen.condominium,
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.only(bottom: 8),
                children: [
                  for (final group in groups)
                    HomeDrawerNavGroupSection(
                      group: group,
                      onItemSelected: (item) => _onNavItem(context, ref, item),
                    ),
                ],
              ),
            ),
            HomeDrawerBottomSection(onSignOut: () => _signOut(context, ref)),
          ],
        ),
      ),
    );
  }
}