import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../shared/widgets/auth/auth_selectable_tile.dart';
import '../../auth/application/auth_session_notifier.dart';
import '../../auth/data/models/auth_dtos.dart';
import '../../auth/domain/login_destino.dart';
import '../../units/application/selected_unit_notifier.dart';
import '../application/tenant_context_actions.dart';
import 'context_switch_sheet_coordinator.dart';
import 'context_switch_sheet_logic.dart';

final _coordenadorSheets = ContextSwitchSheetCoordinator.instance;

bool _podeIniciarAberturaCardTrocaContexto(WidgetRef ref) {
  return _coordenadorSheets.tryIniciarAbertura();
}

void _encerrarAberturaCardTrocaContexto() {
  _coordenadorSheets.encerrarAbertura();
}

const _kTrocaContextoTimeout = Duration(seconds: 45);

Future<T> _executarTrocaComTimeout<T>(Future<T> Function() acao) {
  return acao().timeout(_kTrocaContextoTimeout);
}

Future<T?> _showContextSwitchSheet<T>({
  required BuildContext context,
  required Widget child,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    isDismissible: true,
    enableDrag: true,
    builder: (ctx) => child,
  );
}

Future<void> showTrocarCondominioSheet(BuildContext context, WidgetRef ref) async {
  if (!_podeIniciarAberturaCardTrocaContexto(ref)) return;
  try {
    late final List<CondominioVinculoDto> vinculos;
    try {
      vinculos = await ref.read(vinculosAtivosProvider.future);
    } catch (_) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Não foi possível carregar seus condomínios. Tente novamente.',
          ),
        ),
      );
      return;
    }
    if (!context.mounted) return;
    if (vinculos.length <= 1) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Você está vinculado apenas a este condomínio.'),
        ),
      );
      return;
    }
    final atual = ref.read(authSessionProvider).idCondominio;

    await _showContextSwitchSheet<void>(
      context: context,
      child: _CondominioSwitchSheet(
        vinculos: vinculos,
        idCondominioAtual: atual,
      ),
    );
  } finally {
    _encerrarAberturaCardTrocaContexto();
  }
}

Future<void> showTrocarPerfilSheet(BuildContext context, WidgetRef ref) async {
  if (!_podeIniciarAberturaCardTrocaContexto(ref)) return;
  try {
    final vinculos = await ref.read(vinculosAtivosProvider.future);
    final idCondominio = ref.read(authSessionProvider).idCondominio;
    if (idCondominio == null || !context.mounted) return;

    final condo = vinculos
        .map((e) => e.toDomain())
        .where((v) => v.idCondominio == idCondominio)
        .toList();
    if (condo.isEmpty) return;
    final perfis = condo.first.perfis;
    if (perfis.length <= 1) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Há apenas um perfil neste condomínio.')),
      );
      return;
    }

    await _showContextSwitchSheet<void>(
      context: context,
      child: _PerfilSwitchSheet(perfis: perfis),
    );
  } finally {
    _encerrarAberturaCardTrocaContexto();
  }
}

Future<void> showTrocarUnidadeSheet(BuildContext context, WidgetRef ref) async {
  if (!_podeIniciarAberturaCardTrocaContexto(ref)) return;
  try {
    final unidades = await ref.read(minhasUnidadesProvider.future);
    if (!context.mounted) return;
    if (unidades.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Nenhuma unidade vinculada neste condomínio.'),
        ),
      );
      return;
    }
    if (unidades.length == 1) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Unidade atual: ${unidades.first.descricao}')),
      );
      return;
    }

    await _showContextSwitchSheet<void>(
      context: context,
      child: _UnidadeSwitchSheet(unidades: unidades),
    );
  } finally {
    _encerrarAberturaCardTrocaContexto();
  }
}

class _CondominioSwitchSheet extends ConsumerStatefulWidget {
  const _CondominioSwitchSheet({
    required this.vinculos,
    required this.idCondominioAtual,
  });

  final List<CondominioVinculoDto> vinculos;
  final int? idCondominioAtual;

  @override
  ConsumerState<_CondominioSwitchSheet> createState() =>
      _CondominioSwitchSheetState();
}

class _CondominioSwitchSheetState extends ConsumerState<_CondominioSwitchSheet> {
  var _loading = false;
  String? _error;
  int? _idCondominioProcessando;

  static const _mensagemProcessando = 'Trocando condomínio…';

