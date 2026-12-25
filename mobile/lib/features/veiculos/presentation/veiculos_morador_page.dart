import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../application/veiculo_providers.dart';
import 'veiculos_ui.dart';

class VeiculosMoradorPage extends ConsumerWidget {
  const VeiculosMoradorPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unit = ref.watch(selectedUnitProvider).selected;
    final veiculos = ref.watch(veiculosMoradorProvider);
    final vagas = ref.watch(vagasMoradorProvider);

    return EncomendaMoradorPageShell(
      title: 'Veículos da unidade',
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.xl,
        ),
        children: [
          if (unit != null)
            Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.md),
              child: Text(
                unit.descricao,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: HomeSurface.secondaryText(context),
                      fontWeight: FontWeight.w600,
                    ),
              ),
            ),
          if (unit == null)
            const Text(
              'Selecione uma unidade vinculada para visualizar veículos e vagas.',
            ),
          const VeiculosSectionTitle('Veículos cadastrados'),
          veiculos.when(
            data: (items) => items.isEmpty
                ? const Text('Nenhum veículo vinculado à sua unidade.')
                : Column(
                    children: items
                        .map(
                          (v) => VeiculoPlacaTile(
                            placa: v.placa,
                            destaquePresente: v.presente,
                            linhas: [
                              if (v.modeloNome.isNotEmpty) v.modeloNome,
                            ],
                          ),
                        )
                        .toList(),
                  ),
            loading: () => const Center(child: AppLoadingIndicator()),
            error: (e, _) => const Text('Não foi possível carregar os veículos.'),
          ),
          const SizedBox(height: AppSpacing.lg),
          const VeiculosSectionTitle('Vagas da unidade'),
          vagas.when(
            data: (items) => items.isEmpty
                ? const Text('Nenhuma vaga vinculada à unidade.')
                : Column(
                    children: items
                        .map(
                          (v) => VeiculoPlacaTile(
                            placa: v.codigoVaga,
                            linhas: const [],
                            trailing: VeiculoStatusVagaChip(status: v.status),
                          ),
                        )
                        .toList(),
                  ),
            loading: () => const Center(child: AppLoadingIndicator()),
            error: (e, _) => const Text('Não foi possível carregar as vagas.'),
          ),
          if (unit != null) ...[
            const SizedBox(height: AppSpacing.lg),
            const VeiculosSectionTitle('Histórico'),
            VeiculoAtalhoListaTile(
              titulo: 'Movimentações da unidade',
              subtitulo: 'Filtros por placa e períodos de entrada e saída',
              icone: Icons.history_rounded,
              onTap: () => context.push(AppRoute.veiculosMoradorHistorico.path),
            ),
          ],
        ],
      ),
    );
  }
}