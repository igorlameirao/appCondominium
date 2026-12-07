import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../chamados/data/chamado_models.dart';
import '../../encomendas/application/encomenda_morador_providers.dart';
import '../../encomendas/data/encomenda_models.dart';
import '../../encomendas/presentation/encomenda_autorizacao_ui.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/chamado_notificacao_providers.dart';
import '../application/encomenda_notificacao_providers.dart';
import '../data/chamado_notificacao_visualizada_store.dart';

class HomeNotificationsPage extends ConsumerStatefulWidget {
  const HomeNotificationsPage({super.key});

  @override
  ConsumerState<HomeNotificationsPage> createState() =>
      _HomeNotificationsPageState();
}

class _HomeNotificationsPageState extends ConsumerState<HomeNotificationsPage> {
  bool _encomendasExpandida = false;
  bool _chamadosExpandida = false;

  @override
  Widget build(BuildContext context) {
    final pendentesAsync = ref.watch(encomendasMoradorPendentesProvider);
    final chamadosAsync = ref.watch(chamadoMoradorNotificacoesListaProvider);
    final visualizadasEncomenda =
        ref.watch(encomendaNotificacoesVisualizadasProvider);
    final vistasChamado = ref.watch(chamadoNotificacoesVistasProvider);

    final carregando = pendentesAsync.isLoading || chamadosAsync.isLoading;
    final erro = pendentesAsync.hasError && !pendentesAsync.hasValue
        ? pendentesAsync.error
        : (chamadosAsync.hasError && !chamadosAsync.hasValue
            ? chamadosAsync.error
            : null);

    final encomendas = pendentesAsync.valueOrNull ?? const [];
    final chamados = chamadosAsync.valueOrNull ?? const [];
    final naoLidasEncomendas = encomendas
        .where((e) => !visualizadasEncomenda.contains(e.idGuardaEncomenda))
        .length;
    return EncomendaMoradorPageShell(
      title: 'Notificações',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: carregando && encomendas.isEmpty && chamados.isEmpty
          ? const Center(child: AppLoadingIndicator())
          : erro != null && encomendas.isEmpty && chamados.isEmpty
              ? Padding(
                  padding: const EdgeInsets.all(HomeLayout.pageHorizontalPadding),
                  child: Text(
                    'Não foi possível carregar as notificações.',
                    style: TextStyle(color: HomeSurface.secondaryText(context)),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.fromLTRB(
                    HomeLayout.pageHorizontalPadding,
                    AppSpacing.xs,
                    HomeLayout.pageHorizontalPadding,
                    AppSpacing.lg,
                  ),
                  children: [
                    _SecaoEncomendas(
                      expandida: _encomendasExpandida,
                      onToggle: () => setState(
                        () => _encomendasExpandida = !_encomendasExpandida,
                      ),
                      itens: encomendas,
                      visualizadas: visualizadasEncomenda,
                      onMarcarTodas: naoLidasEncomendas == 0
                          ? null
                          : () async {
                              await ref
                                  .read(encomendaNotificacoesVisualizadasProvider
                                      .notifier)
                                  .marcarTodas(encomendas
                                      .map((e) => e.idGuardaEncomenda));
                              if (mounted) setState(() {});
                            },
                      onAbrir: (id) => context.push(
                        AppRoute.encomendasLista.listaComExpansaoFor(id),
                      ),
                    ),
                    const SizedBox(height: AppSpacing.sm),
                    _SecaoChamados(
                      expandida: _chamadosExpandida,
                      onToggle: () => setState(
                        () => _chamadosExpandida = !_chamadosExpandida,
                      ),
                      itens: chamados,
                      vistas: vistasChamado,
                      onMarcarTodas: chamados.isEmpty ||
                              chamados.every((c) => !chamadoTemAtualizacaoNaoLida(
                                    dataHoraUltimaMovimentacao:
                                        c.dataHoraUltimaMovimentacao,
                                    vistas: vistasChamado,
                                    idChamado: c.idChamado,
                                  ))
                          ? null
                          : () async {
                              await ref
                                  .read(chamadoNotificacoesVistasProvider.notifier)
                                  .marcarTodos(chamados);
                              if (mounted) setState(() {});
                            },
                      onAbrir: (id) => context.push(
                        AppRoute.chamadoDetalhe.chamadoMoradorFor(id),
                      ),
                    ),
                  ],
                ),
    );
  }
}

class _SecaoEncomendas extends StatelessWidget {
  const _SecaoEncomendas({
    required this.expandida,
    required this.onToggle,
    required this.itens,
    required this.visualizadas,
    required this.onAbrir,
    this.onMarcarTodas,
  });

