import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../application/chamado_admin_providers.dart';
import '../../data/chamado_codigos.dart';
import '../chamado_ui.dart';

class ChamadosAdminListPage extends ConsumerStatefulWidget {
  const ChamadosAdminListPage({super.key});

  @override
  ConsumerState<ChamadosAdminListPage> createState() =>
      _ChamadosAdminListPageState();
}

class _ChamadosAdminListPageState extends ConsumerState<ChamadosAdminListPage> {
  final _protocoloCtrl = TextEditingController();
  bool _filtrosAbertos = false;
  int? _filtroSituacao;
  bool? _filtroReabertura;

  @override
  void dispose() {
    _protocoloCtrl.dispose();
    super.dispose();
  }

  void _aplicarFiltros() {
    ref.read(chamadoAdminListaProvider.notifier).aplicarFiltros(
          ChamadoAdminListaFiltros(
            situacao: _filtroSituacao,
            protocolo: _protocoloCtrl.text.trim().isEmpty
                ? null
                : _protocoloCtrl.text.trim(),
            reaberturaPendente: _filtroReabertura,
          ),
        );
  }

  void _limparFiltros() {
    setState(() {
      _filtroSituacao = null;
      _filtroReabertura = null;
      _protocoloCtrl.clear();
    });
    ref.read(chamadoAdminListaProvider.notifier).aplicarFiltros(
          const ChamadoAdminListaFiltros(),
        );
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeVerChamado) {
      return EncomendaMoradorPageShell(
        title: 'Chamados',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: Center(
          child: Text(
            'Sem permissão para operar chamados.',
            textAlign: TextAlign.center,
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
      );
    }

    final lista = ref.watch(chamadoAdminListaProvider);

    return EncomendaMoradorPageShell(
      title: 'Operação de chamados',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      actions: auth.podeIncluirChamado
          ? [
              IconButton(
                tooltip: 'Novo chamado',
                onPressed: () => context.push(AppRoute.chamadoAdminNovo.path),
                icon: Icon(Icons.add_rounded, color: HomeSurface.primaryText(context)),
              ),
            ]
          : null,
      body: RefreshIndicator(
        onRefresh: () => ref.read(chamadoAdminListaProvider.notifier).recarregar(),
        child: CustomScrollView(
          slivers: [
            SliverPadding(
              padding: const EdgeInsets.symmetric(
                horizontal: HomeLayout.pageHorizontalPadding,
              ),
              sliver: SliverToBoxAdapter(child: _painelFiltros()),
            ),
            if (lista.carregando && lista.itens.isEmpty)
              const SliverFillRemaining(
                child: Center(child: AppLoadingIndicator()),
              )
            else if (lista.erro != null && lista.itens.isEmpty)
              SliverFillRemaining(
                child: Center(
                  child: Text(
                    lista.erro!,
                    style: TextStyle(color: HomeSurface.secondaryText(context)),
                  ),
                ),
              )
            else if (lista.itens.isEmpty)
              SliverFillRemaining(
                child: Center(
                  child: Text(
                    'Nenhum chamado encontrado.',
                    style: TextStyle(color: HomeSurface.secondaryText(context)),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.xs,
                  HomeLayout.pageHorizontalPadding,
                  AppSpacing.xl,
                ),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, index) {
                      if (index == lista.itens.length) {
                        if (lista.carregandoMais) {
                          return const Padding(
                            padding: EdgeInsets.all(AppSpacing.md),
                            child: Center(child: AppLoadingIndicator()),
                          );
                        }
                        if (lista.temMais) {
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            ref
                                .read(chamadoAdminListaProvider.notifier)
                                .carregarMais();
                          });
                        }
                        return const SizedBox(height: AppSpacing.lg);
                      }
                      final item = lista.itens[index];
                      return ChamadoResumoCard(
                        protocolo: item.protocolo,
                        assunto: item.assunto,
                        categoriaNome: item.categoriaNome,
                        situacao: item.situacao,
                        dataHoraUltimaMovimentacao: item.dataHoraUltimaMovimentacao,
                        reaberturaPendente: item.reaberturaPendente,
                        onTap: () {
                          ref.invalidate(
                            chamadoDetalheAdminProvider(item.idChamado),
                          );
                          context.push(
                            AppRoute.chamadoAdminDetalhe
                                .chamadoAdminFor(item.idChamado),
                          );
                        },
                      );
                    },
                    childCount: lista.itens.length + 1,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _painelFiltros() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ExpansionTile(
          tilePadding: EdgeInsets.zero,
          initiallyExpanded: _filtrosAbertos,
          onExpansionChanged: (v) => setState(() => _filtrosAbertos = v),
          title: Text(
            'Filtros',
            style: TextStyle(
              color: HomeSurface.primaryText(context),
              fontWeight: FontWeight.w700,
            ),
          ),
          children: [
            TextField(
              controller: _protocoloCtrl,
              decoration: const InputDecoration(labelText: 'Protocolo'),
            ),
            const SizedBox(height: AppSpacing.sm),
            DropdownButtonFormField<int?>(
              key: ValueKey('sit-$_filtroSituacao'),
              decoration: const InputDecoration(labelText: 'Situação'),
              initialValue: _filtroSituacao,
              items: [
                const DropdownMenuItem(value: null, child: Text('Todas')),
                for (final entry in [
                  (ChamadoCodigos.situacaoAberto, 'Aberto'),
                  (ChamadoCodigos.situacaoRecebido, 'Recebido'),
                  (ChamadoCodigos.situacaoEmAtendimento, 'Em atendimento'),
                  (ChamadoCodigos.situacaoFinalizado, 'Finalizado'),
                  (ChamadoCodigos.situacaoCancelado, 'Cancelado'),
                ])
                  DropdownMenuItem(
                    value: entry.$1,
                    child: Text(entry.$2),
                  ),
              ],
              onChanged: (v) => setState(() => _filtroSituacao = v),
            ),
            const SizedBox(height: AppSpacing.sm),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Somente reabertura pendente'),
              value: _filtroReabertura ?? false,
              onChanged: (v) => setState(
                () => _filtroReabertura = v ? true : null,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _limparFiltros,
                    child: const Text('Limpar'),
                  ),
                ),
                const SizedBox(width: AppSpacing.sm),
                Expanded(
                  child: FilledButton(
                    onPressed: _aplicarFiltros,
                    child: const Text('Aplicar'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
          ],
        ),
      ],
    );
  }
}