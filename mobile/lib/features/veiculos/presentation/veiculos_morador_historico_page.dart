import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../application/veiculo_providers.dart';
import 'veiculo_placa_input.dart';
import 'veiculos_filtros_ui.dart';
import 'veiculos_ui.dart';

class VeiculosMoradorHistoricoPage extends ConsumerStatefulWidget {
  const VeiculosMoradorHistoricoPage({super.key});

  @override
  ConsumerState<VeiculosMoradorHistoricoPage> createState() =>
      _VeiculosMoradorHistoricoPageState();
}

class _VeiculosMoradorHistoricoPageState
    extends ConsumerState<VeiculosMoradorHistoricoPage> {
  final _placaCtrl = TextEditingController();
  bool _filtrosAbertos = false;
  DateTime? _entradaDe;
  DateTime? _entradaAte;
  DateTime? _saidaDe;
  DateTime? _saidaAte;

  @override
  void dispose() {
    _placaCtrl.dispose();
    super.dispose();
  }

  void _fecharTeclado() => FocusManager.instance.primaryFocus?.unfocus();

  MoradorHistoricoFiltros _montarFiltros() => MoradorHistoricoFiltros(
        placa: _placaCtrl.text.trim().isEmpty ? null : _placaCtrl.text.trim(),
        entradaDe: _entradaDe,
        entradaAte: _entradaAte,
        saidaDe: _saidaDe,
        saidaAte: _saidaAte,
      );

  Future<void> _aplicarFiltros() async {
    _fecharTeclado();
    await ref
        .read(moradorHistoricoListaNotifierProvider.notifier)
        .aplicarFiltros(_montarFiltros());
  }

  Future<void> _limparFiltros() async {
    setState(() {
      _placaCtrl.clear();
      _entradaDe = null;
      _entradaAte = null;
      _saidaDe = null;
      _saidaAte = null;
    });
    await _aplicarFiltros();
  }

  @override
  Widget build(BuildContext context) {
    final unit = ref.watch(selectedUnitProvider).selected;
    final lista = ref.watch(moradorHistoricoListaNotifierProvider);

    return EncomendaMoradorPageShell(
      title: 'Histórico veicular',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          await ref
              .read(moradorHistoricoListaNotifierProvider.notifier)
              .recarregar();
        },
        child: ListView(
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
              )
            else
              const Text(
                'Selecione uma unidade vinculada para consultar o histórico.',
              ),
            if (unit != null) ...[
              VeiculoFiltrosPainel(
                aberto: _filtrosAbertos,
                onToggle: () =>
                    setState(() => _filtrosAbertos = !_filtrosAbertos),
                onFiltrar: _aplicarFiltros,
                onLimpar: _limparFiltros,
                children: [
                  TextField(
                    controller: _placaCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Placa',
                      border: OutlineInputBorder(),
                      isDense: true,
                    ),
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: kPlacaInputFormatters,
                    onSubmitted: (_) => _aplicarFiltros(),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  VeiculoPeriodoDatasRow(
                    rotuloDe: 'Entrada de',
                    rotuloAte: 'Entrada até',
                    de: _entradaDe,
                    ate: _entradaAte,
                    onAlterar: (de, ate) => setState(() {
                      _entradaDe = de;
                      _entradaAte = ate;
                    }),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  VeiculoPeriodoDatasRow(
                    rotuloDe: 'Saída de',
                    rotuloAte: 'Saída até',
                    de: _saidaDe,
                    ate: _saidaAte,
                    onAlterar: (de, ate) => setState(() {
                      _saidaDe = de;
                      _saidaAte = ate;
                    }),
                  ),
                ],
              ),
              const SizedBox(height: AppSpacing.md),
              if (lista.carregando && !lista.pronto)
                const Center(child: AppLoadingIndicator())
              else if (lista.erro != null)
                Text(lista.erro!)
              else if (lista.itens.isEmpty)
                const Text('Nenhuma movimentação com os filtros informados.')
              else
                ...lista.itens.map((m) {
                  final saida = formatarDataHoraVeiculo(m.dataHoraSaida);
                  final linhas = <String>[
                    if (m.saidaAvulsa)
                      'Saída avulsa · $saida'
                    else
                      'Saída: $saida',
                    if (m.dataHoraEntrada != null)
                      'Entrada: ${formatarDataHoraVeiculo(m.dataHoraEntrada!)}',
                  ];
                  return VeiculoPlacaTile(placa: m.placa, linhas: linhas);
                }),
              if (lista.pronto && lista.totalCount > 0) ...[
                const SizedBox(height: AppSpacing.sm),
                VeiculoPaginacaoBar(
                  page: lista.page,
                  totalPages: lista.totalPages,
                  totalCount: lista.totalCount,
                  onPrevious: lista.hasPreviousPage && !lista.carregando
                      ? () => ref
                          .read(moradorHistoricoListaNotifierProvider.notifier)
                          .irPagina(lista.page - 1)
                      : null,
                  onNext: lista.hasNextPage && !lista.carregando
                      ? () => ref
                          .read(moradorHistoricoListaNotifierProvider.notifier)
                          .irPagina(lista.page + 1)
                      : null,
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}