  Future<void> _onSelect(CondominioVinculo condo) async {
    if (_loading) return;
    if (condominioJaAtivo(condo.idCondominio, widget.idCondominioAtual)) {
      Navigator.of(context).pop();
      return;
    }

    final destino = destinoAposCondominio(condo);

    if (destino is DestinoSelecionarPerfil) {
      Navigator.of(context).pop();
      if (!mounted) return;
      await _openPerfilParaCondominio(condo);
      return;
    }

    if (destino is! DestinoAutenticar) return;

    setState(() {
      _loading = true;
      _error = null;
      _idCondominioProcessando = condo.idCondominio;
    });

    try {
      final err = await _executarTrocaComTimeout<String?>(
        () => ref.read(tenantContextActionsProvider).trocarCondominio(
              idCondominio: destino.idCondominio,
              idPerfil: destino.idPerfil,
              condominioNome: condo.nome,
            ),
      );

      if (!mounted) return;
      if (err != null) {
        setState(() {
          _loading = false;
          _idCondominioProcessando = null;
          _error = err;
        });
        return;
      }
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _idCondominioProcessando = null;
        _error = 'Não foi possível trocar o condomínio. Tente novamente.';
      });
    }
  }

  Future<void> _openPerfilParaCondominio(CondominioVinculo condo) async {
    await _showContextSwitchSheet<void>(
      context: context,
      child: _PerfilSwitchSheet(
        perfis: condo.perfis,
        idCondominio: condo.idCondominio,
        condominioNome: condo.nome,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final vinculos = widget.vinculos.map((e) => e.toDomain()).toList();

    return PopScope(
      canPop: !_loading,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            0,
            AppSpacing.lg,
            AppSpacing.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Trocar condomínio',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: AppSpacing.sm),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(
                    _error!,
                    style: const TextStyle(
                      color: AppColors.statusDanger,
                      fontSize: 12,
                    ),
                  ),
                ),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: vinculos.length,
                  separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.xs),
                  itemBuilder: (context, index) {
                    final v = vinculos[index];
                    final processando =
                        _idCondominioProcessando == v.idCondominio;
                    return AuthSelectableTile(
                      title: v.nome,
                      selected: v.idCondominio == widget.idCondominioAtual,
                      enabled: !_loading,
                      processing: processando,
                      processingMessage:
                          processando ? _mensagemProcessando : null,
                      onTap: () => _onSelect(v),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PerfilSwitchSheet extends ConsumerStatefulWidget {
  const _PerfilSwitchSheet({
    required this.perfis,
    this.idCondominio,
    this.condominioNome,
  });

  final List<PerfilVinculo> perfis;
  final int? idCondominio;
  final String? condominioNome;

  @override
  ConsumerState<_PerfilSwitchSheet> createState() => _PerfilSwitchSheetState();
}

class _PerfilSwitchSheetState extends ConsumerState<_PerfilSwitchSheet> {
  var _loading = false;
  String? _error;
  int? _idPerfilProcessando;

  static const _mensagemProcessando = 'Trocando perfil…';

  Future<void> _onPerfil(PerfilVinculo perfil) async {
    if (_loading) return;
    final sessao = ref.read(authSessionProvider);
    if (perfilContextoJaAtivo(
      perfil: perfil,
      sessao: sessao,
      idCondominioDestino: widget.idCondominio,
    )) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _idPerfilProcessando = perfil.idPerfil;
    });

    try {
      final err = await _executarTrocaComTimeout<String?>(
        () {
          if (widget.idCondominio != null) {
            return ref.read(tenantContextActionsProvider).trocarCondominio(
                  idCondominio: widget.idCondominio!,
                  idPerfil: perfil.idPerfil,
                  condominioNome: widget.condominioNome,
                );
          }
          return ref.read(tenantContextActionsProvider).trocarPerfil(
                idPerfil: perfil.idPerfil,
              );
        },
      );

      if (!mounted) return;
      if (err != null) {
        setState(() {
          _loading = false;
          _idPerfilProcessando = null;
          _error = err;
        });
        return;
      }
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _idPerfilProcessando = null;
        _error = 'Não foi possível trocar o perfil. Tente novamente.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final atual = ref.watch(authSessionProvider).perfil;

    return PopScope(
      canPop: !_loading,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            0,
            AppSpacing.lg,
            AppSpacing.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                widget.idCondominio != null
                    ? 'Perfil no condomínio'
                    : 'Trocar perfil',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              if (widget.condominioNome != null) ...[
                const SizedBox(height: 4),
                Text(
                  widget.condominioNome!,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
              const SizedBox(height: AppSpacing.sm),
              if (_error != null)
                Text(
                  _error!,
                  style: const TextStyle(
                    color: AppColors.statusDanger,
                    fontSize: 12,
                  ),
                ),
              ...widget.perfis.map(
                (p) {
                  final processando = _idPerfilProcessando == p.idPerfil;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                    child: AuthSelectableTile(
                      title: p.nome,
                      selected: p.nome == atual,
                      enabled: !_loading,
                      processing: processando,
                      processingMessage:
                          processando ? _mensagemProcessando : null,
                      onTap: () => _onPerfil(p),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _UnidadeSwitchSheet extends ConsumerStatefulWidget {
  const _UnidadeSwitchSheet({required this.unidades});

  final List<MinhaUnidadeDto> unidades;

  @override
  ConsumerState<_UnidadeSwitchSheet> createState() =>
      _UnidadeSwitchSheetState();
}

class _UnidadeSwitchSheetState extends ConsumerState<_UnidadeSwitchSheet> {
  var _loading = false;
  String? _error;
  int? _idUnidadeProcessando;

  static const _mensagemProcessando = 'Atualizando unidade…';

  Future<void> _select(MinhaUnidadeDto u) async {
    if (_loading) return;
    final idAtual = ref.read(selectedUnitProvider).selected?.idUnidade;
    if (unidadeJaAtiva(u, idAtual)) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
      _idUnidadeProcessando = u.idUnidade;
    });
    try {
      await _executarTrocaComTimeout<void>(
        () => ref.read(selectedUnitProvider.notifier).selectUnit(u),
      );
      if (mounted) Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _idUnidadeProcessando = null;
        _error = 'Não foi possível trocar a unidade. Tente novamente.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final selected = ref.watch(selectedUnitProvider).selected;

    return PopScope(
      canPop: !_loading,
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            AppSpacing.lg,
            0,
            AppSpacing.lg,
            AppSpacing.lg,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Trocar unidade',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: AppSpacing.sm),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(
                    _error!,
                    style: const TextStyle(
                      color: AppColors.statusDanger,
                      fontSize: 12,
                    ),
                  ),
                ),
              ...widget.unidades.map(
                (u) {
                  final processando = _idUnidadeProcessando == u.idUnidade;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                    child: AuthSelectableTile(
                      title: u.descricao,
                      selected: selected?.idUnidade == u.idUnidade,
                      enabled: !_loading,
                      processing: processando,
                      processingMessage:
                          processando ? _mensagemProcessando : null,
                      onTap: () => _select(u),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}