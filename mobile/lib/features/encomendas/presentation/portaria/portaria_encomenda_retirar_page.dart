import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../application/encomenda_portaria_providers.dart';
import '../../data/encomenda_autorizacao_models.dart';
import '../../data/encomenda_codigos.dart';
import '../../data/encomenda_models.dart';
import '../../data/encomenda_portaria_models.dart';
import '../../data/encomenda_portaria_repository.dart';
import '../encomenda_autorizacao_ui.dart';
import '../encomenda_morador_page_shell.dart';

enum _ModoRetirada { destinatario, terceiro, passaporte }

class PortariaEncomendaRetirarPage extends ConsumerStatefulWidget {
  const PortariaEncomendaRetirarPage({
    this.idGuardaEncomenda,
    this.modoInicial,
    super.key,
  });

  final int? idGuardaEncomenda;
  final String? modoInicial;

  @override
  ConsumerState<PortariaEncomendaRetirarPage> createState() =>
      _PortariaEncomendaRetirarPageState();
}

class _PortariaEncomendaRetirarPageState
    extends ConsumerState<PortariaEncomendaRetirarPage> {
  _ModoRetirada _modo = _ModoRetirada.destinatario;
  GuardaEncomendaDetalhe? _model;
  List<GuardaEncomendaResumo> _pendentes = [];
  List<EncomendaAutorizacaoRetirada> _autorizacoes = [];
  int? _idAutorizacao;
  String _rotuloDestinatario = '';
  final _nomeCtrl = TextEditingController();
  final _documentoCtrl = TextEditingController();
  final _credencialCtrl = TextEditingController();
  ValidarPassaporteRetiradaResponse? _passaporte;
  final Set<int> _selecionados = {};
  bool _loading = true;
  bool _saving = false;
  bool _validandoPassaporte = false;
  String? _erro;

  bool get _documentoObrigatorio => _modo != _ModoRetirada.passaporte;

  @override
  void initState() {
    super.initState();
    _modo = _parseModo(widget.modoInicial);
    _carregar();
  }

  _ModoRetirada _parseModo(String? raw) {
    switch (raw) {
      case 'terceiro':
        return _ModoRetirada.terceiro;
      case 'passaporte':
        return _ModoRetirada.passaporte;
      default:
        return _ModoRetirada.destinatario;
    }
  }

  @override
  void dispose() {
    _nomeCtrl.dispose();
    _documentoCtrl.dispose();
    _credencialCtrl.dispose();
    super.dispose();
  }

  Future<void> _carregar() async {
    final repo = ref.read(encomendaPortariaRepositoryProvider);
    try {
      final pendentes = await repo.listarPendentes();
      GuardaEncomendaDetalhe? detalhe;
      final id = widget.idGuardaEncomenda;
      if (id != null && id > 0) {
        detalhe = await repo.obterDetalhe(id);
        if (detalhe.situacao != EncomendaCodigos.situacaoPendente) {
          setState(() {
            _erro = 'Esta encomenda não está pendente.';
            _loading = false;
          });
          return;
        }
        if (detalhe.idVinculoDestinatario != null && detalhe.idUnidade != null) {
          final moradores =
              await repo.moradoresPorUnidade(detalhe.idUnidade!);
          MoradorUnidadeLookup? dest;
          for (final m in moradores) {
            if (m.idVinculo == detalhe.idVinculoDestinatario) {
              dest = m;
              break;
            }
          }
          _rotuloDestinatario =
              dest?.nome?.trim() ?? 'Vínculo ${detalhe.idVinculoDestinatario}';
        }
        _autorizacoes = await _carregarAutorizacoes(detalhe);
      } else if (_modo != _ModoRetirada.passaporte) {
        setState(() {
          _erro = 'Selecione uma encomenda pendente para retirada.';
          _loading = false;
        });
        return;
      }
      setState(() {
        _pendentes = pendentes;
        _model = detalhe;
        _loading = false;
        _montarElegiveis();
        if (id != null && id > 0) _selecionados.add(id);
      });
      _aplicarIdentificacaoModo();
    } catch (e) {
      setState(() {
        _loading = false;
        _erro = 'Falha ao carregar dados para retirada.';
      });
    }
  }

  Future<List<EncomendaAutorizacaoRetirada>> _carregarAutorizacoes(
    GuardaEncomendaDetalhe detalhe,
  ) async {
    final vinc = detalhe.idVinculoDestinatario;
    if (vinc == null) return [];
    final repo = ref.read(encomendaPortariaRepositoryProvider);
    final lista = await repo.listarAutorizacoes(
      idVinculoConcedente: vinc,
      situacao: SituacaoAutorizacaoRetiradaCodigos.ativa,
    );
    final agora = DateTime.now().toUtc();
    return lista.where((a) {
      if (!a.permanenteOperacional) return false;
      if (a.estaVigenteAgora(agora) == false) return false;
      if (a.isPontual && detalhe.idGuardaEncomenda != a.idGuardaEncomenda) {
        return false;
      }
      return true;
    }).toList();
  }

  List<GuardaEncomendaResumo> get _elegiveis {
    if (_modo == _ModoRetirada.passaporte && _passaporte != null) {
      final ids = _passaporte!.encomendasElegiveis
          .map((e) => e.idGuardaEncomenda)
          .toSet();
      return _pendentes.where((p) => ids.contains(p.idGuardaEncomenda)).toList();
    }
    final vinc = _model?.idVinculoDestinatario;
    if (vinc == null) return [];
    var lista = _pendentes
        .where((p) =>
            p.situacao == EncomendaCodigos.situacaoPendente &&
            p.idVinculoDestinatario == vinc)
        .toList();
    if (_modo == _ModoRetirada.terceiro && _idAutorizacao != null) {
      final auth = _autorizacoes
          .where((a) => a.idAutorizacaoRetirada == _idAutorizacao)
          .firstOrNull;
      if (auth?.isPontual == true && auth?.idGuardaEncomenda != null) {
        lista = lista
            .where((p) => p.idGuardaEncomenda == auth!.idGuardaEncomenda)
            .toList();
      }
    }
    return lista;
  }

  void _montarElegiveis() {
    final eleg = _elegiveis;
    _selecionados.removeWhere((id) => !eleg.any((e) => e.idGuardaEncomenda == id));
    if (_modo == _ModoRetirada.passaporte &&
        _passaporte != null &&
        _selecionados.isEmpty) {
      _selecionados.addAll(eleg.map((e) => e.idGuardaEncomenda));
    }
  }

  void _aplicarIdentificacaoModo() {
    if (_modo == _ModoRetirada.destinatario) {
      _nomeCtrl.text = _rotuloDestinatario;
    } else if (_modo == _ModoRetirada.passaporte) {
      _nomeCtrl.clear();
      _documentoCtrl.clear();
    }
    setState(_montarElegiveis);
  }

  void _selecionarModo(_ModoRetirada m) {
    setState(() {
      _modo = m;
      _passaporte = null;
      _idAutorizacao = null;
      _credencialCtrl.clear();
      if (m == _ModoRetirada.passaporte) {
        _nomeCtrl.clear();
        _documentoCtrl.clear();
      }
      _montarElegiveis();
    });
    _aplicarIdentificacaoModo();
  }

  bool get _podeConfirmar {
    if (_selecionados.isEmpty) return false;
    if (_nomeCtrl.text.trim().isEmpty) return false;
    if (_documentoObrigatorio && _documentoCtrl.text.trim().isEmpty) return false;
    if (_modo == _ModoRetirada.terceiro && _idAutorizacao == null) return false;
    if (_modo == _ModoRetirada.passaporte && _passaporte == null) return false;
  if (_modo == _ModoRetirada.destinatario && _model?.idVinculoDestinatario == null) {
      return false;
    }
    return true;
  }

  Future<void> _validarPassaporte([String? credencial]) async {
    final c = (credencial ?? _credencialCtrl.text).trim().toUpperCase();
    if (c.isEmpty) return;
    setState(() => _validandoPassaporte = true);
    try {
      final resp =
          await ref.read(encomendaPortariaRepositoryProvider).validarPassaporte(c);
      setState(() {
        _passaporte = resp;
        _validandoPassaporte = false;
        _montarElegiveis();
        _selecionados
          ..clear()
          ..addAll(_elegiveis.map((e) => e.idGuardaEncomenda));
        final nomeAuth = resp.nomeTerceiroExibicao?.trim() ?? '';
        if (nomeAuth.isNotEmpty) _nomeCtrl.text = nomeAuth;
      });
    } catch (e) {
      setState(() => _validandoPassaporte = false);
      _snack(
        e is AppFailure
            ? e.message
            : 'Credencial inválida ou expirada.',
      );
    }
  }

  Future<void> _abrirScanner() async {
    if (!mounted) return;
    final cred = await Navigator.of(context).push<String>(
      MaterialPageRoute(builder: (_) => const _QrScannerPage()),
    );
    if (cred != null && cred.isNotEmpty) {
      _credencialCtrl.text = cred;
      await _validarPassaporte(cred);
    }
  }

  Future<void> _confirmar() async {
    if (!_podeConfirmar || _saving) return;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Confirmar retirada'),
        content: Text(
          'Registrar retirada de ${_selecionados.length} encomenda(s)?',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Confirmar')),
        ],
      ),
    );
    if (ok != true) return;

    setState(() => _saving = true);
    final repo = ref.read(encomendaPortariaRepositoryProvider);
    final ids = _selecionados.toList();
    final nome = _nomeCtrl.text.trim();
    final doc = _documentoCtrl.text.trim();

    try {
      if (_modo == _ModoRetirada.passaporte && _passaporte != null) {
        final tipo = (_passaporte!.nomeTerceiroExibicao?.isNotEmpty == true)
            ? EncomendaCodigos.tipoRetiranteTerceiro
            : EncomendaCodigos.tipoRetiranteDestinatario;
        await repo.confirmarRetiradaPassaporte(
          ConfirmarRetiradaPassaporteRequest(
            sessaoValidacao: _passaporte!.sessaoValidacao,
            idsGuardaEncomenda: ids,
            tipoRetirante: tipo,
            nomeRetirante: nome,
            documentoRetirante: doc.isEmpty ? null : doc,
          ),
        );
      } else {
        final tipo = _modo == _ModoRetirada.destinatario
            ? EncomendaCodigos.tipoRetiranteDestinatario
            : EncomendaCodigos.tipoRetiranteTerceiro;
        final auth = _autorizacoes
            .where((a) => a.idAutorizacaoRetirada == _idAutorizacao)
            .firstOrNull;
        final nomeAuth = auth?.nomeTerceiro?.trim();
        await repo.retirarManualLote(
          RetirarEncomendaManualLoteRequest(
            idsGuardaEncomenda: ids,
            tipoRetirante: tipo,
            nomeRetirante: nome,
            documentoRetirante: doc,
            nomeAutorizadoReferencia:
                (nomeAuth != null && nomeAuth != nome) ? nomeAuth : null,
            idAutorizacaoRetirada: _modo == _ModoRetirada.terceiro ? _idAutorizacao : null,
          ),
        );
      }
      ref.invalidate(portariaEncomendaContagensProvider);
      ref.read(portariaListaNotifierProvider.notifier).recarregar();
      if (mounted) {
        _snack('${ids.length} encomenda(s) retirada(s).');
        context.go(AppRoute.portariaEncomendasLista.path);
      }
    } catch (e) {
      setState(() => _saving = false);
      _snack(e is AppFailure ? e.message : 'Não foi possível confirmar a retirada.');
    }
  }

  void _snack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeAlterarGuardaEncomenda) {
      return EncomendaMoradorPageShell(
        title: 'Retirada',
        body: const Center(child: Text('Sem permissão para registrar retiradas.')),
      );
    }

    if (_loading) {
      return const EncomendaMoradorPageShell(
        title: 'Retirada de encomenda',
        body: Center(child: AppLoadingIndicator()),
      );
    }

    if (_erro != null) {
      return EncomendaMoradorPageShell(
        title: 'Retirada',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: Center(child: Text(_erro!)),
      );
    }

    final elegiveis = _elegiveis;

    return EncomendaMoradorPageShell(
      title: 'Retirada de encomenda',
      resizeToAvoidBottomInset: true,
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(
          HomeLayout.pageHorizontalPadding,
          AppSpacing.sm,
          HomeLayout.pageHorizontalPadding,
          AppSpacing.xl,
        ),
        children: [
          if (_model != null)
            Text(
              _model!.codigoEncomenda ?? '',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
          const SizedBox(height: AppSpacing.md),
          _modoSelector(),
          const SizedBox(height: AppSpacing.md),
          if (_modo == _ModoRetirada.terceiro) _comboAutorizacao(),
          if (_modo == _ModoRetirada.passaporte) _blocoPassaporte(),
          const SizedBox(height: AppSpacing.md),
          TextField(
            controller: _nomeCtrl,
            decoration: const InputDecoration(
              labelText: 'Quem efetivamente retirou *',
            ),
            enabled: true,
          ),
          const SizedBox(height: AppSpacing.sm),
          TextField(
            controller: _documentoCtrl,
            decoration: InputDecoration(
              labelText: _documentoObrigatorio
                  ? 'Documento conferido *'
                  : 'Documento conferido (opcional)',
            ),
          ),
          const SizedBox(height: AppSpacing.lg),
          Text(
            'Encomendas elegíveis',
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
          ),
          if (elegiveis.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
              child: Text(
                'Nenhuma encomenda elegível.',
                style: TextStyle(color: HomeSurface.secondaryText(context)),
              ),
            )
          else
            ...elegiveis.map((e) {
              final sel = _selecionados.contains(e.idGuardaEncomenda);
              return CheckboxListTile(
                value: sel,
                onChanged: (v) {
                  setState(() {
                    if (v == true) {
                      _selecionados.add(e.idGuardaEncomenda);
                    } else {
                      _selecionados.remove(e.idGuardaEncomenda);
                    }
                  });
                },
                title: Text(e.codigoEncomenda ?? '#${e.idGuardaEncomenda}'),
                subtitle: Text(
                  [
                    if (e.transportadora?.isNotEmpty == true) e.transportadora!,
                    if (e.rotuloLocalArmazenamento?.isNotEmpty == true)
                      e.rotuloLocalArmazenamento!,
                  ].join(' · '),
                ),
                controlAffinity: ListTileControlAffinity.leading,
              );
            }),
          if (elegiveis.length > 1)
            TextButton(
              onPressed: () {
                setState(() {
                  if (_selecionados.length == elegiveis.length) {
                    _selecionados.clear();
                  } else {
                    _selecionados
                      ..clear()
                      ..addAll(elegiveis.map((x) => x.idGuardaEncomenda));
                  }
                });
              },
              child: Text(
                _selecionados.length == elegiveis.length
                    ? 'Desmarcar todas'
                    : 'Selecionar todas',
              ),
            ),
          const SizedBox(height: AppSpacing.lg),
          FilledButton(
            onPressed: (_podeConfirmar && !_saving) ? _confirmar : null,
            child: _saving
                ? const SizedBox(
                    height: 22,
                    width: 22,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Confirmar retirada'),
          ),
        ],
      ),
    );
  }

  Widget _modoSelector() {
    return Row(
      children: [
        Expanded(
          child: _OpcaoModoRetirada(
            rotulo: 'Destinatário',
            icone: Icons.person_outline,
            selecionado: _modo == _ModoRetirada.destinatario,
            onTap: () => _selecionarModo(_ModoRetirada.destinatario),
          ),
        ),
        const SizedBox(width: AppSpacing.xs),
        Expanded(
          child: _OpcaoModoRetirada(
            rotulo: 'Terceiro',
            icone: Icons.person_add_alt_1_outlined,
            selecionado: _modo == _ModoRetirada.terceiro,
            onTap: () => _selecionarModo(_ModoRetirada.terceiro),
          ),
        ),
        const SizedBox(width: AppSpacing.xs),
        Expanded(
          child: _OpcaoModoRetirada(
            rotulo: 'Passaporte',
            icone: Icons.qr_code,
            selecionado: _modo == _ModoRetirada.passaporte,
            onTap: () => _selecionarModo(_ModoRetirada.passaporte),
          ),
        ),
      ],
    );
  }

  Widget _comboAutorizacao() {
    if (_autorizacoes.isEmpty) {
      return Text(
        'Nenhuma autorização vigente para este destinatário.',
        style: TextStyle(color: HomeSurface.secondaryText(context)),
      );
    }
    return DropdownButtonFormField<int>(
      decoration: const InputDecoration(labelText: 'Autorização *'),
      initialValue: _idAutorizacao,
      isExpanded: true,
      items: _autorizacoes
          .map(
            (a) => DropdownMenuItem(
              value: a.idAutorizacaoRetirada,
              child: Text(
                '${a.nomeTerceiro ?? '—'} — ${a.isPontual ? 'Pontual' : 'Permanente'}',
                overflow: TextOverflow.ellipsis,
              ),
            ),
          )
          .toList(),
      onChanged: (v) {
        setState(() {
          _idAutorizacao = v;
          final auth =
              _autorizacoes.where((a) => a.idAutorizacaoRetirada == v).firstOrNull;
          _nomeCtrl.text = auth?.nomeTerceiro?.trim() ?? '';
          _montarElegiveis();
        });
      },
    );
  }

  Widget _blocoPassaporte() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _credencialCtrl,
          decoration: const InputDecoration(
            labelText: 'Credencial AC-...',
          ),
          textCapitalization: TextCapitalization.characters,
          onSubmitted: (_) => _validarPassaporte(),
        ),
        const SizedBox(height: AppSpacing.sm),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _validandoPassaporte ? null : () => _validarPassaporte(),
                icon: const Icon(Icons.verified_outlined),
                label: _validandoPassaporte
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Validar'),
              ),
            ),
            const SizedBox(width: AppSpacing.sm),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _abrirScanner,
                icon: const Icon(Icons.qr_code_scanner),
                label: const Text('Ler QR'),
              ),
            ),
          ],
        ),
        if (_passaporte != null) ...[
          const SizedBox(height: AppSpacing.sm),
          Text(
            'Sessão válida até ${formatarDataHoraLocal(_passaporte!.dataExpiracaoSessao)}',
            style: TextStyle(color: HomeSurface.secondaryText(context), fontSize: 13),
          ),
        ],
      ],
    );
  }
}

