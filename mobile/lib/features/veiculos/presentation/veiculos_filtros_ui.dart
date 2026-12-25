import 'package:flutter/material.dart';

import '../../../app/theme/app_spacing.dart';
import '../../encomendas/application/encomenda_periodo_retirada.dart';
import '../../home/presentation/theme/home_surface.dart';

class VeiculoFiltrosPainel extends StatelessWidget {
  const VeiculoFiltrosPainel({
    required this.aberto,
    required this.onToggle,
    required this.children,
    required this.onFiltrar,
    required this.onLimpar,
    super.key,
  });

  final bool aberto;
  final VoidCallback onToggle;
  final List<Widget> children;
  final VoidCallback onFiltrar;
  final VoidCallback onLimpar;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onToggle,
            borderRadius: BorderRadius.circular(12),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.xs),
              child: Row(
                children: [
                  Icon(Icons.tune_rounded, size: 20, color: HomeSurface.iconAccent(context)),
                  const SizedBox(width: AppSpacing.xs),
                  Text(
                    'Filtros',
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  const Spacer(),
                  Icon(
                    aberto ? Icons.expand_less : Icons.expand_more,
                    color: HomeSurface.secondaryText(context),
                  ),
                ],
              ),
            ),
          ),
        ),
        if (aberto) ...[
          const SizedBox(height: AppSpacing.xs),
          ...children,
          const SizedBox(height: AppSpacing.sm),
          Row(
            children: [
              OutlinedButton(onPressed: onLimpar, child: const Text('Limpar')),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: FilledButton(
                  onPressed: onFiltrar,
                  child: const Text('Filtrar'),
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}

class VeiculoPeriodoDatasRow extends StatelessWidget {
  const VeiculoPeriodoDatasRow({
    required this.rotuloDe,
    required this.rotuloAte,
    required this.de,
    required this.ate,
    required this.onAlterar,
    this.onLimparPeriodo,
    super.key,
  });

  final String rotuloDe;
  final String rotuloAte;
  final DateTime? de;
  final DateTime? ate;
  final void Function(DateTime? de, DateTime? ate) onAlterar;
  final VoidCallback? onLimparPeriodo;

  Future<void> _escolher(
    BuildContext context, {
    required bool inicial,
  }) async {
    final base = inicial ? (de ?? DateTime.now()) : (ate ?? DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: base,
      firstDate: DateTime(2000),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked == null) return;
    final novoDe = inicial ? picked : de;
    final novoAte = inicial ? ate : picked;
    if (novoDe != null && novoAte != null && novoDe.isAfter(novoAte)) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('A data inicial não pode ser posterior à data final.'),
        ),
      );
      return;
    }
    onAlterar(novoDe, novoAte);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: VeiculoCampoData(
                rotulo: rotuloDe,
                valor: de != null ? formatarDataRotulo(de!) : '—',
                onTap: () => _escolher(context, inicial: true),
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            Expanded(
              child: VeiculoCampoData(
                rotulo: rotuloAte,
                valor: ate != null ? formatarDataRotulo(ate!) : '—',
                onTap: () => _escolher(context, inicial: false),
              ),
            ),
          ],
        ),
        if (onLimparPeriodo != null && (de != null || ate != null))
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: onLimparPeriodo,
              child: const Text('Limpar período'),
            ),
          ),
      ],
    );
  }
}

class VeiculoCampoData extends StatelessWidget {
  const VeiculoCampoData({
    required this.rotulo,
    required this.valor,
    required this.onTap,
    super.key,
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
          decoration: BoxDecoration(
            border: Border.all(
              color: HomeSurface.secondaryText(context).withValues(alpha: 0.25),
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
            vertical: AppSpacing.xs + 2,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                rotulo,
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: HomeSurface.secondaryText(context),
                      fontWeight: FontWeight.w700,
                    ),
              ),
              Text(
                valor,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}