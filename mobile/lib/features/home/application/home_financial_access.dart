import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/environment.dart';
import '../../units/application/selected_unit_notifier.dart'
    show minhasUnidadesProvider, selectedUnitProvider, tenantContextGenerationProvider;

bool get _isProductionAppEnv {
  const raw = String.fromEnvironment('APP_ENV', defaultValue: 'development');
  return AppEnvironment.parse(raw) == AppEnvironment.production;
}

/// Homologação com dados fictícios no card (nunca em produção).
///
/// - Debug/profile: ativo.
/// - Release: só com `--dart-define=HOME_FINANCEIRO_DEMO=true` e **sem** `APP_ENV=production`.
bool get homeFinancialDemoDataAllowed {
  if (_isProductionAppEnv) return false;
  if (!kReleaseMode) return true;
  return const bool.fromEnvironment('HOME_FINANCEIRO_DEMO', defaultValue: false);
}

/// Elegibilidade ao card Financeiro da unidade (fonte: API em minhas-unidades).
final homeUnitFinancialAccessProvider = Provider<bool>((ref) {
  ref.watch(tenantContextGenerationProvider);
  final selected = ref.watch(selectedUnitProvider).selected;
  final unidadesAsync = ref.watch(minhasUnidadesProvider);

  if (selected == null) return false;

  return unidadesAsync.maybeWhen(
    data: (unidades) {
      for (final u in unidades) {
        if (u.idUnidade == selected.idUnidade) {
          return u.podeVerFinanceiroUnidade;
        }
      }
      return selected.podeVerFinanceiroUnidade;
    },
    orElse: () => selected.podeVerFinanceiroUnidade,
  );
});

/// Dados demonstrativos: [homeFinancialDemoDataAllowed] (o card só aparece se elegível).
final homeFinancialPreviewDataEnabledProvider = Provider<bool>(
  (ref) => homeFinancialDemoDataAllowed,
);