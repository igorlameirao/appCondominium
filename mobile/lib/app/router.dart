import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/application/auth_session.dart';
import '../features/auth/application/auth_session_notifier.dart';
import '../features/auth/presentation/login_page.dart';
import '../features/home/presentation/home_activities_list_page.dart';
import '../features/home/presentation/home_page.dart';
import '../features/home/presentation/home_pending_list_page.dart';
import '../features/notifications/presentation/home_notifications_page.dart';
import '../features/splash/presentation/splash_page.dart';
import '../features/convite/presentation/convite_aceite_page.dart';
import '../features/auth/presentation/forgot_password_page.dart';
import '../features/auth/presentation/reset_password_page.dart';
import '../features/conta/presentation/account_settings_page.dart';
import '../features/conta/presentation/change_password_page.dart';
import '../features/conta/presentation/notification_preferences_page.dart';
import '../features/encomendas/presentation/encomenda_autorizacao_form_page.dart';
import '../features/encomendas/presentation/encomendas_autorizacoes_list_page.dart';
import '../features/encomendas/presentation/encomendas_list_page.dart';
import '../features/encomendas/presentation/portaria/portaria_encomenda_detalhe_page.dart';
import '../features/encomendas/presentation/portaria/portaria_encomenda_receber_page.dart';
import '../features/encomendas/presentation/portaria/portaria_encomenda_retirar_page.dart';
import '../features/encomendas/presentation/portaria/portaria_encomendas_list_page.dart';
import '../features/chamados/presentation/chamado_detalhe_page.dart';
import '../features/chamados/presentation/chamado_novo_page.dart';
import '../features/chamados/presentation/chamados_list_page.dart';
import '../features/chamados/presentation/admin/chamado_admin_detalhe_page.dart';
import '../features/chamados/presentation/admin/chamados_admin_list_page.dart';
import '../features/chamados/presentation/admin/chamado_admin_novo_page.dart';
import '../features/veiculos/presentation/veiculos_morador_page.dart';
import '../features/veiculos/presentation/veiculos_morador_historico_page.dart';
import '../features/veiculos/presentation/portaria/portaria_veiculos_page.dart';
import '../features/veiculos/presentation/portaria/portaria_veiculos_presentes_page.dart';
import '../features/veiculos/presentation/portaria/portaria_veiculos_movimentacoes_page.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>();

enum AppRoute {
  splash('/'),
  login('/login'),
  home('/home'),
  homePendencias('/home/pendencias'),
  homeAtividades('/home/atividades'),
  homeCentralNotificacoes('/home/central-notificacoes'),
  conviteAceitar('/convite/aceitar'),
  recuperacaoSenhaEsqueci('/recuperacao-senha/esqueci'),
  recuperacaoSenhaRedefinir('/recuperacao-senha/redefinir'),
  contaConfiguracoes('/home/configuracoes-conta'),
  contaAlterarSenha('/home/alterar-senha'),
  contaNotificacoes('/home/notificacoes'),
  encomendasLista('/home/encomendas'),
  encomendasAutorizacoesLista('/home/encomendas/autorizacoes'),
  encomendaAutorizacaoNova('/home/encomendas/autorizacoes/nova'),
  encomendaDetalhe('/home/encomendas/:id'),
  encomendaAutorizarPontual('/home/encomendas/:id/autorizar'),
  portariaEncomendasLista('/home/portaria/encomendas'),
  portariaEncomendaReceber('/home/portaria/encomendas/receber'),
  portariaEncomendaDetalhe('/home/portaria/encomendas/:id'),
  portariaEncomendasRetirar('/home/portaria/encomendas/retirar'),
  chamadosLista('/home/chamados'),
  chamadoNovo('/home/chamados/novo'),
  chamadoDetalhe('/home/chamados/:id'),
  chamadosAdminLista('/home/portaria/chamados'),
  chamadoAdminNovo('/home/portaria/chamados/novo'),
  chamadoAdminDetalhe('/home/portaria/chamados/:id'),
  veiculosMorador('/home/veiculos'),
  veiculosMoradorHistorico('/home/veiculos/historico'),
  portariaVeiculos('/home/portaria/veiculos'),
  portariaVeiculosPresentes('/home/portaria/veiculos/presentes'),
  portariaVeiculosMovimentacoes('/home/portaria/veiculos/movimentacoes');

  const AppRoute(this.path);
  final String path;

  String pathFor(int idGuardaEncomenda) => '/home/encomendas/$idGuardaEncomenda';

  /// Abre a listagem com o card da encomenda expandido (sem empilhar detalhe).
  String listaComExpansaoFor(int idGuardaEncomenda) =>
      '${encomendasLista.path}?expand=$idGuardaEncomenda';

  String autorizarPontualPathFor(int idGuardaEncomenda) =>
      '/home/encomendas/$idGuardaEncomenda/autorizar';

  String portariaDetalheFor(int idGuardaEncomenda) =>
      '/home/portaria/encomendas/$idGuardaEncomenda';

  String portariaRetirarFor(int idGuardaEncomenda) =>
      '/home/portaria/encomendas/retirar/$idGuardaEncomenda';

