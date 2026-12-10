import 'dart:async';
import 'dart:collection';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import 'app_banner_image_scope.dart';

/// Identidade estável da mídia (objeto versionado no S3), independente de URL assinada.
class AppBannerImageKey {
  const AppBannerImageKey({
    required this.idBanner,
    required this.slot,
    required this.objectId,
    required this.apiPath,
  });

  final int idBanner;
  final String slot;
  final String objectId;
  final String apiPath;

  String logicalToken(AppBannerImageScope scope) =>
      '${scope.prefix}-b$idBanner-$slot-$objectId';

  static String diskFileName(String logicalToken) {
    final digest = sha256.convert(utf8.encode(logicalToken));
    return digest.toString();
  }

  @override
  bool operator ==(Object other) =>
      other is AppBannerImageKey &&
      idBanner == other.idBanner &&
      slot == other.slot &&
      objectId == other.objectId;

  @override
  int get hashCode => Object.hash(idBanner, slot, objectId);
}

typedef AppBannerImageFetch = Future<Uint8List?> Function(String apiPath);

class AppBannerImageCache {
  AppBannerImageCache(
    this._dio, {
    @visibleForTesting AppBannerImageFetch? fetchOverride,
  }) : _fetchOverride = fetchOverride;

  static const _maxMemoryEntries = 20;
  static const _maxConcurrentDownloads = 3;
  static const _maxDiskBytes = 48 * 1024 * 1024;

  final Dio _dio;
  final AppBannerImageFetch? _fetchOverride;

  final LinkedHashMap<String, Uint8List> _memory = LinkedHashMap();
  final Map<String, Future<Uint8List?>> _inflight = {};
  Directory? _root;
  AppBannerImageScope? _scope;

  @visibleForTesting
  int downloadCount = 0;

  Uint8List? peek(AppBannerImageKey key, AppBannerImageScope scope) {
    _ensureScope(scope);
    return _memory[key.logicalToken(scope)];
  }

  Future<Uint8List?> load(
    AppBannerImageKey key,
    AppBannerImageScope scope,
  ) async {
    _ensureScope(scope);
    final token = key.logicalToken(scope);

    final mem = _memory[token];
    if (mem != null) {
      _touchMemory(token, mem);
      return mem;
    }

    if (_fetchOverride == null) {
      final disk = await _readDisk(scope, token);
      if (disk != null) {
        _putMemory(token, disk);
        return disk;
      }
    }

    return _inflight.putIfAbsent(token, () async {
      try {
        if (key.apiPath.isEmpty) return null;
        downloadCount++;
        final bytes = await _fetchBytes(key.apiPath);
        if (bytes == null || bytes.isEmpty) return null;
        if (_fetchOverride == null) {
          await _writeDisk(scope, token, bytes);
          await _enforceDiskBudget();
        }
        _putMemory(token, bytes);
        return bytes;
      } finally {
        _inflight.remove(token);
      }
    });
  }

  Future<void> preloadAll(
    Iterable<AppBannerImageKey> keys,
    AppBannerImageScope scope,
  ) async {
    final pending = <AppBannerImageKey>[];
    for (final key in keys) {
      if (peek(key, scope) != null) continue;
      final token = key.logicalToken(scope);
      if (_inflight.containsKey(token)) continue;
      if (_fetchOverride == null && await _diskExists(scope, token)) continue;
      pending.add(key);
    }
    if (pending.isEmpty) return;

    var index = 0;
    Future<void> worker() async {
      while (index < pending.length) {
        final i = index++;
        await load(pending[i], scope);
      }
    }

    final workers = List.generate(
      _maxConcurrentDownloads.clamp(1, pending.length),
      (_) => worker(),
    );
    await Future.wait(workers);
  }

  /// Limpa memória e downloads em voo; disco permanece isolado por pessoa/condomínio.
  void releaseSession() {
    _memory.clear();
    _inflight.clear();
    _scope = null;
  }

  void _ensureScope(AppBannerImageScope scope) {
    if (_scope == scope) return;
    final prevPrefix = _scope?.prefix;
    _scope = scope;
    if (prevPrefix != null) {
      _memory.removeWhere((k, _) => !k.startsWith('${scope.prefix}-'));
    }
    _enforceMemoryBudget();
  }

  void _putMemory(String token, Uint8List bytes) {
    _memory[token] = bytes;
    _touchMemory(token, bytes);
    _enforceMemoryBudget();
  }

  void _touchMemory(String token, Uint8List bytes) {
    _memory.remove(token);
    _memory[token] = bytes;
  }

  void _enforceMemoryBudget() {
    while (_memory.length > _maxMemoryEntries) {
      _memory.remove(_memory.keys.first);
    }
  }

  Future<Directory> _scopeDir(AppBannerImageScope scope) async {
    _root ??= Directory(
      '${(await getApplicationCacheDirectory()).path}/app_banner_images',
    );
    if (!await _root!.exists()) await _root!.create(recursive: true);
    final dir = Directory('${_root!.path}/${scope.prefix}');
    if (!await dir.exists()) await dir.create(recursive: true);
    return dir;
  }

  Future<File> _fileForToken(AppBannerImageScope scope, String logicalToken) async {
    final dir = await _scopeDir(scope);
    final name = AppBannerImageKey.diskFileName(logicalToken);
    return File('${dir.path}/$name.bin');
  }

  Future<bool> _diskExists(AppBannerImageScope scope, String logicalToken) async {
    final file = await _fileForToken(scope, logicalToken);
    return file.existsSync() && file.lengthSync() > 0;
  }

  Future<Uint8List?> _readDisk(AppBannerImageScope scope, String logicalToken) async {
    try {
      final file = await _fileForToken(scope, logicalToken);
      if (!await file.exists()) return null;
      final bytes = await file.readAsBytes();
      return bytes.isEmpty ? null : bytes;
    } catch (_) {
      return null;
    }
  }

  Future<void> _writeDisk(
    AppBannerImageScope scope,
    String logicalToken,
    Uint8List bytes,
  ) async {
    try {
      final file = await _fileForToken(scope, logicalToken);
      await file.writeAsBytes(bytes, flush: true);
    } catch (_) {
      // best-effort
    }
  }

  Future<Uint8List?> _fetchBytes(String apiPath) async {
    if (_fetchOverride != null) {
      return _fetchOverride!(apiPath);
    }
    try {
      final resp = await _dio.get<List<int>>(
        apiPath,
        options: Options(responseType: ResponseType.bytes),
      );
      final data = resp.data;
      if (data == null || data.isEmpty) return null;
      return Uint8List.fromList(data);
    } on DioException {
      return null;
    }
  }

  Future<void> _enforceDiskBudget() async {
    _root ??= Directory(
      '${(await getApplicationCacheDirectory()).path}/app_banner_images',
    );
    if (!await _root!.exists()) return;

    final files = <File>[];
    await for (final entity in _root!.list(recursive: true, followLinks: false)) {
      if (entity is File && entity.path.endsWith('.bin')) files.add(entity);
    }
    files.sort((a, b) => a.lastModifiedSync().compareTo(b.lastModifiedSync()));

    var total = files.fold<int>(0, (s, f) => s + f.lengthSync());
    var i = 0;
    while (total > _maxDiskBytes && i < files.length) {
      total -= files[i].lengthSync();
      try {
        await files[i].delete();
      } catch (_) {}
      i++;
    }
  }
}