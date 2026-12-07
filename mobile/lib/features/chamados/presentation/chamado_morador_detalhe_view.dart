import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../../core/push/push_messaging_service.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../../shared/widgets/app_snack_bar.dart';
import '../../encomendas/presentation/encomenda_autorizacao_ui.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/chamado_detalhe_refresh.dart';
import '../application/chamado_morador_providers.dart';
import '../data/chamado_codigos.dart';
import '../data/chamado_models.dart';
import '../data/chamado_repository.dart';
import 'chamado_feedback.dart';
import 'chamado_ui.dart';
import 'chamado_visualizada_marker.dart';

/// Conteúdo homologado do detalhe morador (refresh aguardado, pull-to-refresh).
class ChamadoMoradorDetalheView extends ConsumerStatefulWidget {
  const ChamadoMoradorDetalheView({required this.idChamado, super.key});

  final int idChamado;

  @override
  ConsumerState<ChamadoMoradorDetalheView> createState() =>
      _ChamadoMoradorDetalheViewState();
}

class _ChamadoMoradorDetalheViewState
    extends ConsumerState<ChamadoMoradorDetalheView> {
  bool _processando = false;

  Future<void> _recarregar() =>
      refreshChamadoDetalheMorador(ref, widget.idChamado);

  void _marcarFeedbackProprio() {
    ref
        .read(chamadoForegroundPushSuppressionProvider)
        .registrarAcaoPropria(widget.idChamado);
    ref.read(pushForegroundBannerProvider.notifier).state = null;
  }

  Future<void> _executar(
    Future<void> Function() acao, {
    String? sucesso,
  }) async {
    if (_processando) return;
    setState(() => _processando = true);
    String? mensagemSucesso;
    String? mensagemErro;
    try {
      await acao();
      await _recarregar();
      if (sucesso != null) _marcarFeedbackProprio();
      mensagemSucesso = sucesso;
    } catch (e) {
      mensagemErro =
          e is AppFailure ? e.message : 'Não foi possível concluir a ação.';
    } finally {
      if (mounted) setState(() => _processando = false);
    }
    if (!mounted) return;
    if (mensagemErro != null) {
      showAppSnackBar(mensagemErro);
    } else if (mensagemSucesso != null) {
      showAppSnackBar(mensagemSucesso);
    }
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(chamadoDetalheMoradorProvider(widget.idChamado));
    final idVinculo = ref.watch(chamadoIdVinculoAutorProvider);

    return ChamadoVisualizadaMarker(
      idChamado: widget.idChamado,
      child: EncomendaMoradorPageShell(
        title: 'Chamado',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded,
              color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: async.when(
          skipLoadingOnReload: true,
          loading: () => const Center(child: AppLoadingIndicator()),
          error: (err, _) => Center(
            child: Text(
              err is AppFailure
                  ? err.message
                  : 'Não foi possível carregar o chamado.',
              textAlign: TextAlign.center,
              style: TextStyle(color: HomeSurface.secondaryText(context)),
            ),
          ),
          data: (item) => Stack(
            children: [
              RefreshIndicator(
                onRefresh: _recarregar,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(
                    HomeLayout.pageHorizontalPadding,
                    AppSpacing.xs,
                    HomeLayout.pageHorizontalPadding,
                    AppSpacing.lg,
                  ),
                  children: [
                    _cabecalho(context, item),
                    const SizedBox(height: AppSpacing.md),
                    _historico(context, item),
                    const SizedBox(height: AppSpacing.lg),
                    ..._acoesMorador(context, item, idVinculo),
                  ],
                ),
              ),
              if (_processando || async.isReloading)
                Positioned.fill(
                  child: AbsorbPointer(
                    child: ColoredBox(
                      color: Color(async.isReloading ? 0x33000000 : 0x66000000),
                      child: const Center(child: AppLoadingIndicator()),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _cabecalho(BuildContext context, ChamadoDetalhe item) {
    return Container(
      decoration: HomeSurface.minimalCardDecoration(context),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  item.protocolo,
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                ),
              ),
              ChamadoSituacaoExibicao(
                situacao: item.situacao,
                reaberturaPendente: item.reaberturaPendente,
                alinhamento: CrossAxisAlignment.end,
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.sm),
          Text(item.assunto, style: Theme.of(context).textTheme.titleSmall),
          const SizedBox(height: AppSpacing.md),
          _linha(context, 'Categoria', item.categoriaNome),
          _linha(context, 'Visibilidade',
              rotuloVisibilidadeChamado(item.visibilidade)),
          if (item.localProblema?.isNotEmpty == true)
            _linha(context, 'Local', item.localProblema!),
          if (item.unidadeExibicao?.isNotEmpty == true)
            _linha(context, 'Unidade', item.unidadeExibicao!),
          _linha(
              context, 'Aberto em', formatarDataHoraLocal(item.dataHoraAbertura)),
          const SizedBox(height: AppSpacing.md),
          Text(
            item.descricao,
            style: Theme.of(context).textTheme.bodyMedium,
          ),
        ],
      ),
    );
  }

  Widget _linha(BuildContext context, String label, String valor) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xs),
      child: RichText(
        text: TextSpan(
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: HomeSurface.secondaryText(context),
              ),
          children: [
            TextSpan(
              text: '$label: ',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            TextSpan(
              text: valor,
              style: TextStyle(color: HomeSurface.primaryText(context)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _historico(BuildContext context, ChamadoDetalhe item) {
    final lista = item.historico;
    if (lista.isEmpty) return const SizedBox.shrink();
    final repo = ref.read(chamadoRepositoryProvider);
    return ExpansionTile(
      key: ValueKey<int>(item.dataHoraUltimaMovimentacao.millisecondsSinceEpoch),
      tilePadding: EdgeInsets.zero,
      initiallyExpanded: true,
      title: Text(
        'Histórico',
        style: TextStyle(
          color: HomeSurface.primaryText(context),
          fontWeight: FontWeight.w700,
        ),
      ),
      children: [
        for (final h in lista)
          chamadoHistoricoTile(
            context,
            h,
            carregarAnexo: repo.baixarAnexo,
          ),
      ],
    );
  }

  List<Widget> _acoesMorador(
    BuildContext context,
    ChamadoDetalhe item,
    int? idVinculo,
  ) {
    if (idVinculo == null) {
      return [
        Text(
          'Selecione uma unidade para interagir com este chamado.',
          style: TextStyle(color: HomeSurface.secondaryText(context)),
        ),
      ];
    }
    final repo = ref.read(chamadoRepositoryProvider);
    final acoes = item.acoes;
    final botoes = <Widget>[];

    if (acoes.podeSeguir) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () => _executar(
                  () => repo.seguir(
                      idChamado: item.idChamado, idVinculo: idVinculo),
                  sucesso: ChamadoFeedbackSucesso.seguindo,
                ),
        icon: const Icon(Icons.bookmark_add_outlined),
        label: const Text('Acompanhar'),
      ));
    }
    if (acoes.podeDeixarDeSeguir) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () => _executar(
                  () => repo.deixarDeSeguir(
                    idChamado: item.idChamado,
                    idVinculo: idVinculo,
                  ),
                  sucesso: ChamadoFeedbackSucesso.deixouDeSeguir,
                ),
        icon: const Icon(Icons.bookmark_remove_outlined),
        label: const Text('Deixar de acompanhar'),
      ));
    }
    if (acoes.podeComplementar) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final pedido = await solicitarMensagemComImagensDialog(
                  context,
                  titulo: 'Complemento',
                  label: 'Mensagem',
                );
                if (pedido == null) return;
                final chave = DateTime.now().microsecondsSinceEpoch.toString();
                await _executar(
                  () => repo.complementarMorador(
                    idChamado: item.idChamado,
                    idVinculo: idVinculo,
                    mensagem: pedido.mensagem,
                    imagens: pedido.imagens.isEmpty ? null : pedido.imagens,
                    idempotencyKey: chave,
                  ),
                  sucesso: ChamadoFeedbackSucesso.complementoEnviado,
                );
              },
        icon: const Icon(Icons.chat_bubble_outline),
        label: const Text('Complementar'),
      ));
    }
    if (acoes.podeCancelar) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: const Text('Cancelar chamado'),
                    content: const Text('Deseja cancelar este chamado?'),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx, false),
                        child: const Text('Não'),
                      ),
                      FilledButton(
                        onPressed: () => Navigator.pop(ctx, true),
                        child: const Text('Sim'),
                      ),
                    ],
                  ),
                );
                if (ok != true) return;
                await _executar(
                  () => repo.cancelarMorador(
                    idChamado: item.idChamado,
                    idVinculo: idVinculo,
                  ),
                  sucesso: ChamadoFeedbackSucesso.cancelado,
                );
              },
        icon: const Icon(Icons.cancel_outlined),
        label: const Text('Cancelar'),
      ));
    }
    if (acoes.podeSolicitarReabertura) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final pedido = await solicitarMensagemComImagensDialog(
                  context,
                  titulo: 'Solicitar reabertura',
                  label: 'Motivo',
                );
                if (pedido == null) return;
                final chave = DateTime.now().microsecondsSinceEpoch.toString();
                await _executar(
                  () => repo.solicitarReabertura(
                    idChamado: item.idChamado,
                    idVinculo: idVinculo,
                    mensagem: pedido.mensagem,
                    imagens: pedido.imagens.isEmpty ? null : pedido.imagens,
                    idempotencyKey: chave,
                  ),
                  sucesso: ChamadoFeedbackSucesso.reaberturaSolicitada,
                );
              },
        icon: const Icon(Icons.replay),
        label: const Text('Solicitar reabertura'),
      ));
    }

    if (botoes.isEmpty) return const [];
    return [
      Wrap(
        spacing: AppSpacing.sm,
        runSpacing: AppSpacing.sm,
        children: botoes,
      ),
    ];
  }
}