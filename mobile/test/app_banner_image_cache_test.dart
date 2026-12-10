import 'dart:typed_data';

import 'package:appcondominium_mobile/features/home/data/app_banner_image_cache.dart';
import 'package:appcondominium_mobile/features/home/data/app_banner_image_scope.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const scope = AppBannerImageScope(idPessoa: 7, idCondominio: 1);
  const objectGuid = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

  test('logicalToken independe da URL assinada', () {
    const keyA = AppBannerImageKey(
      idBanner: 9,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/api/app-banner/9/lateral?sig=a',
    );
    const keyB = AppBannerImageKey(
      idBanner: 9,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/api/app-banner/9/lateral?sig=b',
    );
    expect(keyA.logicalToken(scope), keyB.logicalToken(scope));
    expect(keyA.logicalToken(scope), contains(objectGuid));
  });

  test('objectId diferente gera token diferente (substituição de imagem)', () {
    const k1 = AppBannerImageKey(
      idBanner: 1,
      slot: 'arte-completa',
      objectId: objectGuid,
      apiPath: '/api/app-banner/1/arte-completa',
    );
    const k2 = AppBannerImageKey(
      idBanner: 1,
      slot: 'arte-completa',
      objectId: 'b2b2c3d4-e5f6-7890-abcd-ef1234567891',
      apiPath: '/api/app-banner/1/arte-completa',
    );
    expect(k1.logicalToken(scope), isNot(k2.logicalToken(scope)));
  });

  test('mesmo objectId não dispara segundo download após mudança só de path', () async {
    final cache = AppBannerImageCache(
      Dio(),
      fetchOverride: (_) async => Uint8List.fromList([1, 2, 3]),
    );

    const key1 = AppBannerImageKey(
      idBanner: 2,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/api/app-banner/2/lateral',
    );
    const key2 = AppBannerImageKey(
      idBanner: 2,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/api/app-banner/2/lateral?v=99',
    );

    await cache.load(key1, scope);
    expect(cache.downloadCount, 1);

    expect(cache.peek(key2, scope), isNotNull);

    await cache.load(key2, scope);
    expect(cache.downloadCount, 1);
  });

  test('novo objectId dispara novo download', () async {
    final cache = AppBannerImageCache(
      Dio(),
      fetchOverride: (_) async => Uint8List.fromList([9]),
    );

    const oldKey = AppBannerImageKey(
      idBanner: 3,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/a',
    );
    const newKey = AppBannerImageKey(
      idBanner: 3,
      slot: 'lateral',
      objectId: '00000000-0000-0000-0000-000000000001',
      apiPath: '/b',
    );

    await cache.load(oldKey, scope);
    await cache.load(newKey, scope);
    expect(cache.downloadCount, 2);
  });

  test('releaseSession limpa memória', () async {
    final cache = AppBannerImageCache(
      Dio(),
      fetchOverride: (_) async => Uint8List.fromList([1]),
    );
    const key = AppBannerImageKey(
      idBanner: 1,
      slot: 'lateral',
      objectId: objectGuid,
      apiPath: '/x',
    );
    await cache.load(key, scope);
    expect(cache.peek(key, scope), isNotNull);
    cache.releaseSession();
    expect(cache.peek(key, scope), isNull);
  });
}