class _OpcaoModoRetirada extends StatelessWidget {
  const _OpcaoModoRetirada({
    required this.rotulo,
    required this.icone,
    required this.selecionado,
    required this.onTap,
  });

  final String rotulo;
  final IconData icone;
  final bool selecionado;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    final corTexto = selecionado
        ? Colors.white
        : HomeSurface.primaryText(context);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Ink(
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.xxs,
            vertical: AppSpacing.sm,
          ),
          decoration: BoxDecoration(
            color: selecionado
                ? accent
                : HomeSurface.cardBackground(context),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: selecionado
                  ? accent
                  : accent.withValues(alpha: 0.28),
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icone, size: 20, color: corTexto),
              const SizedBox(height: 4),
              Text(
                rotulo,
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.visible,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: corTexto,
                      fontWeight: FontWeight.w700,
                      fontSize: 12.5,
                      height: 1.05,
                    ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _QrScannerPage extends StatefulWidget {
  const _QrScannerPage();

  @override
  State<_QrScannerPage> createState() => _QrScannerPageState();
}

class _QrScannerPageState extends State<_QrScannerPage> {
  final _controller = MobileScannerController();
  bool _got = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Ler passaporte')),
      body: MobileScanner(
        controller: _controller,
        onDetect: (capture) {
          if (_got) return;
          final raw = capture.barcodes.firstOrNull?.rawValue?.trim();
          if (raw == null || raw.isEmpty) return;
          _got = true;
          Navigator.pop(context, raw);
        },
      ),
    );
  }
}