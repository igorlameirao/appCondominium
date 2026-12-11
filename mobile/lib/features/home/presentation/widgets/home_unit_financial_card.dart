import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../app/theme/app_colors.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../shared/widgets/auth/coming_soon_message.dart';
import '../../application/home_financial_access.dart';
import '../../application/home_financial_preview_data.dart';
import '../../application/home_financial_visibility_notifier.dart';
import '../../application/home_section_collapse_store.dart';
import '../../domain/models/home_models.dart';
import '../theme/home_layout.dart';
import '../theme/home_surface.dart';
import 'home_expandable_section_header.dart';
import 'home_section_collapse_chevron.dart';

class HomeUnitFinancialCard extends ConsumerWidget {
  const HomeUnitFinancialCard({super.key, required this.viewport});

  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final revealed = ref.watch(homeFinancialRevealedProvider);
    final demoPreview = ref.watch(homeFinancialPreviewDataEnabledProvider);

    return DecoratedBox(
      decoration: HomeSurface.minimalCardDecoration(context),
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.sm),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            _CardHeader(
              revealed: revealed,
              onTogglePrivacy: () =>
                  ref.read(homeFinancialRevealedProvider.notifier).toggle(),
            ),
            const SizedBox(height: AppSpacing.xxs),
            Divider(
              height: 1,
              thickness: 1,
              color: HomeSurface.listDivider(context),
            ),
            HomeExpandableSectionBody(
              sectionKey: HomeSectionCollapseKey.financial,
              child: Padding(
                padding: const EdgeInsets.only(top: AppSpacing.xs),
                child: demoPreview
                    ? _DemoFinancialBody(viewport: viewport, revealed: revealed)
                    : _StructureTwoColumnBody(viewport: viewport),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CardHeader extends ConsumerWidget {
  const _CardHeader({
    required this.revealed,
    required this.onTogglePrivacy,
  });

  final bool revealed;
  final VoidCallback onTogglePrivacy;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final secondary = HomeSurface.secondaryText(context);
    final accent = HomeSurface.iconAccent(context);
    const sectionKey = HomeSectionCollapseKey.financial;
    void toggleSection() => ref
        .read(homeSectionExpandedProvider(sectionKey).notifier)
        .toggle();

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: toggleSection,
              borderRadius: BorderRadius.circular(8),
              child: Padding(
                padding: const EdgeInsets.only(right: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      Icons.account_balance_wallet_outlined,
                      size: 20,
                      color: accent,
                    ),
                    const SizedBox(width: AppSpacing.xs),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Financeiro da Unidade',
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(
                                  color: HomeSurface.primaryText(context),
                                  fontWeight: FontWeight.w800,
                                ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Acompanhamento mensal',
                            style:
                                Theme.of(context).textTheme.labelSmall?.copyWith(
                                      color: secondary,
                                      fontWeight: FontWeight.w500,
                                    ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        IconButton(
          onPressed: onTogglePrivacy,
          icon: Icon(
            revealed
                ? Icons.visibility_off_outlined
                : Icons.visibility_outlined,
            size: 20,
            color: secondary,
          ),
          visualDensity: VisualDensity.compact,
          padding: EdgeInsets.zero,
          constraints: const BoxConstraints(minWidth: 36, minHeight: 36),
          tooltip: revealed ? 'Ocultar valores' : 'Mostrar valores',
        ),
        HomeSectionCollapseChevron(sectionKey: sectionKey),
      ],
    );
  }
}

/// Layout de referência com valores reais (revelado) ou mascarados (olho fechado).
class _DemoFinancialBody extends StatelessWidget {
  const _DemoFinancialBody({
    required this.viewport,
    required this.revealed,
  });

  final BoxConstraints viewport;
  final bool revealed;

  @override
  Widget build(BuildContext context) {
    return _FinancialSplitRow(
      viewport: viewport,
      left: _SummaryPanel(revealed: revealed),
      right: _ChartPanel(revealed: revealed, viewport: viewport),
    );
  }
}

class _SummaryPanel extends StatelessWidget {
  const _SummaryPanel({required this.revealed});

  final bool revealed;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    final secondary = HomeSurface.secondaryText(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final greenBg = isDark
        ? AppColors.statusSuccess.withValues(alpha: 0.12)
        : AppColors.statusSuccessSurface;

    return DecoratedBox(
      decoration: BoxDecoration(
        color: greenBg,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (revealed)
              _StatusChip(label: HomeFinancialPreviewData.currentSituationLabel)
            else
              _StatusChip(
                label: '•••••',
                muted: true,
              ),
            const SizedBox(height: 4),
            Text(
              revealed
                  ? HomeFinancialPreviewData.summaryPeriodLine
                  : '•••• / •••• · Venc. ••/••/••••',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    color: secondary,
                    fontWeight: FontWeight.w600,
                    fontSize: 10,
                  ),
            ),
            const SizedBox(height: 2),
            Text(
              revealed
                  ? HomeFinancialPreviewData.monthlyChargeLabel
                  : r'R$ •••,••',
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                    color: HomeSurface.primaryText(context),
                    fontWeight: FontWeight.w800,
                    fontSize: 19,
                    letterSpacing: revealed ? 0 : 1.2,
                  ),
            ),
            const SizedBox(height: 6),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () => showComingSoonMessage(context),
                icon: const Icon(Icons.receipt_long_outlined, size: 16),
                label: const Text('Ver cobranças'),
                style: FilledButton.styleFrom(
                  backgroundColor: accent,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 7),
                  textStyle: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 11,
                  ),
                  visualDensity: VisualDensity.compact,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ChartPanel extends StatelessWidget {
  const _ChartPanel({required this.revealed, required this.viewport});

  final bool revealed;
  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    final barMaxHeight = HomeLayout.financialBarMaxHeight(viewport);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          'Evolução dos últimos 6 meses',
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: HomeSurface.secondaryText(context),
                fontWeight: FontWeight.w600,
                fontSize: 10,
              ),
        ),
        const SizedBox(height: 3),
        _FinancialBarsChart(
          bars: HomeFinancialPreviewData.bars,
          masked: !revealed,
          barMaxHeight: barMaxHeight,
        ),
        const SizedBox(height: 4),
        _ChartLegend(masked: !revealed),
      ],
    );
  }
}

