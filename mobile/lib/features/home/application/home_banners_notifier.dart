import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/theme/theme_mode_controller.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../../core/push/fcm_background.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../data/app_banner_image_keys.dart';
import '../data/app_banner_repository.dart';
import '../presentation/providers/app_banner_image_provider.dart';
import '../presentation/providers/home_banners_provider.dart';
import '../domain/models/home_models.dart';
import 'banner_sync_context.dart';

const _cacheTtl = Duration(minutes: 15);

class HomeBannersState {
  const HomeBannersState({
    this.items = const [],
    this.revision = 0,
    this.isLoading = false,
    this.lastSuccessAt,
    this.pendingRemoteRevision,
    this.contextKey,
    this.activeFetchContext,
  });

  final List<HomeFeaturedHighlight> items;
  final int revision;
  final bool isLoading;
  final DateTime? lastSuccessAt;
  final int? pendingRemoteRevision;
  final BannerSyncContextKey? contextKey;
  final BannerSyncContextKey? activeFetchContext;

  bool get hasPendingSync =>
      pendingRemoteRevision != null &&
      (pendingRemoteRevision! > revision);

  bool cacheExpired(DateTime now) =>
      lastSuccessAt == null || now.difference(lastSuccessAt!) > _cacheTtl;

  HomeBannersState copyWith({
    List<HomeFeaturedHighlight>? items,
    int? revision,
    bool? isLoading,
    DateTime? lastSuccessAt,
    int? pendingRemoteRevision,
    bool clearPending = false,
    BannerSyncContextKey? contextKey,
    BannerSyncContextKey? activeFetchContext,
    bool clearActiveFetch = false,
  }) {
    return HomeBannersState(
      items: items ?? this.items,
      revision: revision ?? this.revision,
      isLoading: isLoading ?? this.isLoading,
      lastSuccessAt: lastSuccessAt ?? this.lastSuccessAt,
      pendingRemoteRevision:
          clearPending ? null : (pendingRemoteRevision ?? this.pendingRemoteRevision),
      contextKey: contextKey ?? this.contextKey,
      activeFetchContext:
          clearActiveFetch ? null : (activeFetchContext ?? this.activeFetchContext),
    );
  }
}

final homeBannersNotifierProvider =
    NotifierProvider<HomeBannersNotifier, HomeBannersState>(HomeBannersNotifier.new);

final homeBannersHomeVisibleProvider = StateProvider<bool>((ref) => false);

class HomeBannersNotifier extends Notifier<HomeBannersState> {
  Timer? _expiryTimer;
  Timer? _debounceRemote;
  Timer? _contingencyTimer;
  int _fetchSerial = 0;
  int _syncFailureStreak = 0;
  DateTime? _backoffUntil;

  AppBannerRepository get _repo => ref.read(appBannerRepositoryProvider);

  @override
  HomeBannersState build() {
    ref.listen(authSessionProvider, (prev, next) {
      if (prev?.isAuthenticated == true && !next.isAuthenticated) {
        _resetAll();
      } else if (prev?.idCondominio != next.idCondominio && next.isAuthenticated) {
        _resetAll();
        unawaited(syncFromAppStart());
      }
    });

    ref.listen(tenantContextGenerationProvider, (prev, next) {
      if (prev != next) {
        _resetAll();
        unawaited(syncFromAppStart());
      }
    });

    ref.listen(selectedUnitProvider, (prev, next) {
      if (prev?.selected?.idUnidade != next.selected?.idUnidade ||
          prev?.selected?.idVinculo != next.selected?.idVinculo) {
        _resetAll();
        unawaited(syncFromAppStart());
      }
    });

    return const HomeBannersState();
  }

  BannerSyncContextKey? _currentContext() {
    final auth = ref.read(authSessionProvider);
    if (!auth.isAuthenticated || auth.idCondominio == null) return null;
    return BannerSyncContextKey.fromSession(
      generation: ref.read(tenantContextGenerationProvider),
      idCondominio: auth.idCondominio!,
      unit: ref.read(selectedUnitProvider),
    );
  }

  void _resetAll() {
    _expiryTimer?.cancel();
    _debounceRemote?.cancel();
    _fetchSerial++;
    _syncFailureStreak = 0;
    _backoffUntil = null;
    state = const HomeBannersState();
  }

  void onHomeVisibilityChanged(bool visible) {
    ref.read(homeBannersHomeVisibleProvider.notifier).state = visible;
    if (visible) {
      _scheduleContingencyTimer();
      if (state.hasPendingSync) {
        unawaited(_syncNow(reason: 'pending_on_home'));
      } else {
        final now = DateTime.now();
        if (state.cacheExpired(now)) {
          unawaited(_syncNow(reason: 'cache_expired_on_home'));
        }
      }
    } else {
      _contingencyTimer?.cancel();
    }
  }

  void onRemoteRevision({
    required int idCondominio,
    required int revision,
  }) {
    final auth = ref.read(authSessionProvider);
    if (auth.idCondominio != idCondominio) return;

    final pending = state.pendingRemoteRevision == null
        ? revision
        : (revision > state.pendingRemoteRevision! ? revision : state.pendingRemoteRevision!);
    state = state.copyWith(pendingRemoteRevision: pending);

    if (ref.read(homeBannersHomeVisibleProvider)) {
      unawaited(_syncNow(reason: 'fcm_remote'));
    }

    _debounceRemote?.cancel();
    _debounceRemote = Timer(const Duration(milliseconds: 400), () {
      if (ref.read(homeBannersHomeVisibleProvider)) {
        unawaited(_syncNow(reason: 'fcm_debounce'));
      }
    });
  }

