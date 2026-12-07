import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_spacing.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../application/chamado_morador_providers.dart';
import 'chamado_ui.dart';

class ChamadosListPage extends ConsumerStatefulWidget {
  const ChamadosListPage({super.key});

  @override
  ConsumerState<ChamadosListPage> createState() => _ChamadosListPageState();
}

class _ChamadosListPageState extends ConsumerState<ChamadosListPage>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 3, vsync: this);
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  void _recarregarAba(int index) {
    switch (index) {
      case 0:
        ref.read(chamadoListaMeusProvider.notifier).recarregar();
      case 1:
        ref.read(chamadoListaPublicosProvider.notifier).recarregar();
      case 2:
        ref.read(chamadoListaAcompanhandoProvider.notifier).recarregar();
    }
  }

  void _abrirDetalheMorador(int idChamado) {
    ref.invalidate(chamadoDetalheMoradorProvider(idChamado));
    context.push(AppRoute.chamadoDetalhe.chamadoMoradorFor(idChamado));
  }

  @override
  Widget build(BuildContext context) {
    return EncomendaMoradorPageShell(
      title: 'Chamados',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      actions: [
        IconButton(
          tooltip: 'Novo chamado',
          onPressed: () => context.push(AppRoute.chamadoNovo.path),
          icon: Icon(Icons.add_circle_outline, color: HomeSurface.primaryText(context)),
        ),
      ],
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TabBar(
            controller: _tabs,
            onTap: (i) => _recarregarAba(i),
            labelColor: HomeSurface.iconAccent(context),
            unselectedLabelColor: HomeSurface.secondaryText(context),
            indicatorColor: HomeSurface.iconAccent(context),
            tabs: const [
              Tab(text: 'Meus'),
              Tab(text: 'Públicos'),
              Tab(text: 'Acompanhando'),
            ],
          ),
          Expanded(
            child: TabBarView(
              controller: _tabs,
              children: [
                _ListaTab(
                  state: ref.watch(chamadoListaMeusProvider),
                  onRefresh: () =>
                      ref.read(chamadoListaMeusProvider.notifier).recarregar(),
                  onLoadMore: () =>
                      ref.read(chamadoListaMeusProvider.notifier).carregarMais(),
                  onItemTap: _abrirDetalheMorador,
                ),
                _ListaTab(
                  state: ref.watch(chamadoListaPublicosProvider),
                  rotuloRelacaoPublicos: true,
                  onRefresh: () => ref
                      .read(chamadoListaPublicosProvider.notifier)
                      .recarregar(),
                  onLoadMore: () => ref
                      .read(chamadoListaPublicosProvider.notifier)
                      .carregarMais(),
                  onItemTap: _abrirDetalheMorador,
                ),
                _ListaTab(
                  state: ref.watch(chamadoListaAcompanhandoProvider),
                  rotuloRelacaoPublicos: true,
                  onRefresh: () => ref
                      .read(chamadoListaAcompanhandoProvider.notifier)
                      .recarregar(),
                  onLoadMore: () => ref
                      .read(chamadoListaAcompanhandoProvider.notifier)
                      .carregarMais(),
                  onItemTap: _abrirDetalheMorador,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ListaTab extends StatelessWidget {
  const _ListaTab({
    required this.state,
    required this.onRefresh,
    required this.onLoadMore,
    required this.onItemTap,
    this.rotuloRelacaoPublicos = false,
  });

  final ChamadoMoradorListaState state;
  final Future<void> Function() onRefresh;
  final VoidCallback onLoadMore;
  final void Function(int idChamado) onItemTap;
  final bool rotuloRelacaoPublicos;

  @override
  Widget build(BuildContext context) {
    if (state.carregando && state.itens.isEmpty) {
      return const Center(child: AppLoadingIndicator());
    }
    if (state.erro != null && state.itens.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Text(
            state.erro!,
            textAlign: TextAlign.center,
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
      );
    }
    if (state.itens.isEmpty) {
      return RefreshIndicator(
        onRefresh: onRefresh,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          children: [
            const SizedBox(height: 80),
            Center(
              child: Text(
                'Nenhum chamado nesta lista.',
                style: TextStyle(color: HomeSurface.secondaryText(context)),
              ),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView.builder(
        padding: const EdgeInsets.fromLTRB(
          HomeLayout.pageHorizontalPadding,
          AppSpacing.sm,
          HomeLayout.pageHorizontalPadding,
          AppSpacing.xl,
        ),
        itemCount: state.itens.length + 1,
        itemBuilder: (context, index) {
          if (index == state.itens.length) {
            if (state.carregandoMais) {
              return const Padding(
                padding: EdgeInsets.all(AppSpacing.md),
                child: Center(child: AppLoadingIndicator()),
              );
            }
            if (state.temMais) {
              WidgetsBinding.instance.addPostFrameCallback((_) => onLoadMore());
            }
            return const SizedBox(height: AppSpacing.lg);
          }
          final item = state.itens[index];
          return ChamadoResumoCard(
            protocolo: item.protocolo,
            assunto: item.assunto,
            categoriaNome: item.categoriaNome,
            situacao: item.situacao,
            dataHoraUltimaMovimentacao: item.dataHoraUltimaMovimentacao,
            subtituloExtra: item.localProblema,
            reaberturaPendente: item.reaberturaPendente,
            rotuloRelacao: rotuloRelacaoPublicos
                ? (item.ehAutor
                    ? 'Meu chamado'
                    : (item.seguindo ? 'Acompanhando' : null))
                : null,
            onTap: () => onItemTap(item.idChamado),
          );
        },
      ),
    );
  }
}