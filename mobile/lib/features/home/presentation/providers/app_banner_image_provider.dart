import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/security/jwt_payload.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../data/app_banner_image_cache.dart';
import '../../data/app_banner_image_scope.dart';
import '../../../../core/network/dio_provider.dart';

final appBannerImageScopeProvider = Provider<AppBannerImageScope?>((ref) {
  final auth = ref.watch(authSessionProvider);
  if (!auth.isAuthenticated || auth.token == null || auth.idCondominio == null) {
    return null;
  }
  final idPessoa = JwtPayload.fromToken(auth.token!)?.idPessoa;
  if (idPessoa == null) return null;
  return AppBannerImageScope(
    idPessoa: idPessoa,
    idCondominio: auth.idCondominio!,
  );
});

final appBannerImageCacheProvider = Provider<AppBannerImageCache>((ref) {
  final cache = AppBannerImageCache(ref.watch(dioProvider));

  ref.listen(authSessionProvider, (prev, next) {
    if (prev?.isAuthenticated == true && !next.isAuthenticated) {
      cache.releaseSession();
      ref.read(appBannerImageCacheEpochProvider.notifier).state++;
    }
  });

  ref.onDispose(cache.releaseSession);
  return cache;
});

/// Epoch para invalidar futures órfãos após logout (complementa releaseSession).
final appBannerImageCacheEpochProvider = StateProvider<int>((ref) => 0);

final appBannerImageBytesProvider =
    FutureProvider.family<Uint8List?, AppBannerImageKey>((ref, key) async {
  ref.watch(appBannerImageCacheEpochProvider);
  final scope = ref.watch(appBannerImageScopeProvider);
  if (scope == null) return null;

  final cache = ref.read(appBannerImageCacheProvider);
  return cache.load(key, scope);
});