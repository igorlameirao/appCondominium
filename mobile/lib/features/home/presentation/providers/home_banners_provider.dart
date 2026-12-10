import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/dio_provider.dart';
import '../../data/app_banner_repository.dart';

final appBannerRepositoryProvider = Provider<AppBannerRepository>((ref) {
  return AppBannerRepository(ref.watch(dioProvider));
});