class _StructureTwoColumnBody extends StatelessWidget {
  const _StructureTwoColumnBody({required this.viewport});

  final BoxConstraints viewport;

  @override
  Widget build(BuildContext context) {
    final secondary = HomeSurface.secondaryText(context);
    final accent = HomeSurface.iconAccent(context);
    return _FinancialSplitRow(
      viewport: viewport,
      left: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Situação financeira',
            style: Theme.of(context).textTheme.labelMedium?.copyWith(
                  color: secondary,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 4),
          Text(
            'Disponível quando o módulo for ativado',
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: HomeSurface.primaryText(context),
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: () => showComingSoonMessage(context),
              icon: const Icon(Icons.receipt_long_outlined, size: 18),
              label: const Text('Ver cobranças'),
              style: FilledButton.styleFrom(
                backgroundColor: accent,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 8),
                textStyle: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 12,
                ),
                visualDensity: VisualDensity.compact,
              ),
            ),
          ),
        ],
      ),
      right: DecoratedBox(
        decoration: BoxDecoration(
          color: secondary.withValues(alpha: 0.06),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: HomeSurface.listDivider(context)),
        ),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(8),
            child: Text(
              'Evolução mensal — em implantação',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    color: secondary,
                    fontWeight: FontWeight.w600,
                  ),
            ),
          ),
        ),
      ),
    );
  }
}

class _FinancialSplitRow extends StatelessWidget {
  const _FinancialSplitRow({
    required this.viewport,
    required this.left,
    required this.right,
  });

  final BoxConstraints viewport;
  final Widget left;
  final Widget right;

  @override
  Widget build(BuildContext context) {
    final divider = HomeSurface.listDivider(context);
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(flex: 11, child: left),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 6),
            child: VerticalDivider(width: 1, thickness: 1, color: divider),
          ),
          Expanded(flex: 13, child: right),
        ],
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, this.muted = false});

  final String label;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = muted
        ? HomeSurface.secondaryText(context).withValues(alpha: 0.12)
        : (isDark
            ? AppColors.statusSuccess.withValues(alpha: 0.2)
            : Colors.white.withValues(alpha: 0.85));
    final fg = muted
        ? HomeSurface.secondaryText(context)
        : AppColors.statusSuccess;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(8),
        border: muted
            ? null
            : Border.all(color: AppColors.statusSuccess.withValues(alpha: 0.25)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (!muted)
            const Icon(Icons.check_circle, size: 12, color: AppColors.statusSuccess),
          if (muted)
            Icon(Icons.circle, size: 8, color: fg.withValues(alpha: 0.5)),
          const SizedBox(width: 4),
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: fg,
                  fontWeight: FontWeight.w700,
                  fontSize: 10,
                ),
          ),
        ],
      ),
    );
  }
}

