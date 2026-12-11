import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../units/application/selected_unit_notifier.dart';

/// Revelação dos valores financeiros na Home (inicia oculto; não persiste).
final homeFinancialRevealedProvider =
    NotifierProvider<HomeFinancialVisibilityNotifier, bool>(
  HomeFinancialVisibilityNotifier.new,
);

class HomeFinancialVisibilityNotifier extends Notifier<bool> {
  @override
  bool build() {
    ref.listen<int>(tenantContextGenerationProvider, (_, _) {
      state = false;
    });
    return false;
  }

  void toggle() => state = !state;

  void hide() => state = false;
}