  Future<void> syncFromAppStart() async {
    final prefs = ref.read(sharedPreferencesProvider);
    final pendingRev = lerBannerSyncRevisionPendente(prefs);
    final pendingCondo = lerBannerSyncCondoPendente(prefs);
    if (pendingRev != null && pendingCondo != null) {
      onRemoteRevision(idCondominio: pendingCondo, revision: pendingRev);
      await aplicarBannerSyncPendenteBackground(prefs);
    }
    await _syncNow(reason: 'app_or_context');
  }

  Future<void> syncManual() async {
    await _syncNow(reason: 'pull');
  }

  Future<void> _syncNow({required String reason}) async {
    final ctx = _currentContext();
    if (ctx == null) return;

    final now = DateTime.now();
    if (_backoffUntil != null && now.isBefore(_backoffUntil!)) return;

    if (state.isLoading && state.activeFetchContext == ctx) return;

    final serial = ++_fetchSerial;
    state = state.copyWith(isLoading: true, activeFetchContext: ctx);

    try {
      final resp = await _repo.listarAtivosComRevision();
      if (serial != _fetchSerial) return;
      if (ctx != _currentContext()) return;

      final remotePending = state.pendingRemoteRevision;
      final effectiveRevision = resp.revision;
      if (remotePending != null && remotePending > effectiveRevision) {
        state = state.copyWith(
          isLoading: false,
          clearActiveFetch: true,
          pendingRemoteRevision: remotePending,
          contextKey: ctx,
        );
        await Future<void>.delayed(const Duration(milliseconds: 200));
        if (_currentContext() == ctx) {
          return _syncNow(reason: 'catch_up_revision');
        }
        return;
      }

      final merged = _mergeItems(state.items, resp.items);
      final pruned = _removeExpired(merged);
      _rescheduleExpiryTimer(pruned);

      _syncFailureStreak = 0;
      _backoffUntil = null;

      state = HomeBannersState(
        items: pruned,
        revision: effectiveRevision,
        isLoading: false,
        lastSuccessAt: DateTime.now(),
        contextKey: ctx,
        pendingRemoteRevision: remotePending != null && remotePending > effectiveRevision
            ? remotePending
            : null,
      );
      unawaited(_preloadBannerImages(pruned));
    } catch (_) {
      if (serial == _fetchSerial) {
        _syncFailureStreak++;
        final seconds = backoffSecondsForStreak(_syncFailureStreak);
        _backoffUntil = DateTime.now().add(Duration(seconds: seconds));
        state = state.copyWith(isLoading: false, clearActiveFetch: true);
      }
    }
  }

  @visibleForTesting
  static int backoffSecondsForStreak(int streak) {
    if (streak <= 0) return 0;
    final exp = streak.clamp(1, 7);
    final seconds = 2 << (exp - 1);
    return seconds > 120 ? 120 : seconds;
  }

  List<HomeFeaturedHighlight> _mergeItems(
    List<HomeFeaturedHighlight> previous,
    List<HomeFeaturedHighlight> incoming,
  ) {
    if (previous.isEmpty) return incoming;
    final byId = {for (final p in previous) p.id: p};
  return incoming.map((n) {
      final old = byId[n.id];
      if (old != null && old.versaoConteudo == n.versaoConteudo) return old;
      return n;
    }).toList();
  }

  List<HomeFeaturedHighlight> _removeExpired(List<HomeFeaturedHighlight> items) {
    final now = DateTime.now().toUtc();
    return items
        .where((b) => b.dataFimUtc == null || b.dataFimUtc!.isAfter(now))
        .toList();
  }

  void _rescheduleExpiryTimer(List<HomeFeaturedHighlight> items) {
    _expiryTimer?.cancel();
    final now = DateTime.now().toUtc();
    DateTime? next;
    for (final b in items) {
      final fim = b.dataFimUtc;
      if (fim == null || !fim.isAfter(now)) continue;
      if (next == null || fim.isBefore(next)) next = fim;
    }
    if (next == null) return;
    final delay = next.difference(now) + const Duration(seconds: 1);
    _expiryTimer = Timer(delay, () {
      state = state.copyWith(items: _removeExpired(state.items));
      _rescheduleExpiryTimer(state.items);
    });
  }

  Future<void> _preloadBannerImages(List<HomeFeaturedHighlight> items) async {
    final scope = ref.read(appBannerImageScopeProvider);
    if (scope == null) return;
    final keys = items.expand(appBannerImageKeysForHighlight);
    if (keys.isEmpty) return;
    await ref.read(appBannerImageCacheProvider).preloadAll(keys, scope);
  }

  void _scheduleContingencyTimer() {
    _contingencyTimer?.cancel();
    _contingencyTimer = Timer.periodic(const Duration(minutes: 1), (_) {
      if (!ref.read(homeBannersHomeVisibleProvider)) return;
      if (state.hasPendingSync) {
        unawaited(_syncNow(reason: 'contingency_pending'));
        return;
      }
      if (state.cacheExpired(DateTime.now())) {
        unawaited(_syncNow(reason: 'contingency_ttl'));
      }
    });
  }
}

final homeFeaturedBannersProvider = Provider<List<HomeFeaturedHighlight>>((ref) {
  return ref.watch(homeBannersNotifierProvider).items;
});