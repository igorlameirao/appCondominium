import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../app/router.dart';
import '../../core/security/permission_extensions.dart';
import '../../features/auth/application/auth_session.dart';
import '../../features/auth/application/auth_session_notifier.dart';
import '../../features/context/application/tenant_context_actions.dart';
import '../../features/home/application/home_banners_notifier.dart';
import '../../features/splash/splash_coordinator.dart';
import 'push_deep_link_notifier.dart';
import 'push_foreground_banner.dart';
import 'push_messaging_service.dart';
import 'push_payload.dart';

class PushNavigationListener extends ConsumerStatefulWidget {
  const PushNavigationListener({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<PushNavigationListener> createState() =>
      _PushNavigationListenerState();
}

class _PushNavigationListenerState extends ConsumerState<PushNavigationListener> {
  String? _navegacaoEmAndamentoChave;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(pushMessagingServiceProvider).inicializar();
    });
  }

  void _agendarResolucao(AppPushPayload payload) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _resolverNavegacao(payload);
    });
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<AuthSession>(authSessionProvider, (prev, next) {
      if (next.isAuthenticated && prev?.isAuthenticated != true) {
        ref.read(pushMessagingServiceProvider).sincronizarTokenComApi();
        final pendente = ref.read(pushDeepLinkProvider);
        if (pendente != null) _agendarResolucao(pendente);
      }
    });

    ref.listen(pushDeepLinkProvider, (_, payload) {
      if (payload != null) _agendarResolucao(payload);
    });

    ref.listen<bool>(splashNavigationCompletedProvider, (prev, next) {
      if (next && prev != true) {
        final pendente = ref.read(pushDeepLinkProvider);
        if (pendente != null) _agendarResolucao(pendente);
      }
    });

    ref.listen<AsyncValue<void>>(authBootstrapProvider, (prev, next) {
      if (next.hasValue) {
        final pendente = ref.read(pushDeepLinkProvider);
        if (pendente != null) _agendarResolucao(pendente);
      }
    });

    final banner = ref.watch(pushForegroundBannerProvider);
    return Column(
      children: [
        if (banner != null)
          Material(
            color: Theme.of(context).colorScheme.primaryContainer,
            child: SafeArea(
              bottom: false,
              child: ListTile(
                dense: true,
                onTap: () => _onBannerTocado(banner),
                title: Text(
                  banner.texto,
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
                trailing: IconButton(
                  icon: const Icon(Icons.close, size: 20),
                  onPressed: () =>
                      ref.read(pushForegroundBannerProvider.notifier).state =
                          null,
                ),
              ),
            ),
          ),
        Expanded(child: widget.child),
      ],
    );
  }

  void _onBannerTocado(PushForegroundBanner banner) {
    ref.read(pushForegroundBannerProvider.notifier).state = null;
    final payload = banner.payload;
    if (payload == null) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Não foi possível abrir esta notificação.'),
        ),
      );
      return;
    }
    ref.read(pushDeepLinkProvider.notifier).enfileirar(payload);
    _agendarResolucao(payload);
  }

  String _chaveNavegacao(AppPushPayload payload) => switch (payload) {
        EncomendaPushPayload(:final idCondominio, :final idGuardaEncomenda) =>
          'enc:$idCondominio:$idGuardaEncomenda',
        ChamadoPushPayload(:final idCondominio, :final idChamado) =>
          'cham:$idCondominio:$idChamado',
        BannerSyncPushPayload(:final idCondominio, :final revision) =>
          'banner:$idCondominio:$revision',
      };

  String _destinoPara(AppPushPayload payload, AuthSession auth) =>
      switch (payload) {
        EncomendaPushPayload(:final idGuardaEncomenda) =>
          AppRoute.encomendasLista.listaComExpansaoFor(idGuardaEncomenda),
        ChamadoPushPayload(:final idChamado) =>
          auth.podeVerChamado
              ? AppRoute.chamadoAdminDetalhe.chamadoAdminFor(idChamado)
              : AppRoute.chamadoDetalhe.chamadoMoradorFor(idChamado),
        BannerSyncPushPayload() => AppRoute.home.path,
      };

  Future<void> _resolverBannerSync(BannerSyncPushPayload payload) async {
    final auth = ref.read(authSessionProvider);
    final bootstrap = ref.read(authBootstrapProvider);

    if (bootstrap.isLoading || auth.status == AuthStatus.unknown) return;

    if (!auth.isAuthenticated) {
      ref.read(pushDeepLinkProvider.notifier).enfileirar(payload);
      return;
    }

    ref.read(homeBannersNotifierProvider.notifier).onRemoteRevision(
          idCondominio: payload.idCondominio,
          revision: payload.revision,
        );
    ref.read(pushDeepLinkProvider.notifier).consumir();
    ref.read(pushForegroundBannerProvider.notifier).state = null;
  }

  Future<void> _resolverNavegacao(AppPushPayload payload) async {
    if (payload is BannerSyncPushPayload) {
      await _resolverBannerSync(payload);
      return;
    }

    final auth = ref.read(authSessionProvider);
    final bootstrap = ref.read(authBootstrapProvider);
    final router = ref.read(appRouterProvider);
    final destino = _destinoPara(payload, auth);
    final chave = _chaveNavegacao(payload);

    if (router.state.uri.toString() == destino) {
      ref.read(pushDeepLinkProvider.notifier).consumir();
      ref.read(pushForegroundBannerProvider.notifier).state = null;
      return;
    }

    if (_navegacaoEmAndamentoChave == chave) return;

    if (bootstrap.isLoading || auth.status == AuthStatus.unknown) {
      return;
    }

    if (!ref.read(splashNavigationCompletedProvider)) {
      final naSplash = router.state.matchedLocation == AppRoute.splash.path;
      if (naSplash) return;
    }

    if (!auth.isAuthenticated) {
      router.go(AppRoute.login.path);
      ref.read(pushDeepLinkProvider.notifier).enfileirar(payload);
      return;
    }

    _navegacaoEmAndamentoChave = chave;
    try {
      if (auth.idCondominio != payload.idCondominio) {
        final err = await ref.read(tenantContextActionsProvider).trocarCondominio(
              idCondominio: payload.idCondominio,
            );
        if (err != null) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(err)));
          return;
        }
      }

      ref.read(pushDeepLinkProvider.notifier).consumir();
      ref.read(pushForegroundBannerProvider.notifier).state = null;

      if (!mounted) return;
      router.go(destino);
    } finally {
      if (_navegacaoEmAndamentoChave == chave) {
        _navegacaoEmAndamentoChave = null;
      }
    }
  }
}