import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/presentation/encomenda_autorizacao_ui.dart';
import '../../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../../../shared/widgets/app_snack_bar.dart';
import '../../../../core/push/push_messaging_service.dart';
import '../../application/chamado_admin_providers.dart';
import '../../application/chamado_detalhe_refresh.dart';
import '../../data/chamado_codigos.dart';
import '../../data/chamado_models.dart';
import '../../data/chamado_repository.dart';
import '../chamado_feedback.dart';
import '../chamado_ui.dart';

class ChamadoAdminDetalhePage extends ConsumerStatefulWidget {
  const ChamadoAdminDetalhePage({required this.idChamado, super.key});

  final int idChamado;

  @override
  ConsumerState<ChamadoAdminDetalhePage> createState() =>
      _ChamadoAdminDetalhePageState();
}

class _ChamadoAdminDetalhePageState extends ConsumerState<ChamadoAdminDetalhePage> {
  bool _processando = false;

  Future<void> _recarregar() =>
      refreshChamadoDetalheAdmin(ref, widget.idChamado);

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
      mensagemErro = e is AppFailure ? e.message : 'Não foi possível concluir a ação.';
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
    final auth = ref.watch(authSessionProvider);
    final async = ref.watch(chamadoDetalheAdminProvider(widget.idChamado));