class _FinancialBarsChart extends StatelessWidget {
  const _FinancialBarsChart({
    required this.bars,
    required this.barMaxHeight,
    this.masked = false,
  });

  final List<HomeFinancialMonthBar> bars;
  final double barMaxHeight;
  final bool masked;

  static const _valueStyle = TextStyle(
    fontSize: 9,
    fontWeight: FontWeight.w700,
    height: 1.05,
  );

  @override
  Widget build(BuildContext context) {
    final barColor = masked
        ? HomeSurface.secondaryText(context).withValues(alpha: 0.22)
        : HomeSurface.iconAccent(context).withValues(alpha: 0.55);
    final secondary = HomeSurface.secondaryText(context);
    final valueColor = secondary.withValues(alpha: masked ? 0.55 : 1);

    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        for (final bar in bars)
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 1),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SizedBox(
                    height: 12,
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.bottomCenter,
                        child: Text(
                          masked ? '•••' : (bar.amountLabel ?? ''),
                          textAlign: TextAlign.center,
                          style: _valueStyle.copyWith(color: valueColor),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  SizedBox(
                    height: barMaxHeight,
                    child: Align(
                      alignment: Alignment.bottomCenter,
                      child: FractionallySizedBox(
                        heightFactor: masked
                            ? 0.55
                            : bar.amount.clamp(0.2, 1.0),
                        widthFactor: 1,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: barColor,
                            borderRadius: BorderRadius.circular(3),
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    bar.monthLabel,
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          color: secondary,
                          fontSize: 8,
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                  const SizedBox(height: 1),
                  Center(
                    child: _MonthPaymentIndicator(
                      status: bar.status,
                      muted: masked,
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _MonthPaymentIndicator extends StatelessWidget {
  const _MonthPaymentIndicator({required this.status, this.muted = false});

  final HomeFinancialMonthStatus status;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    if (muted) {
      return Icon(
        Icons.circle,
        size: 9,
        color: HomeSurface.secondaryText(context).withValues(alpha: 0.35),
      );
    }
    final (icon, color) = switch (status) {
      HomeFinancialMonthStatus.quitado => (
          Icons.check_circle,
          AppColors.statusSuccess,
        ),
      HomeFinancialMonthStatus.aVencer => (
          Icons.schedule_rounded,
          AppColors.goldAccent,
        ),
      HomeFinancialMonthStatus.vencido => (
          Icons.cancel_rounded,
          AppColors.statusDanger,
        ),
    };
    return Icon(icon, size: 10, color: color);
  }
}

class _ChartLegend extends StatelessWidget {
  const _ChartLegend({this.masked = false});

  final bool masked;

  @override
  Widget build(BuildContext context) {
    final secondary = HomeSurface.secondaryText(context);
    final barColor = masked
        ? HomeSurface.secondaryText(context).withValues(alpha: 0.3)
        : HomeSurface.iconAccent(context).withValues(alpha: 0.55);
    TextStyle legendStyle() => Theme.of(context).textTheme.labelSmall!.copyWith(
          fontSize: 8,
          color: secondary,
          fontWeight: FontWeight.w600,
        );

    Color muted(Color c) =>
        masked ? secondary.withValues(alpha: 0.35) : c;

    return Wrap(
      spacing: 5,
      runSpacing: 3,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        _LegendItem(
          icon: Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              color: barColor,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          label: 'Valor mensal (R\$)',
          style: legendStyle(),
        ),
        _LegendItem(
          icon: Icon(Icons.check_circle, size: 10, color: muted(AppColors.statusSuccess)),
          label: 'Pago',
          style: legendStyle(),
        ),
        _LegendItem(
          icon: Icon(Icons.cancel_rounded, size: 10, color: muted(AppColors.statusDanger)),
          label: 'Vencido',
          style: legendStyle(),
        ),
        _LegendItem(
          icon: Icon(Icons.schedule_rounded, size: 10, color: muted(AppColors.goldAccent)),
          label: 'A vencer',
          style: legendStyle(),
        ),
      ],
    );
  }
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({
    required this.icon,
    required this.label,
    required this.style,
  });

  final Widget icon;
  final String label;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        icon,
        const SizedBox(width: 3),
        Text(label, style: style),
      ],
    );
  }
}