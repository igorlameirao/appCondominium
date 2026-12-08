import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../application/encomenda_portaria_providers.dart';
import '../../data/encomenda_codigos.dart';
import '../../data/encomenda_models.dart';
import '../../data/encomenda_portaria_models.dart';
import '../../data/encomenda_portaria_repository.dart';
import '../../../auth/application/auth_session.dart';
import '../encomenda_autorizacao_ui.dart';
import '../encomenda_morador_page_shell.dart';

class PortariaEncomendaDetalhePage extends ConsumerWidget {
  const PortariaEncomendaDetalhePage({required this.idGuardaEncomenda, super.key});

  final int idGuardaEncomenda;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authSessionProvider);
    final async = ref.watch(portariaEncomendaDetalheProvider(idGuardaEncomenda));
    final eventos = ref.watch(portariaEncomendaEventosProvider(idGuardaEncomenda));
    final unidades = ref.watch(portariaUnidadesLookupProvider);

    return EncomendaMoradorPageShell(
      title: 'Detalhe da encomenda',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: async.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (_, _) => Center(
          child: Text(
            'Não foi possível carregar a encomenda.',
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
        data: (item) {
          final pendente = item.situacao == EncomendaCodigos.situacaoPendente;
          final rotuloUnidade = unidades.maybeWhen(
            data: (lista) {
              final id = item.idUnidade;
              if (id == null) return '—';
              for (final u in lista) {
                if (u.idUnidade == id) return u.rotulo;
              }
              return 'Unidade $id';
            },
            orElse: () => item.idUnidade != null ? 'Unidade ${item.idUnidade}' : '—',
          );

          return ListView(
            padding: const EdgeInsets.fromLTRB(
              HomeLayout.pageHorizontalPadding,
              AppSpacing.xs,
              HomeLayout.pageHorizontalPadding,
              AppSpacing.lg,
            ),
            children: [
              _cardDados(context, item, rotuloUnidade, pendente),
              if (item.temFotografia) ...[
                const SizedBox(height: AppSpacing.md),
                _FotoEncomenda(idGuardaEncomenda: idGuardaEncomenda),
              ],
              if (item.situacao == EncomendaCodigos.situacaoRetirado) ...[
                const SizedBox(height: AppSpacing.md),
                _cardRetirada(context, item, auth),
              ],
              if (item.autorizacoesVigentes.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.md),
                _cardAutorizacoes(context, item),
              ],
              const SizedBox(height: AppSpacing.md),
              eventos.when(
                loading: () => const Center(child: AppLoadingIndicator()),
                error: (_, _) => const SizedBox.shrink(),
                data: (lista) => _historico(context, lista),
              ),
              if (pendente && auth.podeAlterarGuardaEncomenda) ...[
                const SizedBox(height: AppSpacing.lg),
                FilledButton.icon(
                  onPressed: () => context.push(
                    AppRoute.portariaEncomendasRetirar.portariaRetirarFor(idGuardaEncomenda),
                  ),
                  icon: const Icon(Icons.assignment_turned_in_outlined),
                  label: const Text('Registrar retirada'),
                ),
              ],
            ],
          );
        },
      ),
    );
  }

  Widget _cardDados(
    BuildContext context,
    GuardaEncomendaDetalhe item,
    String rotuloUnidade,
    bool pendente,
  ) {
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
                  item.codigoEncomenda ?? '#${item.idGuardaEncomenda}',
                  style: Theme.of(context).textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                ),
              ),
              EncomendaSituacaoChip(pendente: pendente),
            ],
          ),
          const SizedBox(height: AppSpacing.md),
          _linha(context, 'Unidade', rotuloUnidade),
          if (item.rotuloLocalArmazenamento?.isNotEmpty == true)
            _linha(context, 'Local', item.rotuloLocalArmazenamento!),
          if (item.dataHoraEntrada != null)
            _linha(context, 'Recebida em', formatarDataHoraLocal(item.dataHoraEntrada)),
          if (item.dataHoraRetirada != null)
            _linha(context, 'Retirada em', formatarDataHoraLocal(item.dataHoraRetirada)),
          if (item.transportadora?.isNotEmpty == true)
            _linha(context, 'Transportadora', item.transportadora!),
          if (item.codigoRastreio?.isNotEmpty == true)
            _linha(context, 'Rastreio', item.codigoRastreio!),
        ],
      ),
    );
  }

  Widget _cardRetirada(BuildContext context, GuardaEncomendaDetalhe item, AuthSession auth) {
    return Container(
      decoration: HomeSurface.minimalCardDecoration(context),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Retirada',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: AppSpacing.sm),
          _linha(context, 'Retirado por', item.nomeRetirante ?? '—'),
          _linha(context, 'Tipo', rotuloTipoRetirante(item.tipoRetirante)),
          _linha(context, 'Validação', rotuloMetodoValidacao(item.metodoValidacao)),
          if (auth.can('GUARDAENCOMENDA', 'Visualizar') &&
              item.documentoRetirante?.isNotEmpty == true)
            _linha(context, 'Documento', item.documentoRetirante!),
        ],
      ),
    );
  }

  Widget _cardAutorizacoes(BuildContext context, GuardaEncomendaDetalhe item) {
    return Container(
      decoration: HomeSurface.minimalCardDecoration(context),
      padding: const EdgeInsets.all(AppSpacing.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Autorizações vigentes',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          ...item.autorizacoesVigentes.map<Widget>(
            (a) => Padding(
              padding: const EdgeInsets.only(top: AppSpacing.xs),
              child: Text('${rotuloTipoAutorizacaoVigente(a.tipo)} — ${a.nomeAutorizado}'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _historico(BuildContext context, List<EncomendaEvento> lista) {
    return ExpansionTile(
      tilePadding: EdgeInsets.zero,
      title: Text(
        'Histórico',
        style: TextStyle(
          color: HomeSurface.primaryText(context),
          fontWeight: FontWeight.w700,
        ),
      ),
      children: lista.isEmpty
          ? [
              Padding(
                padding: const EdgeInsets.only(bottom: AppSpacing.sm),
                child: Text('Sem eventos registrados.',
                    style: TextStyle(color: HomeSurface.secondaryText(context))),
              ),
            ]
          : lista
              .map(
                (e) => ListTile(
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                  title: Text(rotuloTipoEventoEncomenda(e.tipoEvento)),
                  subtitle: Text(
                    [
                      if (e.dataHoraEvento != null) formatarDataHoraLocal(e.dataHoraEvento),
                      if (e.nomeResponsavel?.isNotEmpty == true) e.nomeResponsavel!,
                      if (e.detalhe?.isNotEmpty == true) e.detalhe!,
                    ].join(' · '),
                  ),
                ),
              )
              .toList(),
    );
  }

  Widget _linha(BuildContext context, String label, String valor) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(label, style: TextStyle(color: HomeSurface.secondaryText(context))),
          ),
          Expanded(child: Text(valor)),
        ],
      ),
    );
  }
}

class _FotoEncomenda extends ConsumerStatefulWidget {
  const _FotoEncomenda({required this.idGuardaEncomenda});

  final int idGuardaEncomenda;

  @override
  ConsumerState<_FotoEncomenda> createState() => _FotoEncomendaState();
}

class _FotoEncomendaState extends ConsumerState<_FotoEncomenda> {
  Uint8List? _bytes;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _carregar();
  }

  Future<void> _carregar() async {
    try {
      final repo = ref.read(encomendaPortariaRepositoryProvider);
      final bytes = await repo.baixarFoto(widget.idGuardaEncomenda);
      if (mounted) {
        setState(() {
        _bytes = bytes;
        _loading = false;
      });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: AppLoadingIndicator());
    if (_bytes == null) return const SizedBox.shrink();
    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: Image.memory(_bytes!, fit: BoxFit.cover),
    );
  }
}