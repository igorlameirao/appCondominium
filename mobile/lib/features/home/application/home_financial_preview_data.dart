import '../domain/models/home_models.dart';

/// Dados demonstrativos do card (somente não-release + elegibilidade na unidade).
abstract final class HomeFinancialPreviewData {
  static const currentSituationLabel = 'Em dia';
  static const referenceMonthLabel = 'Dezembro / 2026';
  static const monthlyChargeLabel = r'R$ 820,00';
  static const dueDateShortLabel = 'Venc. 10/12/2026';

  /// Referência + vencimento em linha única no resumo compacto.
  static const summaryPeriodLine = 'Dez / 2026 · Venc. 10/12/2026';

  static const bars = <HomeFinancialMonthBar>[
    HomeFinancialMonthBar(
      monthLabel: 'Jun',
      amount: 0.78,
      amountLabel: '780',
      status: HomeFinancialMonthStatus.quitado,
    ),
    HomeFinancialMonthBar(
      monthLabel: 'Jul',
      amount: 0.82,
      amountLabel: '820',
      status: HomeFinancialMonthStatus.quitado,
    ),
    HomeFinancialMonthBar(
      monthLabel: 'Ago',
      amount: 0.95,
      amountLabel: '950',
      status: HomeFinancialMonthStatus.quitado,
    ),
    HomeFinancialMonthBar(
      monthLabel: 'Set',
      amount: 0.82,
      amountLabel: '820',
      status: HomeFinancialMonthStatus.vencido,
    ),
    HomeFinancialMonthBar(
      monthLabel: 'Out',
      amount: 0.82,
      amountLabel: '820',
      status: HomeFinancialMonthStatus.quitado,
    ),
    HomeFinancialMonthBar(
      monthLabel: 'Nov',
      amount: 0.98,
      amountLabel: '980',
      status: HomeFinancialMonthStatus.aVencer,
    ),
  ];
}