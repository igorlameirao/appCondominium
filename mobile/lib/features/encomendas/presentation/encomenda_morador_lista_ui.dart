import 'package:flutter/material.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/encomenda_morador_retiradas_notifier.dart';
import '../application/encomenda_periodo_retirada.dart';
import '../data/encomenda_models.dart';

enum AbaEncomendasMorador { pendentes, retiradas }

class SeletorAbasEncomendas extends StatelessWidget {
  const SeletorAbasEncomendas({
    required this.aba,
    required this.pendentes,
    required this.retiradas,
    required this.onSelecionar,
    super.key,
  });

  final AbaEncomendasMorador aba;
  final int pendentes;
  final int retiradas;
  final ValueChanged<AbaEncomendasMorador> onSelecionar;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
  final fundo = isDark
        ? Colors.white.withValues(alpha: 0.06)
        : Colors.white.withValues(alpha: 0.85);
    final borda = HomeSurface.iconAccent(context).withValues(alpha: isDark ? 0.35 : 0.2);

    return DecoratedBox(
      decoration: BoxDecoration(
        color: fundo,
        borderRadius: BorderRadius.circular(28),
        border: Border.all(color: borda),
        boxShadow: HomeSurface.minimalShadow(context),
      ),
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Row(
          children: [
            Expanded(
              child: _OpcaoAba(
                ativa: aba == AbaEncomendasMorador.pendentes,
                rotulo: 'Pendentes ($pendentes)',
                icone: null,
                onTap: () => onSelecionar(AbaEncomendasMorador.pendentes),
              ),
            ),
            Expanded(
              child: _OpcaoAba(
                ativa: aba == AbaEncomendasMorador.retiradas,
                rotulo: 'Retiradas ($retiradas)',
                icone: Icons.check_rounded,
                onTap: () => onSelecionar(AbaEncomendasMorador.retiradas),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OpcaoAba extends StatelessWidget {
  const _OpcaoAba({
    required this.ativa,
    required this.rotulo,
    required this.onTap,
    this.icone,
  });

  final bool ativa;
  final String rotulo;
  final VoidCallback onTap;
  final IconData? icone;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final corAtiva = isDark ? AppColors.bluePrimary : AppColors.blueDeep;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(24),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeInOut,
          padding: const EdgeInsets.symmetric(vertical: 11, horizontal: AppSpacing.xs),
          decoration: BoxDecoration(
            color: ativa ? corAtiva : Colors.transparent,
            borderRadius: BorderRadius.circular(24),
            boxShadow: ativa
                ? [
                    BoxShadow(
                      color: corAtiva.withValues(alpha: isDark ? 0.35 : 0.25),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ]
                : null,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icone != null && ativa) ...[
                Icon(icone, size: 16, color: Colors.white),
                const SizedBox(width: AppSpacing.xxs),
              ],
              Flexible(
                child: Text(
                  rotulo,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: ativa ? Colors.white : HomeSurface.primaryText(context),
                        fontWeight: FontWeight.w700,
                      ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class FiltrosRetiradasMorador extends StatelessWidget {
  const FiltrosRetiradasMorador({
    required this.filtro,
    required this.totalFiltrado,
    required this.onPreset,
    required this.onPeriodoPersonalizado,
    required this.onMaisFiltros,
    super.key,
  });

  final EncomendasMoradorRetiradasFiltro filtro;
  final int totalFiltrado;
  final ValueChanged<PeriodoRetiradaPreset> onPreset;
  final void Function(DateTime inicio, DateTime fim) onPeriodoPersonalizado;
  final VoidCallback onMaisFiltros;

  @override
  Widget build(BuildContext context) {
    final intervalo = filtro.intervalo;
    final resumo =
        'Exibindo $totalFiltrado encomendas retiradas no período de '
        '${formatarDataRotulo(intervalo.rotuloInicioLocal)} a '
        '${formatarDataRotulo(intervalo.rotuloFimLocal)}.';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'Período da retirada',
          style: Theme.of(context).textTheme.labelMedium?.copyWith(
                color: HomeSurface.secondaryText(context),
                fontWeight: FontWeight.w600,
              ),
        ),
        const SizedBox(height: AppSpacing.xxs),
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Expanded(
              child: _DropdownPeriodo(
                preset: filtro.preset,
                onPreset: onPreset,
                onPersonalizado: onPeriodoPersonalizado,
                personalizadoInicio: filtro.personalizadoInicio,
                personalizadoFim: filtro.personalizadoFim,
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            _BotaoMaisFiltros(onTap: onMaisFiltros),
          ],
        ),
        if (filtro.preset == PeriodoRetiradaPreset.personalizado) ...[
          const SizedBox(height: AppSpacing.sm),
          _DatasPersonalizadas(
            inicio: filtro.personalizadoInicio,
            fim: filtro.personalizadoFim,
            onAlterar: onPeriodoPersonalizado,
          ),
        ],
        const SizedBox(height: AppSpacing.sm),
        Text(
          resumo,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: HomeSurface.secondaryText(context),
                height: 1.35,
              ),
        ),
      ],
    );
  }
}

class _DropdownPeriodo extends StatelessWidget {
  const _DropdownPeriodo({
    required this.preset,
    required this.onPreset,
    required this.onPersonalizado,
    this.personalizadoInicio,
    this.personalizadoFim,
  });

  final PeriodoRetiradaPreset preset;
  final ValueChanged<PeriodoRetiradaPreset> onPreset;
  final void Function(DateTime inicio, DateTime fim) onPersonalizado;
  final DateTime? personalizadoInicio;
  final DateTime? personalizadoFim;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: HomeSurface.cardBackground(context),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: HomeSurface.iconAccent(context).withValues(alpha: isDark ? 0.35 : 0.25),
        ),
        boxShadow: HomeSurface.minimalShadow(context),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.xs + 2,
        ),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<PeriodoRetiradaPreset>(
            isExpanded: true,
            value: preset,
            icon: Icon(Icons.expand_more_rounded, color: HomeSurface.iconAccent(context)),
            items: const [
              DropdownMenuItem(
                value: PeriodoRetiradaPreset.ultimos30Dias,
                child: Text('Últimos 30 dias'),
              ),
              DropdownMenuItem(
                value: PeriodoRetiradaPreset.ultimos90Dias,
                child: Text('Últimos 90 dias'),
              ),
              DropdownMenuItem(
                value: PeriodoRetiradaPreset.ultimos12Meses,
                child: Text('Últimos 12 meses'),
              ),
              DropdownMenuItem(
                value: PeriodoRetiradaPreset.personalizado,
                child: Text('Personalizado'),
              ),
            ],
            onChanged: (valor) async {
              if (valor == null) return;
              if (valor == PeriodoRetiradaPreset.personalizado) {
                final agora = DateTime.now();
                final ini = personalizadoInicio ??
                    DateTime(agora.year, agora.month, agora.day)
                        .subtract(const Duration(days: 29));
                final fim = personalizadoFim ?? agora;
                onPersonalizado(ini, fim);
              } else {
                onPreset(valor);
              }
            },
          ),
        ),
      ),
    );
  }
}

