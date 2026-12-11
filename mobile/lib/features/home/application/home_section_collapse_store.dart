import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../app/theme/theme_mode_controller.dart';
import '../../../core/security/jwt_payload.dart';
import '../../auth/application/auth_session_notifier.dart';

enum HomeSectionCollapseKey {
  pending('pendencias'),
  financial('financeiro'),
  activities('atividades'),
  services('servicos');

  const HomeSectionCollapseKey(this.storageSuffix);
  final String storageSuffix;
}

class HomeSectionCollapseStore {
  HomeSectionCollapseStore(this._prefs);

  final SharedPreferences _prefs;

  static String keyFor(int? idPessoa, HomeSectionCollapseKey section) =>
      'home_sec_exp_${idPessoa ?? 0}_${section.storageSuffix}';

  bool readExpanded({
    required int? idPessoa,
    required HomeSectionCollapseKey section,
  }) {
    return _prefs.getBool(keyFor(idPessoa, section)) ?? true;
  }

  Future<void> writeExpanded({
    required int? idPessoa,
    required HomeSectionCollapseKey section,
    required bool expanded,
  }) async {
    await _prefs.setBool(keyFor(idPessoa, section), expanded);
  }
}

final homeSectionCollapseStoreProvider = Provider<HomeSectionCollapseStore>((ref) {
  return HomeSectionCollapseStore(ref.watch(sharedPreferencesProvider));
});

final homeSectionExpandedProvider = NotifierProvider.family<
    HomeSectionExpandedNotifier, bool, HomeSectionCollapseKey>(
  HomeSectionExpandedNotifier.new,
);

class HomeSectionExpandedNotifier extends FamilyNotifier<bool, HomeSectionCollapseKey> {
  @override
  bool build(HomeSectionCollapseKey arg) {
    ref.watch(authSessionProvider);
    return ref.read(homeSectionCollapseStoreProvider).readExpanded(
          idPessoa: _idPessoa(),
          section: arg,
        );
  }

  Future<void> toggle() async {
    final next = !state;
    state = next;
    await ref.read(homeSectionCollapseStoreProvider).writeExpanded(
          idPessoa: _idPessoa(),
          section: arg,
          expanded: next,
        );
  }

  int? _idPessoa() {
    final token = ref.read(authSessionProvider).token;
    if (token == null) return null;
    return JwtPayload.fromToken(token)?.idPessoa;
  }
}