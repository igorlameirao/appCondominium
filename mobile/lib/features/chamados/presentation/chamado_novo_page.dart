import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../app/router.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/errors/app_failure.dart';
import '../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../application/chamado_morador_providers.dart';
import '../data/chamado_codigos.dart';
import '../data/chamado_models.dart';
import '../data/chamado_abertura_idempotency.dart';
import '../data/chamado_abertura_recuperacao.dart';
import '../data/chamado_repository.dart';
import 'chamado_imagens.dart';

class ChamadoNovoPage extends ConsumerStatefulWidget {
  const ChamadoNovoPage({super.key});

  @override
  ConsumerState<ChamadoNovoPage> createState() => _ChamadoNovoPageState();
}

class _ChamadoNovoPageState extends ConsumerState<ChamadoNovoPage> {
  final _assuntoCtrl = TextEditingController();
  final _descricaoCtrl = TextEditingController();
  final _localCtrl = TextEditingController();
  int? _categoriaId;
  int _visibilidade = ChamadoCodigos.visibilidadePrivado;
  bool _enviando = false;
  final List<ChamadoImagemArquivo> _imagens = [];
  final _idempotenciaAbertura = ChamadoAberturaIdempotency();

  @override
  void dispose() {
    _assuntoCtrl.dispose();
    _descricaoCtrl.dispose();
    _localCtrl.dispose();
    super.dispose();
  }