class _DatasPersonalizadas extends StatelessWidget {
  const _DatasPersonalizadas({
    required this.inicio,
    required this.fim,
    required this.onAlterar,
  });

  final DateTime? inicio;
  final DateTime? fim;
  final void Function(DateTime inicio, DateTime fim) onAlterar;

  Future<void> _escolher(BuildContext context, {required bool inicial}) async {
    final base = inicial ? (inicio ?? DateTime.now()) : (fim ?? DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: base,
      firstDate: DateTime(2000),
      lastDate: DateTime.now(),
    );
    if (picked == null) return;
    final novoIni = inicial ? picked : (inicio ?? picked);
    final novoFim = inicial ? (fim ?? picked) : picked;
    if (novoIni.isAfter(novoFim)) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('A data inicial não pode ser posterior à data final.'),
        ),
      );
      return;
    }
    onAlterar(novoIni, novoFim);
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: _CampoData(
            rotulo: 'Data inicial',
            valor: inicio != null ? formatarDataRotulo(inicio!) : '—',
            onTap: () => _escolher(context, inicial: true),
          ),
        ),
        const SizedBox(width: AppSpacing.xs),
        Expanded(
          child: _CampoData(
            rotulo: 'Data final',
            valor: fim != null ? formatarDataRotulo(fim!) : '—',
            onTap: () => _escolher(context, inicial: false),
          ),
        ),
      ],
    );
  }
}

class _CampoData extends StatelessWidget {
  const _CampoData({
    required this.rotulo,
    required this.valor,
    required this.onTap,
  });

