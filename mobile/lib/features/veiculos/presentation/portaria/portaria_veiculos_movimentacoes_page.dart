import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/theme/app_spacing.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../lookup/data/cadastro_lookup_models.dart';
import '../../application/veiculo_providers.dart';
import '../../data/veiculo_date_util.dart';
import '../../data/veiculo_models.dart';
import '../../data/veiculo_repository.dart';
import '../veiculo_placa_input.dart';
import '../veiculo_unidade_filtro_campo.dart';
import '../veiculos_filtros_ui.dart';
import '../veiculos_ui.dart';

class PortariaVeiculosMovimentacoesPage extends ConsumerStatefulWidget {
  const PortariaVeiculosMovimentacoesPage({super.key});

  @override
  ConsumerState<PortariaVeiculosMovimentacoesPage> createState() =>
      _PortariaVeiculosMovimentacoesPageState();
}

class _PortariaVeiculosMovimentacoesPageState
    extends ConsumerState<PortariaVeiculosMovimentacoesPage> {
  final _placaCtrl = TextEditingController();
  bool _filtrosAbertos = false;
  int? _idUnidade;
  int? _finalidade;
  String? _tipoMovimentacao;
  DateTime? _saidaDe;
  DateTime? _saidaAte;
  DateTime? _entradaDe;
  DateTime? _entradaAte;
  bool _processando = false;
  String? _mensagemProcessamento;

  @override
  void initState() {
    super.initState();
    final hoje = hojeDiaLocal();
    _saidaDe = hoje;
    _saidaAte = hoje;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final epoch = ref.read(veiculoConsultaEpochProvider);
      ref
          .read(portariaHistoricoListaNotifierProvider.notifier)
          .sincronizarSeNecessario(epoch);
    });
  }

  @override
  void dispose() {
    _placaCtrl.dispose();
    super.dispose();
  }

  void _fecharTeclado() => FocusManager.instance.primaryFocus?.unfocus();

  PortariaHistoricoFiltros _montarFiltros() => PortariaHistoricoFiltros(
        placa: _placaCtrl.text.trim().isEmpty ? null : _placaCtrl.text.trim(),
        idUnidade: _idUnidade,
        saidaDe: _saidaDe,
        saidaAte: _saidaAte,
        entradaDe: _entradaDe,
        entradaAte: _entradaAte,
        finalidadeEntrada: _finalidade,
        tipoMovimentacao: _tipoMovimentacao,
      );

  Future<void> _aplicarFiltros() async {
    _fecharTeclado();
    await ref
        .read(portariaHistoricoListaNotifierProvider.notifier)
        .aplicarFiltros(_montarFiltros());
  }

  Future<void> _limparFiltros() async {
    final hoje = hojeDiaLocal();
    setState(() {
      _placaCtrl.clear();
      _idUnidade = null;
      _finalidade = null;
      _tipoMovimentacao = null;
      _entradaDe = null;
      _entradaAte = null;
      _saidaDe = hoje;
      _saidaAte = hoje;
    });
    await _aplicarFiltros();
  }

  Future<void> _cancelarSaida(VeiculoHistoricoResumo h) async {
    _fecharTeclado();
    final auth = ref.read(authSessionProvider);
    if (!auth.podeCancelarSaidaVeiculo || !h.podeCancelarSaida) return;
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Cancelar saída — ${h.placa}'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(labelText: 'Justificativa'),
          maxLines: 3,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Voltar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim().length >= 3),
            child: const Text('Confirmar'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    setState(() {
      _processando = true;
      _mensagemProcessamento = 'Cancelando saída…';
    });
    try {
      await ref.read(veiculoPortariaRepositoryProvider).cancelarSaida(
            h.idVeiculoMovimentacao,
            ctrl.text.trim(),
          );
      marcarAlteracaoConsultaVeicular(ref);
      await ref
          .read(portariaHistoricoListaNotifierProvider.notifier)
          .sincronizarSeNecessario(ref.read(veiculoConsultaEpochProvider));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Saída cancelada; veículo voltou aos presentes.'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erro: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _processando = false;
          _mensagemProcessamento = null;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<int>(veiculoConsultaEpochProvider, (anterior, atual) {
      if (anterior == atual) return;
      ref
          .read(portariaHistoricoListaNotifierProvider.notifier)
          .sincronizarSeNecessario(atual);
    });
    final auth = ref.watch(authSessionProvider);
    final lista = ref.watch(portariaHistoricoListaNotifierProvider);
    final unidades = ref.watch(portariaUnidadesVeiculoLookupProvider);

    return EncomendaMoradorPageShell(
      title: 'Movimentações',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: Stack(
        children: [
          RefreshIndicator(
            onRefresh: () async {
              await ref
                  .read(portariaHistoricoListaNotifierProvider.notifier)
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
                VeiculoFiltrosPainel(
                  aberto: _filtrosAbertos,
                  onToggle: () => setState(() => _filtrosAbertos = !_filtrosAbertos),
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
                    unidades.when(
                      loading: () => const LinearProgressIndicator(),
                      error: (_, _) => const SizedBox.shrink(),
                      data: (List<UnidadeLookupItem> items) =>
                          VeiculoUnidadeFiltroCampo(
                        unidades: items,
                        idUnidade: _idUnidade,
                        onChanged: (v) => setState(() => _idUnidade = v),
                      ),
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
                      onLimparPeriodo: () => setState(() {
                        _saidaDe = null;
                        _saidaAte = null;
                      }),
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
                    DropdownButtonFormField<int?>(
                      decoration: const InputDecoration(
                        labelText: 'Finalidade',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                      value: _finalidade,
                      items: [
                        const DropdownMenuItem(value: null, child: Text('Todas')),
                        ...finalidadesEntradaVeiculo.entries.map(
                          (e) => DropdownMenuItem(
                            value: e.key,
                            child: Text(e.value),
                          ),
                        ),
                      ],
                      onChanged: (v) => setState(() => _finalidade = v),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    DropdownButtonFormField<String?>(
                      decoration: const InputDecoration(
                        labelText: 'Tipo de movimentação',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                      value: _tipoMovimentacao,
                      items: const [
                        DropdownMenuItem(value: null, child: Text('Todas')),
                        DropdownMenuItem(
                          value: 'com_entrada',
                          child: Text('Com entrada registrada'),
                        ),
                        DropdownMenuItem(
                          value: 'saida_avulsa',
                          child: Text('Saída avulsa'),
                        ),
                      ],
                      onChanged: (v) => setState(() => _tipoMovimentacao = v),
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
                  ...lista.itens.map((h) {
                    final saida = formatarDataHoraVeiculo(h.dataHoraSaida);
                    final linhas = <String>[
                      if (h.unidadeRotulo != null && h.unidadeRotulo!.isNotEmpty)
                        h.unidadeRotulo!,
                      if (h.saidaAvulsa)
                        'Saída avulsa · $saida'
                      else
                        'Saída: $saida',
                      if (h.dataHoraEntrada != null)
                        'Entrada: ${formatarDataHoraVeiculo(h.dataHoraEntrada!)}',
                      if (h.finalidadeEntrada > 0)
                        rotuloFinalidadeEntrada(h.finalidadeEntrada),
                      rotuloTipoSaidaHistorico(h.saidaAvulsa),
                    ];
                    return VeiculoPlacaTile(
                      placa: h.placa,
                      linhas: linhas,
                      trailing: auth.podeCancelarSaidaVeiculo && h.podeCancelarSaida
                          ? IconButton(
                              icon: const Icon(Icons.undo),
                              tooltip: 'Cancelar saída',
                              onPressed: _processando
                                  ? null
                                  : () => _cancelarSaida(h),
                            )
                          : null,
                    );
                  }),
                if (lista.pronto && lista.totalCount > 0) ...[
                  const SizedBox(height: AppSpacing.sm),
                  VeiculoPaginacaoBar(
                    page: lista.page,
                    totalPages: lista.totalPages,
                    totalCount: lista.totalCount,
                    onPrevious: lista.hasPreviousPage && !lista.carregando
                        ? () => ref
                            .read(portariaHistoricoListaNotifierProvider.notifier)
                            .irPagina(lista.page - 1)
                        : null,
                    onNext: lista.hasNextPage && !lista.carregando
                        ? () => ref
                            .read(portariaHistoricoListaNotifierProvider.notifier)
                            .irPagina(lista.page + 1)
                        : null,
                  ),
                ],
              ],
            ),
          ),
          VeiculosProcessingOverlay(
            visivel: _processando,
            mensagem: _mensagemProcessamento,
          ),
        ],
      ),
    );
  }
}