    if (!auth.podeVerChamado) {
      return EncomendaMoradorPageShell(
        title: 'Chamado',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: Center(
          child: Text(
            'Sem permissão para visualizar este chamado.',
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
      );
    }

    return EncomendaMoradorPageShell(
      title: 'Operar chamado',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: async.when(
        skipLoadingOnReload: true,
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (_, __) => Center(
          child: Text(
            'Não foi possível carregar o chamado.',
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
                  ..._acoesAdmin(context, item, auth.podeAlterarChamado),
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
          Text(item.assunto),
          const SizedBox(height: AppSpacing.md),
          if (item.autor != null) _linha(context, 'Solicitante', item.autor!.nome),
          _linha(context, 'Categoria', item.categoriaNome),
          _linha(context, 'Visibilidade', rotuloVisibilidadeChamado(item.visibilidade)),
          if (item.localProblema?.isNotEmpty == true)
            _linha(context, 'Local', item.localProblema!),
          _linha(context, 'Aberto em', formatarDataHoraLocal(item.dataHoraAbertura)),
          const SizedBox(height: AppSpacing.md),
          Text(item.descricao),
        ],
      ),
    );
  }

  Widget _linha(BuildContext context, String label, String valor) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xs),
      child: Text('$label: $valor'),
    );
  }

  Widget _historico(BuildContext context, ChamadoDetalhe item) {
    final repo = ref.read(chamadoRepositoryProvider);
    final lista = item.historico;
    return ExpansionTile(
      key: ValueKey<int>(item.dataHoraUltimaMovimentacao.millisecondsSinceEpoch),
      tilePadding: EdgeInsets.zero,
      initiallyExpanded: true,
      title: const Text('Histórico', style: TextStyle(fontWeight: FontWeight.w700)),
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

  List<Widget> _acoesAdmin(
    BuildContext context,
    ChamadoDetalhe item,
    bool podeAlterar,
  ) {
    if (!podeAlterar) {
      return [
        Text(
          'Você possui apenas permissão de visualização.',
          style: TextStyle(color: HomeSurface.secondaryText(context)),
        ),
      ];
    }

    final repo = ref.read(chamadoRepositoryProvider);
    final acoes = item.acoes;
    final botoes = <Widget>[];

    if (acoes.podeConfirmarRecebimento) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () => _executar(
                  () => repo.confirmarRecebimento(item.idChamado),
                  sucesso: ChamadoFeedbackSucesso.recebimentoConfirmado,
                ),
        icon: const Icon(Icons.inbox_outlined),
        label: const Text('Confirmar recebimento'),
      ));
    }
    if (acoes.podeAtualizarAdmin) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final pedido = await solicitarMensagemComImagensDialog(
                  context,
                  titulo: 'Atualização',
                  label: 'Mensagem',
                );
                if (pedido == null) return;
                final chave = DateTime.now().microsecondsSinceEpoch.toString();
                await _executar(
                  () => repo.atualizarAdmin(
                    idChamado: item.idChamado,
                    mensagem: pedido.mensagem,
                    imagens: pedido.imagens.isEmpty ? null : pedido.imagens,
                    idempotencyKey: chave,
                  ),
                  sucesso: ChamadoFeedbackSucesso.atualizacaoPublicada,
                );
              },
        icon: const Icon(Icons.update),
        label: const Text('Publicar atualização'),
      ));
    }
    if (acoes.podeAlterarVisibilidade) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final nova = await _escolherVisibilidade(context);
                if (nova == null) return;
                await _executar(
                  () => repo.alterarVisibilidade(
                    idChamado: item.idChamado,
                    visibilidade: nova,
                  ),
                  sucesso: ChamadoFeedbackSucesso.visibilidadeAlterada,
                );
              },
        icon: const Icon(Icons.visibility_outlined),
        label: const Text('Alterar visibilidade'),
      ));
    }
    if (acoes.podeFinalizar) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final pedido = await solicitarMensagemComImagensDialog(
                  context,
                  titulo: 'Finalizar',
                  label: 'Mensagem de solução',
                );
                if (pedido == null) return;
                final chave = DateTime.now().microsecondsSinceEpoch.toString();
                await _executar(
                  () => repo.finalizar(
                    idChamado: item.idChamado,
                    mensagem: pedido.mensagem,
                    imagens: pedido.imagens.isEmpty ? null : pedido.imagens,
                    idempotencyKey: chave,
                  ),
                  sucesso: ChamadoFeedbackSucesso.finalizado,
                );
              },
        icon: const Icon(Icons.check_circle_outline),
        label: const Text('Finalizar'),
      ));
    }
    if (acoes.podeCancelarAdmin) {
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final msg = await solicitarTextoDialog(
                  context,
                  titulo: 'Cancelar chamado',
                  label: 'Justificativa',
                );
                if (msg == null) return;
                await _executar(
                  () => repo.cancelarAdmin(
                    idChamado: item.idChamado,
                    justificativa: msg,
                  ),
                  sucesso: ChamadoFeedbackSucesso.cancelado,
                );
              },
        icon: const Icon(Icons.cancel_outlined),
        label: const Text('Cancelar'),
      ));
    }
    if (acoes.podeDecidirReabertura &&
        item.idChamadoHistoricoReaberturaPendente != null) {
      final idSol = item.idChamadoHistoricoReaberturaPendente!;
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () => _executar(
                  () => repo.aprovarReabertura(idSol),
                  sucesso: ChamadoFeedbackSucesso.reaberturaAprovada,
                ),
        icon: const Icon(Icons.thumb_up_outlined),
        label: const Text('Aprovar reabertura'),
      ));
      botoes.add(FilledButton.tonalIcon(
        onPressed: _processando
            ? null
            : () async {
                final msg = await solicitarTextoDialog(
                  context,
                  titulo: 'Rejeitar reabertura',
                  label: 'Justificativa',
                );
                if (msg == null) return;
                await _executar(
                  () => repo.rejeitarReabertura(
                    idSolicitacao: idSol,
                    justificativa: msg,
                  ),
                  sucesso: ChamadoFeedbackSucesso.reaberturaRejeitada,
                );
              },
        icon: const Icon(Icons.thumb_down_outlined),
        label: const Text('Rejeitar reabertura'),
      ));
    }

    if (botoes.isEmpty) {
      return [
        Text(
          'Nenhuma ação disponível neste momento.',
          style: TextStyle(color: HomeSurface.secondaryText(context)),
        ),
      ];
    }

    return [
      Wrap(
        spacing: AppSpacing.sm,
        runSpacing: AppSpacing.sm,
        children: botoes,
      ),
    ];
  }

  Future<int?> _escolherVisibilidade(BuildContext context) async {
    const opcoes = [
      (ChamadoCodigos.visibilidadePrivado, 'Privado'),
      (ChamadoCodigos.visibilidadePublicoBloco, 'Público no bloco'),
      (ChamadoCodigos.visibilidadePublicoCondominio, 'Público no condomínio'),
    ];
    return showDialog<int>(
      context: context,
      builder: (ctx) => SimpleDialog(
        title: const Text('Nova visibilidade'),
        children: [
          for (final op in opcoes)
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, op.$1),
              child: Text(op.$2),
            ),
        ],
      ),
    );
  }
}