  final String rotulo;
  final String valor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Ink(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
            vertical: AppSpacing.xs + 2,
          ),
          decoration: BoxDecoration(
            color: HomeSurface.cardBackground(context),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: HomeSurface.iconAccent(context).withValues(alpha: 0.25),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                rotulo,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: HomeSurface.secondaryText(context),
                    ),
              ),
              const SizedBox(height: 2),
              Text(
                valor,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.primaryText(context),
                      fontWeight: FontWeight.w700,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BotaoMaisFiltros extends StatelessWidget {
  const _BotaoMaisFiltros({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cor = HomeSurface.iconAccent(context);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Ink(
          height: 48,
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
          ),
          decoration: BoxDecoration(
            color: HomeSurface.cardBackground(context),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: cor.withValues(alpha: 0.3)),
            boxShadow: HomeSurface.minimalShadow(context),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.tune_rounded, size: 18, color: cor),
              const SizedBox(width: AppSpacing.xxs),
              Text(
                'Mais filtros',
                style: Theme.of(context).textTheme.labelLarge?.copyWith(
                      color: cor,
                      fontWeight: FontWeight.w700,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class PaginacaoEncomendasMorador extends StatelessWidget {
  const PaginacaoEncomendasMorador({
    required this.listagem,
    required this.pageSize,
    required this.onPageSize,
    required this.onPrevious,
    required this.onNext,
    super.key,
  });

  final MoradorEncomendaListaPaginada listagem;
  final int pageSize;
  final ValueChanged<int> onPageSize;
  final VoidCallback onPrevious;
  final VoidCallback onNext;

  @override
  Widget build(BuildContext context) {
    final cor = HomeSurface.iconAccent(context);
    final textoPagina = listagem.totalPages == 0
        ? '0 de 0'
        : '${listagem.page} de ${listagem.totalPages}';

    return DecoratedBox(
      decoration: BoxDecoration(
        color: HomeSurface.cardBackground(context),
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        border: Border.all(color: cor.withValues(alpha: 0.22)),
        boxShadow: HomeSurface.minimalShadow(context),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: AppSpacing.xs + 2,
        ),
        child: Row(
          children: [
            Text(
              'Itens por página',
              style: Theme.of(context).textTheme.labelMedium?.copyWith(
                    color: HomeSurface.secondaryText(context),
                  ),
            ),
            const SizedBox(width: AppSpacing.xs),
            DropdownButtonHideUnderline(
              child: DropdownButton<int>(
                value: pageSize,
                items: const [
                  DropdownMenuItem(value: 10, child: Text('10')),
                  DropdownMenuItem(value: 20, child: Text('20')),
                  DropdownMenuItem(value: 50, child: Text('50')),
                ],
                onChanged: (v) {
                  if (v != null) onPageSize(v);
                },
              ),
            ),
            const Spacer(),
            Text(
              textoPagina,
              style: Theme.of(context).textTheme.labelLarge?.copyWith(
                    color: HomeSurface.primaryText(context),
                    fontWeight: FontWeight.w700,
                  ),
            ),
            IconButton(
              onPressed: listagem.hasPreviousPage ? onPrevious : null,
              icon: Icon(Icons.chevron_left_rounded, color: cor),
              visualDensity: VisualDensity.compact,
            ),
            IconButton(
              onPressed: listagem.hasNextPage ? onNext : null,
              icon: Icon(Icons.chevron_right_rounded, color: cor),
              visualDensity: VisualDensity.compact,
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> exibirMaisFiltrosRetiradas(
  BuildContext context, {
  String? transportadoraInicial,
  String? codigoInicial,
  required void Function(String? transportadora, String? codigo) onAplicar,
}) async {
  final transportadoraCtrl = TextEditingController(text: transportadoraInicial ?? '');
  final codigoCtrl = TextEditingController(text: codigoInicial ?? '');

  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    useSafeArea: true,
    builder: (ctx) {
      final teclado = MediaQuery.viewInsetsOf(ctx).bottom;
      final navInferior = MediaQuery.viewPaddingOf(ctx).bottom;
      final rodape = teclado > 0 ? teclado + AppSpacing.sm : navInferior + AppSpacing.sm;

      return Padding(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.md,
          0,
          AppSpacing.md,
          rodape,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Mais filtros',
                style: Theme.of(ctx).textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w800,
                      color: HomeSurface.primaryText(ctx),
                    ),
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: transportadoraCtrl,
                decoration: const InputDecoration(labelText: 'Transportadora'),
              ),
              const SizedBox(height: AppSpacing.sm),
              TextField(
                controller: codigoCtrl,
                decoration: const InputDecoration(labelText: 'Código da encomenda'),
              ),
              const SizedBox(height: AppSpacing.md),
              FilledButton(
                onPressed: () {
                  onAplicar(
                    transportadoraCtrl.text.trim().isEmpty
                        ? null
                        : transportadoraCtrl.text.trim(),
                    codigoCtrl.text.trim().isEmpty ? null : codigoCtrl.text.trim(),
                  );
                  Navigator.pop(ctx);
                },
                child: const Text('Aplicar filtros'),
              ),
            ],
          ),
        ),
      );
    },
  );

  transportadoraCtrl.dispose();
  codigoCtrl.dispose();
}