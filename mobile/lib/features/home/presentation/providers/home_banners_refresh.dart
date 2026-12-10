import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../application/home_banners_notifier.dart';

void refreshHomeFeaturedBanners(WidgetRef ref) {
  ref.read(homeBannersNotifierProvider.notifier).syncManual();
}