  String chamadoMoradorFor(int idChamado) => '/home/chamados/$idChamado';

  String chamadoAdminFor(int idChamado) =>
      '/home/portaria/chamados/$idChamado';
}

final _routerRefreshListenableProvider = Provider<ValueNotifier<int>>((ref) {
  final listenable = ValueNotifier(0);
  ref.onDispose(listenable.dispose);
  ref.listen<AuthSession>(authSessionProvider, (_, _) {
    listenable.value++;
  });
  ref.listen(authBootstrapProvider, (_, next) {
    if (next.hasValue) listenable.value++;
  });
  return listenable;
});

final appRouterProvider = Provider<GoRouter>((ref) {
  final refresh = ref.watch(_routerRefreshListenableProvider);

  final router = GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: AppRoute.splash.path,
    refreshListenable: refresh,
    redirect: (context, state) {
      final bootstrap = ref.read(authBootstrapProvider);
      if (bootstrap.isLoading) return null;

      final auth = ref.read(authSessionProvider);
      final location = state.matchedLocation;
      final onLogin = location == AppRoute.login.path;
      final onSplash = location == AppRoute.splash.path;

      // A SplashPage controla saída (tempo mínimo + restauração de sessão).
      if (onSplash) return null;
      final onConvite = location.startsWith(AppRoute.conviteAceitar.path);
      final onRecuperacaoSenha =
          location.startsWith('/recuperacao-senha/');

      if (auth.status == AuthStatus.unknown) return null;

      if (!auth.isAuthenticated) {
        if (onLogin || onSplash || onConvite || onRecuperacaoSenha) return null;
        return AppRoute.login.path;
      }

      if (onLogin) return AppRoute.home.path;
      return null;
    },
    routes: [
      GoRoute(
        path: AppRoute.splash.path,
        name: AppRoute.splash.name,
        builder: (context, state) => const SplashPage(),
      ),
      GoRoute(
        path: AppRoute.login.path,
        name: AppRoute.login.name,
        builder: (context, state) => const LoginPage(),
      ),
      GoRoute(
        path: AppRoute.conviteAceitar.path,
        name: AppRoute.conviteAceitar.name,
        builder: (context, state) => ConviteAceitePage(
          token: state.uri.queryParameters['token'] ?? '',
        ),
      ),
      GoRoute(
        path: AppRoute.recuperacaoSenhaEsqueci.path,
        name: AppRoute.recuperacaoSenhaEsqueci.name,
        builder: (context, state) => const ForgotPasswordPage(),
      ),
      GoRoute(
        path: AppRoute.recuperacaoSenhaRedefinir.path,
        name: AppRoute.recuperacaoSenhaRedefinir.name,
        builder: (context, state) => ResetPasswordPage(
          token: state.uri.queryParameters['token'] ?? '',
        ),
      ),
      GoRoute(
        path: AppRoute.home.path,
        name: AppRoute.home.name,
        builder: (context, state) => const HomePage(),
        routes: [
          GoRoute(
            path: 'pendencias',
            name: AppRoute.homePendencias.name,
            builder: (context, state) => const HomePendingListPage(),
          ),
          GoRoute(
            path: 'atividades',
            name: AppRoute.homeAtividades.name,
            builder: (context, state) => const HomeActivitiesListPage(),
          ),
          GoRoute(
            path: 'central-notificacoes',
            name: AppRoute.homeCentralNotificacoes.name,
            builder: (context, state) => const HomeNotificationsPage(),
          ),
          GoRoute(
            path: 'configuracoes-conta',
            name: AppRoute.contaConfiguracoes.name,
            builder: (context, state) => const AccountSettingsPage(),
          ),
          GoRoute(
            path: 'alterar-senha',
            name: AppRoute.contaAlterarSenha.name,
            builder: (context, state) => const ChangePasswordPage(),
          ),
          GoRoute(
            path: 'notificacoes',
            name: AppRoute.contaNotificacoes.name,
            builder: (context, state) => const NotificationPreferencesPage(),
          ),
          GoRoute(
            path: 'encomendas',
            name: AppRoute.encomendasLista.name,
            builder: (context, state) {
              final expandRaw = state.uri.queryParameters['expand'];
              final expandId = int.tryParse(expandRaw ?? '');
              return EncomendasListPage(
                expandIdGuardaEncomenda:
                    expandId != null && expandId > 0 ? expandId : null,
              );
            },
            routes: [
              GoRoute(
                path: 'autorizacoes',
                name: AppRoute.encomendasAutorizacoesLista.name,
                builder: (context, state) =>
                    const EncomendasAutorizacoesListPage(),
                routes: [
                  GoRoute(
                    path: 'nova',
                    name: AppRoute.encomendaAutorizacaoNova.name,
                    builder: (context, state) =>
                        const EncomendaAutorizacaoFormPage(),
                  ),
                ],
              ),
              GoRoute(
                path: ':id',
                name: AppRoute.encomendaDetalhe.name,
                redirect: (context, state) {
                  final segments = state.uri.pathSegments;
                  if (segments.isNotEmpty && segments.last == 'autorizar') {
                    return null;
                  }
                  final raw = state.pathParameters['id'] ?? '';
                  final id = int.tryParse(raw);
                  if (id == null || id <= 0) return AppRoute.encomendasLista.path;
                  return AppRoute.encomendasLista.listaComExpansaoFor(id);
                },
                routes: [
                  GoRoute(
                    path: 'autorizar',
                    name: AppRoute.encomendaAutorizarPontual.name,
                    builder: (context, state) {
                      final raw = state.pathParameters['id'] ?? '';
                      final id = int.tryParse(raw) ?? 0;
                      final extra = state.extra;
                      int? idVinculo;
                      String? codigo;
                      if (extra is Map<String, dynamic>) {
                        idVinculo = (extra['idVinculoConcedente'] as num?)?.toInt();
                        codigo = extra['codigoEncomenda'] as String?;
                      }
                      return EncomendaAutorizacaoFormPage(
                        idGuardaEncomenda: id,
                        idVinculoConcedente: idVinculo,
                        codigoEncomenda: codigo,
                      );
                    },
                  ),
                ],
              ),
            ],
          ),
          GoRoute(
            path: 'veiculos',
            name: AppRoute.veiculosMorador.name,
            builder: (context, state) => const VeiculosMoradorPage(),
            routes: [
              GoRoute(
                path: 'historico',
                name: AppRoute.veiculosMoradorHistorico.name,
                builder: (context, state) =>
                    const VeiculosMoradorHistoricoPage(),
              ),
            ],
          ),
          GoRoute(
            path: 'portaria/veiculos',
            name: AppRoute.portariaVeiculos.name,
            builder: (context, state) => const PortariaVeiculosPage(),
            routes: [
              GoRoute(
                path: 'presentes',
                name: AppRoute.portariaVeiculosPresentes.name,
                builder: (context, state) =>
                    const PortariaVeiculosPresentesPage(),
              ),
              GoRoute(
                path: 'movimentacoes',
                name: AppRoute.portariaVeiculosMovimentacoes.name,
                builder: (context, state) =>
                    const PortariaVeiculosMovimentacoesPage(),
              ),
            ],
          ),
          GoRoute(
            path: 'portaria/encomendas',
            name: AppRoute.portariaEncomendasLista.name,
            builder: (context, state) => const PortariaEncomendasListPage(),
            routes: [
              GoRoute(
                path: 'receber',
                name: AppRoute.portariaEncomendaReceber.name,
                builder: (context, state) => const PortariaEncomendaReceberPage(),
              ),
              GoRoute(
                path: 'retirar',
                name: AppRoute.portariaEncomendasRetirar.name,
                builder: (context, state) {
                  final modo = state.uri.queryParameters['modo'];
                  return PortariaEncomendaRetirarPage(modoInicial: modo);
                },
                routes: [
                  GoRoute(
                    path: ':id',
                    builder: (context, state) {
                      final raw = state.pathParameters['id'] ?? '';
                      final id = int.tryParse(raw);
                      final modo = state.uri.queryParameters['modo'];
                      return PortariaEncomendaRetirarPage(
                        idGuardaEncomenda: id,
                        modoInicial: modo,
                      );
                    },
                  ),
                ],
              ),
              GoRoute(
                path: ':id',
                name: AppRoute.portariaEncomendaDetalhe.name,
                builder: (context, state) {
                  final raw = state.pathParameters['id'] ?? '';
                  final id = int.tryParse(raw) ?? 0;
                  return PortariaEncomendaDetalhePage(idGuardaEncomenda: id);
                },
              ),
            ],
          ),
          GoRoute(
            path: 'chamados',
            name: AppRoute.chamadosLista.name,
            builder: (context, state) => const ChamadosListPage(),
            routes: [
              GoRoute(
                path: 'novo',
                name: AppRoute.chamadoNovo.name,
                builder: (context, state) => const ChamadoNovoPage(),
              ),
              GoRoute(
                path: ':id',
                name: AppRoute.chamadoDetalhe.name,
                builder: (context, state) {
                  final raw = state.pathParameters['id'] ?? '';
                  final id = int.tryParse(raw) ?? 0;
                  return ChamadoDetalhePage(idChamado: id);
                },
              ),
            ],
          ),
          GoRoute(
            path: 'portaria/chamados',
            name: AppRoute.chamadosAdminLista.name,
            builder: (context, state) => const ChamadosAdminListPage(),
            routes: [
              GoRoute(
                path: 'novo',
                name: AppRoute.chamadoAdminNovo.name,
                builder: (context, state) => const ChamadoAdminNovoPage(),
              ),
              GoRoute(
                path: ':id',
                name: AppRoute.chamadoAdminDetalhe.name,
                builder: (context, state) {
                  final raw = state.pathParameters['id'] ?? '';
                  final id = int.tryParse(raw) ?? 0;
                  return ChamadoAdminDetalhePage(idChamado: id);
                },
              ),
            ],
          ),
        ],
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});