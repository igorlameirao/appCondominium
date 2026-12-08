import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../lookup/data/cadastro_lookup_models.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../../../shared/widgets/codigo_leitura_scanner_page.dart';
import '../../application/encomenda_portaria_providers.dart';
import '../../data/encomenda_portaria_models.dart';
import '../../data/encomenda_portaria_repository.dart';
import '../encomenda_morador_page_shell.dart';

class PortariaEncomendaReceberPage extends ConsumerStatefulWidget {
  const PortariaEncomendaReceberPage({super.key});

  @override
  ConsumerState<PortariaEncomendaReceberPage> createState() =>
      _PortariaEncomendaReceberPageState();
}

class _PortariaEncomendaReceberPageState
    extends ConsumerState<PortariaEncomendaReceberPage> {
  int? _idUnidade;
  int? _idVinculoDestinatario;
  int? _idLocal;
  final _transportadoraCtrl = TextEditingController();
  final _rastreioCtrl = TextEditingController();
  Uint8List? _fotoBytes;
  String? _fotoNome;
  bool _salvando = false;
  bool _sucesso = false;
  int _sequencia = 0;
  int? _ultimaId;
  String _ultimaCodigo = '';

  int? _ctxUnidade;
  int? _ctxVinculo;
  int? _ctxLocal;

  @override
  void dispose() {
    _transportadoraCtrl.dispose();
    _rastreioCtrl.dispose();
    super.dispose();
  }

  Future<void> _escolherFoto(ImageSource source) async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: source, maxWidth: 1920, imageQuality: 85);
    if (file == null) return;
    final bytes = await file.readAsBytes();
    setState(() {
      _fotoBytes = bytes;
      _fotoNome = file.name;
    });
  }

  Future<void> _enviar() async {
    if (_idUnidade == null || _idVinculoDestinatario == null || _idLocal == null) {
      _snack('Informe unidade, destinatário e local de armazenamento.');
      return;
    }
    setState(() => _salvando = true);
    try {
      final repo = ref.read(encomendaPortariaRepositoryProvider);
      final resp = await repo.receber(
        ReceberEncomendaRequest(
          idUnidade: _idUnidade!,
          idVinculoDestinatario: _idVinculoDestinatario!,
          idLocal: _idLocal!,
          transportadora: _transportadoraCtrl.text.trim(),
          codigoRastreio: _rastreioCtrl.text.trim(),
        ),
      );
      if (_fotoBytes != null) {
        try {
          await repo.enviarFoto(
            resp.idGuardaEncomenda,
            _fotoBytes!,
            _fotoNome ?? 'foto.jpg',
          );
        } catch (_) {
          if (mounted) {
            _snack('Encomenda registrada, mas a foto não foi enviada.');
          }
        }
      }
      ref.invalidate(portariaEncomendaContagensProvider);
      ref.read(portariaListaNotifierProvider.notifier).recarregar();
      setState(() {
        _salvando = false;
        _sucesso = true;
        _sequencia++;
        _ultimaId = resp.idGuardaEncomenda;
        _ultimaCodigo = resp.codigoEncomenda ?? '';
        _ctxUnidade = _idUnidade;
        _ctxVinculo = _idVinculoDestinatario;
        _ctxLocal = _idLocal;
      });
    } catch (e) {
      setState(() => _salvando = false);
      final msg = e is AppFailure ? e.message : 'Não foi possível registrar a encomenda.';
      _snack(msg);
    }
  }

  void _snack(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
  }

  Future<void> _lerCodigoRastreio() async {
    if (!mounted) return;
    final codigo = await Navigator.of(context).push<String>(
      MaterialPageRoute(
        builder: (_) => const CodigoLeituraScannerPage(
          titulo: 'Código de rastreio',
        ),
      ),
    );
    if (codigo == null || codigo.isEmpty || !mounted) return;
    setState(() => _rastreioCtrl.text = codigo);
  }

  void _continuarMesmaUnidade() {
    setState(() {
      _sucesso = false;
      _idUnidade = _ctxUnidade;
      _idVinculoDestinatario = _ctxVinculo;
      _idLocal = _ctxLocal;
      _transportadoraCtrl.clear();
      _rastreioCtrl.clear();
      _fotoBytes = null;
      _fotoNome = null;
    });
  }

  void _novaEncomenda() {
    setState(() {
      _sucesso = false;
      _idUnidade = null;
      _idVinculoDestinatario = null;
      _idLocal = null;
      _transportadoraCtrl.clear();
      _rastreioCtrl.clear();
      _fotoBytes = null;
      _fotoNome = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeIncluirGuardaEncomenda) {
      return EncomendaMoradorPageShell(
        title: 'Receber encomenda',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: const Center(child: Text('Sem permissão para receber encomendas.')),
      );
    }

    if (_sucesso) {
      return EncomendaMoradorPageShell(
        title: 'Receber encomenda',
        body: Padding(
          padding: const EdgeInsets.all(HomeLayout.pageHorizontalPadding),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Icon(Icons.check_circle_outline, size: 48, color: HomeSurface.iconAccent(context)),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Encomenda recebida',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
              ),
              Text('Código: $_ultimaCodigo'),
              if (_sequencia >= 2) Text('$_sequencia encomendas nesta sequência'),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(
                onPressed: _continuarMesmaUnidade,
                child: const Text('Outra para a mesma unidade'),
              ),
              const SizedBox(height: AppSpacing.sm),
              OutlinedButton(
                onPressed: _novaEncomenda,
                child: const Text('Nova encomenda'),
              ),
              const SizedBox(height: AppSpacing.sm),
              TextButton(
                onPressed: () => context.go(AppRoute.portariaEncomendasLista.path),
                child: const Text('Voltar à listagem'),
              ),
              if (_ultimaId != null)
                TextButton(
                  onPressed: () => context.push(
                    AppRoute.portariaEncomendaDetalhe.portariaDetalheFor(_ultimaId!),
                  ),
                  child: const Text('Ver esta encomenda'),
                ),
            ],
          ),
        ),
      );
    }

    final unidades = ref.watch(portariaUnidadesLookupProvider);
    final locais = ref.watch(portariaLocaisArmazenamentoProvider);

    return EncomendaMoradorPageShell(
      title: 'Receber encomenda',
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
          unidades.when(
            loading: () => const Center(child: AppLoadingIndicator()),
            error: (_, _) => const Text('Não foi possível carregar unidades.'),
            data: (lista) => _dropdownUnidade(lista),
          ),
          const SizedBox(height: AppSpacing.sm),
          if (_idUnidade != null) _dropdownDestinatario(_idUnidade!),
          const SizedBox(height: AppSpacing.sm),
          locais.when(
            loading: () => const LinearProgressIndicator(),
            error: (_, _) => const Text('Não foi possível carregar locais.'),
            data: (lista) => _dropdownLocal(lista),
          ),
          const SizedBox(height: AppSpacing.sm),
          TextField(
            controller: _transportadoraCtrl,
            decoration: const InputDecoration(labelText: 'Transportadora'),
          ),
          const SizedBox(height: AppSpacing.sm),
          TextField(
            controller: _rastreioCtrl,
            decoration: InputDecoration(
              labelText: 'Código de rastreio',
              suffixIcon: IconButton(
                tooltip: 'Ler código',
                onPressed: _salvando ? null : _lerCodigoRastreio,
                icon: const Icon(Icons.photo_camera_outlined),
              ),
            ),
          ),
          const SizedBox(height: AppSpacing.md),
          Text('Fotografia (opcional)', style: TextStyle(color: HomeSurface.secondaryText(context))),
          const SizedBox(height: AppSpacing.xs),
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: () => _escolherFoto(ImageSource.camera),
                icon: const Icon(Icons.photo_camera_outlined),
                label: const Text('Câmera'),
              ),
              const SizedBox(width: AppSpacing.sm),
              OutlinedButton.icon(
                onPressed: () => _escolherFoto(ImageSource.gallery),
                icon: const Icon(Icons.photo_library_outlined),
                label: const Text('Galeria'),
              ),
            ],
          ),
          if (_fotoBytes != null) ...[
            const SizedBox(height: AppSpacing.sm),
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.memory(_fotoBytes!, height: 160, width: double.infinity, fit: BoxFit.cover),
            ),
          ],
          const SizedBox(height: AppSpacing.lg),
          FilledButton(
            onPressed: _salvando ? null : _enviar,
            child: _salvando
                ? const SizedBox(
                    height: 22,
                    width: 22,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Confirmar recebimento'),
          ),
        ],
      ),
    );
  }

  Widget _dropdownUnidade(List<UnidadeLookupItem> lista) {
    return DropdownButtonFormField<int>(
      decoration: const InputDecoration(labelText: 'Unidade *'),
      initialValue: _idUnidade,
      isExpanded: true,
      items: lista
          .map((u) => DropdownMenuItem(value: u.idUnidade, child: Text(u.rotulo)))
          .toList(),
      onChanged: (v) => setState(() {
        _idUnidade = v;
        _idVinculoDestinatario = null;
      }),
    );
  }

  Widget _dropdownLocal(List<LocalArmazenamentoItem> lista) {
    return DropdownButtonFormField<int>(
      decoration: const InputDecoration(labelText: 'Local de armazenamento *'),
      initialValue: _idLocal,
      isExpanded: true,
      items: lista
          .map((l) => DropdownMenuItem(value: l.idLocal, child: Text(l.rotulo)))
          .toList(),
      onChanged: (v) => setState(() => _idLocal = v),
    );
  }

  Widget _dropdownDestinatario(int idUnidade) {
    final moradores = ref.watch(portariaMoradoresUnidadeProvider(idUnidade));
    return moradores.when(
      loading: () => const LinearProgressIndicator(),
      error: (_, _) => const Text('Não foi possível carregar moradores.'),
      data: (lista) => DropdownButtonFormField<int>(
        decoration: const InputDecoration(labelText: 'Destinatário *'),
        initialValue: _idVinculoDestinatario,
        isExpanded: true,
        items: lista
            .map(
              (m) => DropdownMenuItem(
                value: m.idVinculo,
                child: Text(m.nome ?? 'Vínculo ${m.idVinculo}'),
              ),
            )
            .toList(),
        onChanged: (v) => setState(() => _idVinculoDestinatario = v),
      ),
    );
  }
}