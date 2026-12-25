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
import '../../data/veiculo_models.dart';
import '../../data/veiculo_repository.dart';
import '../veiculo_placa_input.dart';
import '../veiculo_unidade_filtro_campo.dart';
import '../veiculos_filtros_ui.dart';
import '../veiculos_ui.dart';

class PortariaVeiculosPresentesPage extends ConsumerStatefulWidget {
  const PortariaVeiculosPresentesPage({super.key});

  @override
  ConsumerState<PortariaVeiculosPresentesPage> createState() =>
      _PortariaVeiculosPresentesPageState();
}

class _PortariaVeiculosPresentesPageState
    extends ConsumerState<PortariaVeiculosPresentesPage> {
  final _placaCtrl = TextEditingController();
  bool _filtrosAbertos = false;
  int? _idUnidade;
  int? _finalidade;
  DateTime? _entradaDe;
  DateTime? _entradaAte;
  bool _processando = false;
  String? _mensagemProcessamento;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final epoch = ref.read(veiculoConsultaEpochProvider);
      ref
          .read(portariaPresentesListaNotifierProvider.notifier)
          .sincronizarSeNecessario(epoch);
    });
  }

  @override
  void dispose() {
    _placaCtrl.dispose();
    super.dispose();
  }

  void _fecharTeclado() => FocusManager.instance.primaryFocus?.unfocus();

  PortariaPresentesFiltros _montarFiltros() => PortariaPresentesFiltros(
        placa: _placaCtrl.text.trim().isEmpty ? null : _placaCtrl.text.trim(),
        idUnidade: _idUnidade,
        finalidadeEntrada: _finalidade,
        entradaDe: _entradaDe,
        entradaAte: _entradaAte,
      );

  Future<void> _aplicarFiltros() async {
    _fecharTeclado();
    await ref
        .read(portariaPresentesListaNotifierProvider.notifier)
        .aplicarFiltros(_montarFiltros());
  }

  Future<void> _limparFiltros() async {
    setState(() {
      _placaCtrl.clear();
      _idUnidade = null;
      _finalidade = null;
      _entradaDe = null;
      _entradaAte = null;
    });
    await _aplicarFiltros();
  }

  Future<void> _confirmarSaida(PresentePortaria p) async {
    _fecharTeclado();
    setState(() {
      _processando = true;
      _mensagemProcessamento = 'Registrando saída…';
    });
    try {
      await ref
          .read(veiculoPortariaRepositoryProvider)
          .confirmarSaida(p.idVeiculoMovimentacao);
      marcarAlteracaoConsultaVeicular(ref);
      await ref
          .read(portariaPresentesListaNotifierProvider.notifier)
          .sincronizarSeNecessario(ref.read(veiculoConsultaEpochProvider));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Saída registrada.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erro na saída: $e')),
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

  Future<void> _cancelarEntrada(PresentePortaria p) async {
    _fecharTeclado();
    final auth = ref.read(authSessionProvider);
    if (!auth.podeCancelarEntradaVeiculo) return;
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Cancelar entrada — ${p.placa}'),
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
      _mensagemProcessamento = 'Cancelando entrada…';
    });
    try {
      await ref.read(veiculoPortariaRepositoryProvider).cancelarEntrada(
            p.idVeiculoMovimentacao,
            ctrl.text.trim(),
          );
      marcarAlteracaoConsultaVeicular(ref);
      await ref
          .read(portariaPresentesListaNotifierProvider.notifier)
          .sincronizarSeNecessario(ref.read(veiculoConsultaEpochProvider));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Entrada cancelada.')),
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
          .read(portariaPresentesListaNotifierProvider.notifier)
          .sincronizarSeNecessario(atual);
    });
    final auth = ref.watch(authSessionProvider);
    final lista = ref.watch(portariaPresentesListaNotifierProvider);
    final unidades = ref.watch(portariaUnidadesVeiculoLookupProvider);
    final podeOperar = auth.podeAlterarVeiculoAcesso;

    return EncomendaMoradorPageShell(
      title: 'Veículos presentes',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: Stack(
        children: [
          RefreshIndicator(
            onRefresh: () async {
              await ref
                  .read(portariaPresentesListaNotifierProvider.notifier)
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
                      textInputAction: TextInputAction.search,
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
                    DropdownButtonFormField<int?>(
                      decoration: const InputDecoration(
                        labelText: 'Finalidade da entrada',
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
                  ],
                ),
                const SizedBox(height: AppSpacing.md),
                if (lista.carregando && !lista.pronto)
                  const Center(child: AppLoadingIndicator())
                else if (lista.erro != null)
                  Text(lista.erro!)
                else if (lista.itens.isEmpty)
                  const Text('Nenhum veículo presente com os filtros informados.')
                else
                  ...lista.itens.map((p) {
                    final linhas = <String>[
                      if (p.unidadeRotulo != null && p.unidadeRotulo!.isNotEmpty)
                        p.unidadeRotulo!,
                      'Entrada: ${formatarDataHoraVeiculo(p.dataHoraEntrada)}',
                      if (p.finalidadeEntrada != null &&
                          rotuloFinalidadeEntrada(p.finalidadeEntrada).isNotEmpty)
                        rotuloFinalidadeEntrada(p.finalidadeEntrada),
                    ];
                    return VeiculoPlacaTile(
                      placa: p.placa,
                      linhas: linhas,
                      destaquePresente: true,
                      trailing: podeOperar
                          ? PopupMenuButton<String>(
                              onSelected: (acao) {
                                if (_processando) return;
                                if (acao == 'saida') {
                                  _confirmarSaida(p);
                                } else if (acao == 'cancelar') {
                                  _cancelarEntrada(p);
                                }
                              },
                              itemBuilder: (ctx) => [
                                const PopupMenuItem(
                                  value: 'saida',
                                  child: Text('Saída'),
                                ),
                                if (auth.podeCancelarEntradaVeiculo)
                                  const PopupMenuItem(
                                    value: 'cancelar',
                                    child: Text('Cancelar entrada'),
                                  ),
                              ],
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
                            .read(portariaPresentesListaNotifierProvider.notifier)
                            .irPagina(lista.page - 1)
                        : null,
                    onNext: lista.hasNextPage && !lista.carregando
                        ? () => ref
                            .read(portariaPresentesListaNotifierProvider.notifier)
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