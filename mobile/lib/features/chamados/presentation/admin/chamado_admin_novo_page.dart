import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../app/router.dart';
import '../../../../app/theme/app_spacing.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/security/permission_extensions.dart';
import '../../../auth/application/auth_session_notifier.dart';
import '../../../encomendas/presentation/encomenda_morador_page_shell.dart';
import '../../../home/presentation/theme/home_layout.dart';
import '../../../home/presentation/theme/home_surface.dart';
import '../../../../shared/widgets/app_loading_indicator.dart';
import '../../application/chamado_admin_providers.dart';
import '../../data/chamado_codigos.dart';
import '../../data/chamado_models.dart';
import '../../data/chamado_abertura_idempotency.dart';
import '../../data/chamado_abertura_recuperacao.dart';
import '../../data/chamado_repository.dart';
import '../chamado_imagens.dart';
import '../chamado_solicitante_search_field.dart';

class ChamadoAdminNovoPage extends ConsumerStatefulWidget {
  const ChamadoAdminNovoPage({super.key});

  @override
  ConsumerState<ChamadoAdminNovoPage> createState() =>
      _ChamadoAdminNovoPageState();
}

class _ChamadoAdminNovoPageState extends ConsumerState<ChamadoAdminNovoPage> {
  final _assuntoCtrl = TextEditingController();
  final _descricaoCtrl = TextEditingController();
  final _localCtrl = TextEditingController();
  int? _categoriaId;
  int? _idVinculoAutor;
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

  Future<void> _carregarVisibilidade(int idVinculo) async {
    try {
      final op = await ref.read(chamadoRepositoryProvider).opcoesVisibilidadeAdmin(idVinculo);
      if (!mounted) return;
      setState(() {
        if (op.podePrivado) {
          _visibilidade = ChamadoCodigos.visibilidadePrivado;
        } else if (op.podePublicoBloco) {
          _visibilidade = ChamadoCodigos.visibilidadePublicoBloco;
        } else if (op.podePublicoCondominio) {
          _visibilidade = ChamadoCodigos.visibilidadePublicoCondominio;
        }
      });
    } catch (_) {}
  }

  Future<void> _enviar() async {
    final idVinculo = _idVinculoAutor;
    if (idVinculo == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Selecione o vínculo do autor.')),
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
        abrir: (chave) => repo.abrirAdmin(
          request,
          imagens: imagens,
          idempotencyKey: chave,
        ),
      );
      if (!mounted) return;
      ref.invalidate(chamadoAdminListaProvider);
      context.go(AppRoute.chamadoAdminDetalhe.chamadoAdminFor(resultado.idChamado));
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
    final auth = ref.watch(authSessionProvider);
    if (!auth.podeIncluirChamado) {
      return EncomendaMoradorPageShell(
        title: 'Novo chamado',
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
          onPressed: () => context.pop(),
        ),
        body: const Center(child: Text('Sem permissão para abrir chamados.')),
      );
    }

    final categorias = ref.watch(chamadoCategoriasAdminProvider);

    return EncomendaMoradorPageShell(
      title: 'Abrir chamado (admin)',
      resizeToAvoidBottomInset: true,
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: _enviando ? null : () => context.pop(),
      ),
      body: categorias.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (_, __) => const Center(child: Text('Não foi possível carregar categorias.')),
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
              Text('Solicitante', style: Theme.of(context).textTheme.titleSmall),
              const SizedBox(height: AppSpacing.xs),
              ChamadoSolicitanteSearchField(
                enabled: !_enviando,
                repository: ref.read(chamadoRepositoryProvider),
                value: _idVinculoAutor,
                onSelected: (opcao) {
                  setState(() => _idVinculoAutor = opcao?.idVinculo);
                  final id = opcao?.idVinculo;
                  if (id != null) _carregarVisibilidade(id);
                },
              ),
              const SizedBox(height: AppSpacing.md),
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
                onChanged: _enviando ? null : (v) => setState(() => _categoriaId = v),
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
              _visibilidadeCampo(),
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

  Widget _visibilidadeCampo() {
    final opAsync = _idVinculoAutor != null
        ? ref.watch(chamadoOpcoesVisibilidadeAdminProvider(_idVinculoAutor!))
        : null;
    if (opAsync == null) return const SizedBox.shrink();
    return opAsync.when(
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
      data: (op) {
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
          key: ValueKey('vis-adm-$_visibilidade'),
          decoration: const InputDecoration(labelText: 'Visibilidade'),
          initialValue: _visibilidade,
          items: items,
          onChanged: _enviando ? null : (v) => setState(() => _visibilidade = v ?? _visibilidade),
        );
      },
    );
  }
}