  final bool expandida;
  final VoidCallback onToggle;
  final List<GuardaEncomendaResumo> itens;
  final Set<int> visualizadas;
  final ValueChanged<int> onAbrir;
  final Future<void> Function()? onMarcarTodas;

  @override
  Widget build(BuildContext context) {
    final naoLidas =
        itens.where((e) => !visualizadas.contains(e.idGuardaEncomenda)).length;

    return DecoratedBox(
      decoration: HomeSurface.minimalCardDecoration(context),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onToggle,
            borderRadius: const BorderRadius.vertical(
              top: Radius.circular(HomeSurface.minimalRadius),
            ),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.sm,
                AppSpacing.sm,
                AppSpacing.sm,
                AppSpacing.sm,
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.inventory_2_outlined,
                    color: HomeSurface.iconAccent(context),
                    size: 22,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Expanded(
                    child: Text(
                      'Encomendas',
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  ),
                  if (naoLidas > 0)
                    _BadgeContador(naoLidas),
                  Icon(
                    expandida
                        ? Icons.keyboard_arrow_up_rounded
                        : Icons.keyboard_arrow_down_rounded,
                    color: HomeSurface.secondaryText(context),
                  ),
                ],
              ),
            ),
          ),
          if (expandida) ...[
            Divider(height: 1, color: HomeSurface.listDivider(context)),
            if (onMarcarTodas != null)
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: onMarcarTodas,
                  child: const Text('Marcar como lidas'),
                ),
              ),
            if (itens.isEmpty)
              _vazio(context, 'Nenhuma encomenda pendente de retirada.')
            else
              ...itens.map(
                (item) => _NotificacaoEncomendaTile(
                  item: item,
                  nova: !visualizadas.contains(item.idGuardaEncomenda),
                  onTap: () => onAbrir(item.idGuardaEncomenda),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _SecaoChamados extends StatelessWidget {
  const _SecaoChamados({
    required this.expandida,
    required this.onToggle,
    required this.itens,
    required this.vistas,
    required this.onAbrir,
    this.onMarcarTodas,
  });

  final bool expandida;
  final VoidCallback onToggle;
  final List<ChamadoResumo> itens;
  final Map<int, String> vistas;
  final ValueChanged<int> onAbrir;
  final Future<void> Function()? onMarcarTodas;

  @override
  Widget build(BuildContext context) {
    final naoLidas = itens
        .where((c) => chamadoTemAtualizacaoNaoLida(
              dataHoraUltimaMovimentacao: c.dataHoraUltimaMovimentacao,
              vistas: vistas,
              idChamado: c.idChamado,
            ))
        .length;

    return DecoratedBox(
      decoration: HomeSurface.minimalCardDecoration(context),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onToggle,
            borderRadius: const BorderRadius.vertical(
              top: Radius.circular(HomeSurface.minimalRadius),
            ),
            child: Padding(
              padding: const EdgeInsets.all(AppSpacing.sm),
              child: Row(
                children: [
                  Icon(
                    Icons.support_agent_outlined,
                    color: HomeSurface.iconAccent(context),
                    size: 22,
                  ),
                  const SizedBox(width: AppSpacing.xs),
                  Expanded(
                    child: Text(
                      'Chamados',
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w800,
                          ),
                    ),
                  ),
                  if (naoLidas > 0) _BadgeContador(naoLidas),
                  Icon(
                    expandida
                        ? Icons.keyboard_arrow_up_rounded
                        : Icons.keyboard_arrow_down_rounded,
                    color: HomeSurface.secondaryText(context),
                  ),
                ],
              ),
            ),
          ),
          if (expandida) ...[
            Divider(height: 1, color: HomeSurface.listDivider(context)),
            if (onMarcarTodas != null)
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: onMarcarTodas,
                  child: const Text('Marcar como lidas'),
                ),
              ),
            if (itens.isEmpty)
              _vazio(context, 'Nenhuma atualização recente nos seus chamados.')
            else
              ...itens.map(
                (item) => _NotificacaoChamadoTile(
                  item: item,
                  nova: chamadoTemAtualizacaoNaoLida(
                    dataHoraUltimaMovimentacao: item.dataHoraUltimaMovimentacao,
                    vistas: vistas,
                    idChamado: item.idChamado,
                  ),
                  onTap: () => onAbrir(item.idChamado),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

Widget _vazio(BuildContext context, String texto) {
  return Padding(
    padding: const EdgeInsets.all(AppSpacing.md),
    child: Text(
      texto,
      style: Theme.of(context).textTheme.bodySmall?.copyWith(
            color: HomeSurface.secondaryText(context),
          ),
    ),
  );
}

class _BadgeContador extends StatelessWidget {
  const _BadgeContador(this.valor);

  final int valor;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(right: AppSpacing.xs),
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: HomeSurface.iconAccent(context).withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        '$valor',
        style: TextStyle(
          color: HomeSurface.iconAccent(context),
          fontWeight: FontWeight.w800,
          fontSize: 11,
        ),
      ),
    );
  }
}

class _NotificacaoEncomendaTile extends StatelessWidget {
  const _NotificacaoEncomendaTile({
    required this.item,
    required this.nova,
    required this.onTap,
  });

  final GuardaEncomendaResumo item;
  final bool nova;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final titulo = item.codigoEncomenda ?? 'Encomenda #${item.idGuardaEncomenda}';
    final subtitulo = item.dataHoraEntrada != null
        ? 'Recebida em: ${formatarDataHoraLocal(item.dataHoraEntrada)}'
        : 'Aguardando retirada na portaria';

    return _tileNotificacao(
      context,
      titulo: titulo,
      subtitulo: subtitulo,
      nova: nova,
      onTap: onTap,
    );
  }
}

