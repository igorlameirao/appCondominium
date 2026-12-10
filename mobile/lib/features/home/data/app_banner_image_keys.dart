import '../domain/models/home_models.dart';
import 'app_banner_image_cache.dart';

String appBannerImageSlotFromPath(String apiPath) {
  if (apiPath.contains('arte-completa')) return 'arte-completa';
  return 'lateral';
}

String? appBannerObjectIdForPath(HomeFeaturedHighlight h, String apiPath) {
  if (apiPath.contains('arte-completa')) {
    return h.midiaArteObjectId;
  }
  return h.midiaLateralObjectId;
}

List<AppBannerImageKey> appBannerImageKeysForHighlight(HomeFeaturedHighlight h) {
  final id = int.tryParse(h.id) ?? 0;
  if (id <= 0) return const [];

  final keys = <AppBannerImageKey>[];
  final lateral = h.imageApiPath;
  final lateralId = h.midiaLateralObjectId;
  if (lateral != null &&
      lateral.isNotEmpty &&
      lateralId != null &&
      lateralId.isNotEmpty) {
    keys.add(AppBannerImageKey(
      idBanner: id,
      slot: 'lateral',
      objectId: lateralId,
      apiPath: lateral,
    ));
  }
  final arte = h.imageApiPathArte;
  final arteId = h.midiaArteObjectId;
  if (arte != null && arte.isNotEmpty && arteId != null && arteId.isNotEmpty) {
    keys.add(AppBannerImageKey(
      idBanner: id,
      slot: 'arte-completa',
      objectId: arteId,
      apiPath: arte,
    ));
  }
  return keys;
}

AppBannerImageKey? appBannerImageKeyForDisplay(
  HomeFeaturedHighlight h,
  String apiPath,
) {
  final id = int.tryParse(h.id) ?? 0;
  final objectId = appBannerObjectIdForPath(h, apiPath);
  if (id <= 0 || apiPath.isEmpty || objectId == null || objectId.isEmpty) {
    return null;
  }
  return AppBannerImageKey(
    idBanner: id,
    slot: appBannerImageSlotFromPath(apiPath),
    objectId: objectId,
    apiPath: apiPath,
  );
}