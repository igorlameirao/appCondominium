import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../application/veiculo_providers.dart';
import '../../data/veiculo_models.dart';
import '../../data/veiculo_repository.dart';
import '../../ocr/placa_camera_scan_page.dart';
import '../veiculo_placa_input.dart';
import '../veiculos_ui.dart';

class PortariaVeiculosPage extends ConsumerStatefulWidget {
  const PortariaVeiculosPage({super.key});

  @override
  ConsumerState<PortariaVeiculosPage> createState() =>
      _PortariaVeiculosPageState();
}

class _PortariaVeiculosPageState extends ConsumerState<PortariaVeiculosPage> {
  final _placaCtrl = TextEditingController();
  final _placaFocus = FocusNode();
  VeiculoAcessoPesquisaResult? _pesquisa;
  bool _buscando = false;
  bool _processando = false;
  String? _mensagemProcessamento;
  int _finalidade = 1;

  @override
  void dispose() {
    _placaCtrl.dispose();
    _placaFocus.dispose();
    super.dispose();
  }

  void _fecharTeclado() {
    _placaFocus.unfocus();
    FocusManager.instance.primaryFocus?.unfocus();
  }

  Future<void> _reconcilePesquisa() async {
    if (_pesquisa == null) return;
    final placa = _placaCtrl.text.trim();
    if (placa.isEmpty) return;
    final r =
        await ref.read(veiculoPortariaRepositoryProvider).pesquisarPlaca(placa);
    if (mounted) setState(() => _pesquisa = r);
  }

  Future<void> _aposAlteracaoConsulta({bool limparPesquisa = false}) async {
    marcarAlteracaoConsultaVeicular(ref);
    if (limparPesquisa && mounted) {
      setState(() {
        _pesquisa = null;
        _placaCtrl.clear();
      });
    }
  }

  Future<void> _refreshPainel({bool reconcilePesquisa = false}) async {
    ref.invalidate(veiculoPainelPortariaProvider);
    if (reconcilePesquisa) {
      await _reconcilePesquisa();
    }
  }