class _NotificacaoChamadoTile extends StatelessWidget {
  const _NotificacaoChamadoTile({
    required this.item,
    required this.nova,
    required this.onTap,
  });

  final ChamadoResumo item;
  final bool nova;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final titulo =
        item.protocolo.isNotEmpty ? item.protocolo : item.assunto;
    final subtitulo =
        'Atualizado em ${formatarDataHoraLocal(item.dataHoraUltimaMovimentacao)}';

    return _tileNotificacao(
      context,
      titulo: titulo,
      subtitulo: subtitulo,
      nova: nova,
      onTap: onTap,
    );
  }
}

Widget _tileNotificacao(
  BuildContext context, {
  required String titulo,
  required String subtitulo,
  required bool nova,
  required VoidCallback onTap,
}) {
  final destaque = nova
      ? HomeSurface.iconAccent(context).withValues(alpha: 0.06)
      : Colors.transparent;

  return Material(
    color: destaque,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.sm,
          AppSpacing.sm,
          AppSpacing.xs,
          AppSpacing.sm,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (nova)
              Padding(
                padding: const EdgeInsets.only(top: 6, right: AppSpacing.xs),
                child: Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    color: HomeSurface.iconAccent(context),
                    shape: BoxShape.circle,
                  ),
                ),
              )
            else
              const SizedBox(width: 7 + AppSpacing.xs),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    titulo,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: HomeSurface.primaryText(context),
                        ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitulo,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: HomeSurface.secondaryText(context),
                          height: 1.25,
                        ),
                  ),
                ],
              ),
            ),
            Icon(
              Icons.chevron_right_rounded,
              color: HomeSurface.secondaryText(context),
            ),
          ],
        ),
      ),
    ),
  );
}