  Future<void> _enviar() async {
    final idVinculo = ref.read(chamadoIdVinculoAutorProvider);
    if (idVinculo == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selecione uma unidade antes de abrir um chamado.')),
      );
      return;
    }
    final categoria = _categoriaId;
    if (categoria == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selecione a categoria.')),
      );
      return;
    }
    final assunto = _assuntoCtrl.text.trim();
    final descricao = _descricaoCtrl.text.trim();
    final local = _localCtrl.text.trim();
    if (assunto.isEmpty || descricao.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Preencha assunto e descrição.')),
      );
      return;
    }

    setState(() => _enviando = true);
    try {
      final repo = ref.read(chamadoRepositoryProvider);
      final request = AbrirChamadoMoradorRequest(
        idCategoriaChamado: categoria,
        assunto: assunto,
        descricao: descricao,
        localProblema: local,
        visibilidade: _visibilidade,
        idVinculoAutor: idVinculo,
      );
      final imagens = _imagens.isEmpty ? null : List.of(_imagens);
      final resultado = await abrirChamadoComRecuperacaoIdempotente(
        idempotencia: _idempotenciaAbertura,
        abrir: (chave) => repo.abrirMorador(
          request,
          imagens: imagens,
          idempotencyKey: chave,
        ),
      );
      if (!mounted) return;
      ref.invalidate(chamadoListaMeusProvider);
      context.go(AppRoute.chamadoDetalhe.chamadoMoradorFor(resultado.idChamado));
    } catch (e) {
      if (!mounted) return;
      final msg = e is AppFailure
          ? e.message
          : 'Não foi possível abrir o chamado. Tente novamente com o mesmo preenchimento.';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final categorias = ref.watch(chamadoCategoriasMoradorProvider);
    final idVinculo = ref.watch(chamadoIdVinculoAutorProvider);
    final opcoesVis = idVinculo != null
        ? ref.watch(chamadoOpcoesVisibilidadeMoradorProvider(idVinculo))
        : const AsyncValue<ChamadoOpcoesVisibilidade>.loading();

    return EncomendaMoradorPageShell(
      title: 'Novo chamado',
      resizeToAvoidBottomInset: true,
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: _enviando ? null : () => context.pop(),
      ),
      body: categorias.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (_, __) => Center(
          child: Text(
            'Não foi possível carregar as categorias.',
            style: TextStyle(color: HomeSurface.secondaryText(context)),
          ),
        ),
        data: (lista) {
          if (lista.isEmpty) {
            return const Center(child: Text('Nenhuma categoria disponível.'));
          }
          _categoriaId ??= lista.first.idCategoriaChamado;

          return ListView(
            padding: const EdgeInsets.fromLTRB(
              HomeLayout.pageHorizontalPadding,
              AppSpacing.sm,
              HomeLayout.pageHorizontalPadding,
              AppSpacing.lg,
            ),
            children: [
              DropdownButtonFormField<int>(
                key: ValueKey('cat-$_categoriaId'),
                decoration: const InputDecoration(labelText: 'Categoria'),
                initialValue: _categoriaId,
                items: [
                  for (final c in lista)
                    DropdownMenuItem(
                      value: c.idCategoriaChamado,
                      child: Text(c.nome),
                    ),
                ],
                onChanged: _enviando
                    ? null
                    : (v) => setState(() => _categoriaId = v),
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: _assuntoCtrl,
                enabled: !_enviando,
                decoration: const InputDecoration(labelText: 'Assunto'),
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: _localCtrl,
                enabled: !_enviando,
                decoration: const InputDecoration(labelText: 'Local do problema (opcional)'),
              ),
              const SizedBox(height: AppSpacing.md),
              TextField(
                controller: _descricaoCtrl,
                enabled: !_enviando,
                maxLines: 5,
                decoration: const InputDecoration(labelText: 'Descrição'),
              ),
              const SizedBox(height: AppSpacing.md),
              opcoesVis.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (op) => _visibilidadeCampo(op),
              ),
              const SizedBox(height: AppSpacing.md),
              Text(
                'Fotos (${_imagens.length}/$chamadoMaxImagensPorEnvio)',
                style: TextStyle(color: HomeSurface.secondaryText(context)),
              ),
              const SizedBox(height: AppSpacing.xs),
              chamadoBotoesCameraGaleria(
                enabled: !_enviando && _imagens.length < chamadoMaxImagensPorEnvio,
                onCamera: () => _adicionarFoto(ImageSource.camera),
                onGaleria: () => _adicionarFoto(ImageSource.gallery),
              ),
              chamadoMiniaturasPendentes(
                imagens: _imagens,
                onRemover: (i) => setState(() => _imagens.removeAt(i)),
              ),
              const SizedBox(height: AppSpacing.lg),
              FilledButton(
                onPressed: _enviando ? null : _enviar,
                child: _enviando
                    ? const SizedBox(
                        height: 22,
                        width: 22,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Abrir chamado'),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _adicionarFoto(ImageSource source) async {
    final antes = _imagens.length;
    await adicionarImagemChamado(context, source, _imagens);
    if (_imagens.length > antes && mounted) setState(() {});
  }

  Widget _visibilidadeCampo(ChamadoOpcoesVisibilidade op) {
    final items = <DropdownMenuItem<int>>[];
    if (op.podePrivado) {
      items.add(const DropdownMenuItem(
        value: ChamadoCodigos.visibilidadePrivado,
        child: Text('Privado'),
      ));
    }
    if (op.podePublicoBloco) {
      items.add(const DropdownMenuItem(
        value: ChamadoCodigos.visibilidadePublicoBloco,
        child: Text('Público no bloco'),
      ));
    }
    if (op.podePublicoCondominio) {
      items.add(const DropdownMenuItem(
        value: ChamadoCodigos.visibilidadePublicoCondominio,
        child: Text('Público no condomínio'),
      ));
    }
    if (items.isEmpty) return const SizedBox.shrink();
    if (!items.any((i) => i.value == _visibilidade)) {
      _visibilidade = items.first.value!;
    }
    return DropdownButtonFormField<int>(
      key: ValueKey('vis-$_visibilidade'),
      decoration: const InputDecoration(labelText: 'Visibilidade'),
      initialValue: _visibilidade,
      items: items,
      onChanged: _enviando ? null : (v) => setState(() => _visibilidade = v ?? _visibilidade),
    );
  }
}