  Future<void> _abrirLeituraPlaca() async {
    _fecharTeclado();
    final placa = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const PlacaCameraScanPage()),
    );
    if (!mounted || placa == null || placa.isEmpty) return;
    setState(() => _placaCtrl.text = placa);
    await _pesquisar();
  }

  Future<void> _pesquisar() async {
    _fecharTeclado();
    final placa = _placaCtrl.text.trim();
    if (placa.isEmpty) return;
    setState(() {
      _buscando = true;
      _pesquisa = null;
    });
    try {
      final repo = ref.read(veiculoPortariaRepositoryProvider);
      final r = await repo.pesquisarPlaca(placa);
      if (mounted) setState(() => _pesquisa = r);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erro na pesquisa: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _buscando = false);
    }
  }

  VeiculoEntradaPayload _payloadBase(VeiculoDetalheOperacional v) =>
      VeiculoEntradaPayload(
        idVeiculo: v.idVeiculo,
        finalidadeEntrada: _finalidade,
        idUnidade: v.idUnidade,
      );

  bool _camposEntradaOk() =>
      _finalidade > 0 &&
      (!finalidadeExigeUnidade(_finalidade) ||
          (_pesquisa?.veiculo?.idUnidade != null));

  bool get _podeOperarSaidaAvulsa {
    final v = _pesquisa?.veiculo;
    final auth = ref.read(authSessionProvider);
    return v != null &&
        !v.presente &&
        v.ativo &&
        auth.podeAlterarVeiculoAcesso &&
        auth.podeSaidaAvulsaVeiculo &&
        _camposEntradaOk();
  }

  Future<void> _fluxoEntrada(VeiculoEntradaPayload payload) async {
    final repo = ref.read(veiculoPortariaRepositoryProvider);
    try {
      var pre = await repo.preChecarEntrada(payload);
      if (pre.codigo == 'alerta_unidade' || pre.codigo == 'alerta_capacidade') {
        final ok = await _confirmarDialog(pre.mensagem);
        if (!ok) return;
        payload = VeiculoEntradaPayload(
          idVeiculo: payload.idVeiculo,
          finalidadeEntrada: payload.finalidadeEntrada,
          idUnidade: payload.idUnidade,
          confirmarAlertaUnidade:
              pre.codigo == 'alerta_unidade' || payload.confirmarAlertaUnidade,
          confirmarAlertaCapacidade:
              pre.codigo == 'alerta_capacidade' || payload.confirmarAlertaCapacidade,
          confirmarLiberacaoExcepcional: payload.confirmarLiberacaoExcepcional,
        );
        pre = await repo.preChecarEntrada(payload);
      }
      if (pre.codigo == 'liberacao_excepcional') {
        if (!ref.read(authSessionProvider).podeLiberacaoExcepcionalVeiculo) {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(pre.mensagem)),
            );
          }
          return;
        }
        final ok = await _confirmarDialog(pre.mensagem);
        if (!ok) return;
        payload = VeiculoEntradaPayload(
          idVeiculo: payload.idVeiculo,
          finalidadeEntrada: payload.finalidadeEntrada,
          idUnidade: payload.idUnidade,
          confirmarAlertaUnidade: payload.confirmarAlertaUnidade,
          confirmarAlertaCapacidade: payload.confirmarAlertaCapacidade,
          confirmarLiberacaoExcepcional: true,
        );
      }
      if (pre.codigo == 'bloqueio_unidade' ||
          pre.codigo == 'bloqueio_inativo') {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(pre.mensagem)),
          );
        }
        return;
      }
      setState(() => _mensagemProcessamento = 'Registrando entrada…');
      await repo.confirmarEntrada(payload);
      if (mounted) {
        await _aposAlteracaoConsulta(limparPesquisa: true);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Entrada registrada.')),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erro na entrada: $e')),
        );
      }
    }
  }

  Future<bool> _confirmarDialog(String mensagem) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        content: Text(mensagem),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Confirmar'),
          ),
        ],
      ),
    );
    return ok ?? false;
  }

  Future<void> _iniciarEntrada() async {
    final v = _pesquisa?.veiculo;
    if (v == null || v.presente || !v.ativo) return;
    _fecharTeclado();
    setState(() => _processando = true);
    try {
      await _fluxoEntrada(_payloadBase(v));
    } finally {
      if (mounted) {
        setState(() {
          _processando = false;
          _mensagemProcessamento = null;
        });
      }
    }
  }

  Future<void> _saidaPesquisa() async {
    final v = _pesquisa?.veiculo;
    final idMov = v?.idMovimentacaoAberta;
    if (idMov == null || !v!.presente) return;
    _fecharTeclado();
    setState(() {
      _processando = true;
      _mensagemProcessamento = 'Registrando saída…';
    });
    try {
      await ref.read(veiculoPortariaRepositoryProvider).confirmarSaida(idMov);
      if (mounted) {
        await _aposAlteracaoConsulta(limparPesquisa: true);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Saída registrada.')),
          );
        }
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

  Future<void> _saidaAvulsa() async {
    final v = _pesquisa?.veiculo;
    if (v == null || v.presente || !v.ativo || !_podeOperarSaidaAvulsa) return;
    _fecharTeclado();
    final ok = await _confirmarDialog(
      'Registrar saída avulsa para ${v.placa}? O veículo continuará cadastrado.',
    );
    if (!ok) return;
    setState(() {
      _processando = true;
      _mensagemProcessamento = 'Registrando saída avulsa…';
    });
    try {
      await ref.read(veiculoPortariaRepositoryProvider).saidaAvulsa(
            idVeiculo: v.idVeiculo,
            finalidadeEntrada: _finalidade,
            idUnidade: finalidadeExigeUnidade(_finalidade) ? v.idUnidade : null,
            confirmar: true,
          );
      if (mounted) {
        await _aposAlteracaoConsulta(limparPesquisa: true);
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Saída avulsa registrada.')),
          );
        }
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
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeVerVeiculoAcesso) {
      return const EncomendaMoradorPageShell(
        title: 'Controle veicular',
        body: Center(child: Text('Sem permissão para esta função.')),
      );
    }

    ref.listen<int>(veiculoConsultaEpochProvider, (anterior, atual) {
      if (anterior == atual) return;
      if (_pesquisa != null) {
        unawaited(_reconcilePesquisa());
      }
    });
    final painel = ref.watch(veiculoPainelPortariaProvider);
    final podeOperar = auth.podeAlterarVeiculoAcesso;
    final v = _pesquisa?.veiculo;

    final conteudo = RefreshIndicator(
      onRefresh: () => _refreshPainel(reconcilePesquisa: true),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.md,
          AppSpacing.xl,
        ),
        children: [
          painel.when(
            data: (p) => VeiculoOcupacaoCard(
              presentes: p.presentesTotal,
              capacidade: p.capacidadeGeral,
            ),
            loading: () => const Padding(
              padding: EdgeInsets.symmetric(vertical: AppSpacing.sm),
              child: LinearProgressIndicator(),
            ),
            error: (e, _) => Text('Erro painel: $e'),
          ),
          const SizedBox(height: AppSpacing.md),
          const VeiculosSectionTitle('Pesquisar placa'),
          const SizedBox(height: AppSpacing.xs),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: TextField(
                  controller: _placaCtrl,
                  focusNode: _placaFocus,
                  decoration: const InputDecoration(
                    hintText: 'Digite a placa',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                  textCapitalization: TextCapitalization.characters,
                  inputFormatters: kPlacaInputFormatters,
                  textInputAction: TextInputAction.search,
                  onSubmitted: (_) => _pesquisar(),
                ),
              ),
              const SizedBox(width: AppSpacing.xs),
              SizedBox(
                height: 48,
                width: 48,
                child: OutlinedButton(
                  onPressed: _buscando ? null : _abrirLeituraPlaca,
                  style: OutlinedButton.styleFrom(
                    padding: EdgeInsets.zero,
                    minimumSize: const Size(48, 48),
                  ),
                  child: const Icon(Icons.photo_camera_outlined),
                ),
              ),
              const SizedBox(width: AppSpacing.xs),
              SizedBox(
                height: 48,
                child: FilledButton(
                  onPressed: _buscando ? null : _pesquisar,
                  child: _buscando
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Buscar'),
                ),
              ),
            ],
          ),
          if (_pesquisa != null) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(_pesquisa!.mensagem),
            if (_pesquisa!.exigeCadastro)
              const Text('Cadastre o veículo na administração web.'),
            if (v != null) ...[
              const SizedBox(height: AppSpacing.sm),
              VeiculoPesquisaDetalheCard(veiculo: v),
              const SizedBox(height: AppSpacing.sm),
              if (!v.presente && v.ativo && podeOperar) ...[
                DropdownButtonFormField<int>(
                  value: _finalidade,
                  decoration: const InputDecoration(
                    labelText: 'Finalidade da entrada',
                    border: OutlineInputBorder(),
                  ),
                  items: finalidadesEntradaVeiculo.entries
                      .map((e) => DropdownMenuItem(
                            value: e.key,
                            child: Text(e.value),
                          ))
                      .toList(),
                  onChanged: _processando
                      ? null
                      : (val) => setState(() => _finalidade = val ?? 1),
                ),
                const SizedBox(height: AppSpacing.sm),
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: FilledButton(
                    onPressed:
                        _processando || !_camposEntradaOk() ? null : _iniciarEntrada,
                    child: const Text('Registrar entrada'),
                  ),
                ),
                if (auth.podeSaidaAvulsaVeiculo) ...[
                  const SizedBox(height: AppSpacing.sm),
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: OutlinedButton(
                      onPressed:
                          _processando || !_podeOperarSaidaAvulsa ? null : _saidaAvulsa,
                      child: const Text('Saída avulsa'),
                    ),
                  ),
                ],
              ],
              if (v.presente && podeOperar) ...[
                SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: FilledButton(
                    onPressed: _processando ? null : _saidaPesquisa,
                    child: const Text('Registrar saída'),
                  ),
                ),
              ],
            ],
          ],
          const SizedBox(height: AppSpacing.lg),
          const VeiculosSectionTitle('Consultas'),
          VeiculoAtalhoListaTile(
            titulo: 'Veículos presentes',
            subtitulo: 'Filtros, paginação e operações de saída',
            icone: Icons.directions_car_rounded,
            onTap: () => context.push(AppRoute.portariaVeiculosPresentes.path),
          ),
          VeiculoAtalhoListaTile(
            titulo: 'Movimentações',
            subtitulo: 'Histórico de saídas do condomínio',
            icone: Icons.history_rounded,
            onTap: () => context.push(AppRoute.portariaVeiculosMovimentacoes.path),
          ),
        ],
      ),
    );

    return EncomendaMoradorPageShell(
      title: 'Controle veicular',
      body: Stack(
        children: [
          conteudo,
          VeiculosProcessingOverlay(
            visivel: _processando,
            mensagem: _mensagemProcessamento,
          ),
        ],
      ),
    );
  }
}