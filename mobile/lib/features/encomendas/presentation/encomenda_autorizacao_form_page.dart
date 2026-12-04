import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/network/api_exception.dart';
import '../../../shared/widgets/app_loading_indicator.dart';
import '../../home/presentation/theme/home_layout.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../application/encomenda_autorizacao_providers.dart';
import '../application/encomenda_morador_providers.dart';
import '../data/data_validade_autorizacao.dart';
import '../data/encomenda_autorizacao_models.dart';
import '../data/encomenda_models.dart';
import '../data/encomenda_passaporte_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_autorizacao_ui.dart';
import 'encomenda_passaporte_page.dart';
import 'encomenda_morador_page_shell.dart';

enum _TipoAutorizacaoForm { pontual, permanente }

enum _ModoValidadePermanente { indefinida, comTermino }

/// Cadastro de autorização pontual ou permanente (mesma tela, tipo escolhível).
class EncomendaAutorizacaoFormPage extends ConsumerStatefulWidget {
  const EncomendaAutorizacaoFormPage({
    this.idGuardaEncomenda,
    this.idVinculoConcedente,
    this.codigoEncomenda,
    super.key,
  });

  final int? idGuardaEncomenda;
  final int? idVinculoConcedente;
  final String? codigoEncomenda;

  @override
  ConsumerState<EncomendaAutorizacaoFormPage> createState() =>
      _EncomendaAutorizacaoFormPageState();
}

class _EncomendaAutorizacaoFormPageState
    extends ConsumerState<EncomendaAutorizacaoFormPage> {
  final _nomeCtrl = TextEditingController();
  final _buscaPessoaCtrl = TextEditingController();
  late _TipoAutorizacaoForm _tipo;
  PessoaAutorizacaoRetiradaLookup? _pessoaSelecionada;
  List<PessoaAutorizacaoRetiradaLookup> _resultadosPessoa = [];
  bool _buscandoPessoas = false;
  int _buscaPessoaGeracao = 0;
  final Set<int> _idsEncomendasSelecionadas = {};
  int? _vinculoSelecionado;
  _ModoValidadePermanente _modoValidade = _ModoValidadePermanente.indefinida;
  DateTime? _validade;
  bool _enviando = false;
  String? _erro;

  bool get _isPontual => _tipo == _TipoAutorizacaoForm.pontual;

  List<GuardaEncomendaResumo> _pendentesElegiveis(
    List<GuardaEncomendaResumo> pendentes,
    int? idVinculo,
  ) {
    if (idVinculo == null) return const [];
    return pendentes
        .where((e) => e.idVinculoDestinatario == idVinculo)
        .toList();
  }

  void _aoTrocarVinculoPontual(
    int? vinculo,
    List<GuardaEncomendaResumo> pendentes,
  ) {
    setState(() {
      _vinculoSelecionado = vinculo;
      final elegiveis = _pendentesElegiveis(pendentes, vinculo)
          .map((e) => e.idGuardaEncomenda)
          .toSet();
      _idsEncomendasSelecionadas.removeWhere((id) => !elegiveis.contains(id));
    });
  }

  String _contadorEncomendasSelecionadas(int total) {
    if (total == 1) return '1 encomenda selecionada';
    return '$total encomendas selecionadas';
  }

  @override
  void initState() {
    super.initState();
    _tipo = widget.idGuardaEncomenda != null
        ? _TipoAutorizacaoForm.pontual
        : _TipoAutorizacaoForm.permanente;
    if (widget.idGuardaEncomenda != null) {
      _idsEncomendasSelecionadas.add(widget.idGuardaEncomenda!);
    }
    _vinculoSelecionado = widget.idVinculoConcedente;
  }

  @override
  void dispose() {
    _nomeCtrl.dispose();
    _buscaPessoaCtrl.dispose();
    super.dispose();
  }

  void _limparSelecaoPessoa() {
    _pessoaSelecionada = null;
    _buscaPessoaCtrl.clear();
    _resultadosPessoa = [];
  }

  void _limparCampoPessoaAutorizada() {
    setState(() {
      _buscaPessoaGeracao++;
      _buscandoPessoas = false;
      _limparSelecaoPessoa();
      _erro = null;
    });
  }

  void _aoTrocarParaPontual() {
    setState(() {
      _tipo = _TipoAutorizacaoForm.pontual;
      _modoValidade = _ModoValidadePermanente.indefinida;
      _validade = null;
      _limparSelecaoPessoa();
    });
  }

  void _aoTrocarParaPermanente() {
    setState(() {
      _tipo = _TipoAutorizacaoForm.permanente;
      _idsEncomendasSelecionadas.clear();
      _nomeCtrl.clear();
      _limparSelecaoPessoa();
    });
  }

  Future<void> _buscarPessoas() async {
    final termo = _buscaPessoaCtrl.text.trim();
    if (termo.length < 3) {
      setState(() => _erro = 'Digite ao menos 3 caracteres para buscar.');
      return;
    }
    final geracao = ++_buscaPessoaGeracao;
    setState(() {
      _buscandoPessoas = true;
      _erro = null;
    });
    try {
      final itens = await ref
          .read(encomendaRepositoryProvider)
          .buscarPessoasAutorizacao(termo);
      if (!mounted || geracao != _buscaPessoaGeracao) return;
      setState(() {
        _buscandoPessoas = false;
        _resultadosPessoa = itens;
        if (itens.isEmpty) {
          _erro =
              'Nenhuma pessoa encontrada. Solicite o cadastro à administração.';
        }
      });
    } catch (e) {
      if (!mounted || geracao != _buscaPessoaGeracao) return;
      setState(() {
        _buscandoPessoas = false;
        _erro = e is ApiException
            ? e.message
            : 'Não foi possível buscar pessoas.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final vinculosAsync = ref.watch(moradorVinculosConcedenteProvider);
    final pendentesAsync = ref.watch(encomendasMoradorPendentesProvider);

    return EncomendaMoradorPageShell(
      title: 'Nova autorização',
      resizeToAvoidBottomInset: true,
      leading: IconButton(
        icon: Icon(Icons.close_rounded, color: HomeSurface.primaryText(context)),
        onPressed: _enviando ? null : () => context.pop(),
      ),
      body: vinculosAsync.when(
        loading: () => const Center(child: AppLoadingIndicator()),
        error: (e, st) => _ErroVinculo(onVoltar: () => context.pop()),
        data: (opcoes) {
          if (opcoes.isEmpty) {
            return _ErroVinculo(onVoltar: () => context.pop());
          }

          _vinculoSelecionado ??= opcoes.length == 1
              ? opcoes.first.idVinculo
              : widget.idVinculoConcedente;

          return pendentesAsync.when(
            loading: () => const Center(child: AppLoadingIndicator()),
            error: (e, st) => _formulario(context, opcoes, const []),
            data: (pendentes) => _formulario(context, opcoes, pendentes),
          );
        },
      ),
    );
  }

  Widget _formulario(
    BuildContext context,
    List<MoradorVinculoConcedenteOption> opcoes,
    List<GuardaEncomendaResumo> pendentes,
  ) {
    final bottom = MediaQuery.viewInsetsOf(context).bottom;

    return ListView(
      padding: EdgeInsets.fromLTRB(
        HomeLayout.pageHorizontalPadding,
        AppSpacing.xs,
        HomeLayout.pageHorizontalPadding,
        AppSpacing.lg + bottom,
      ),
      children: [
        Text(
          'Tipo de autorização',
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                color: HomeSurface.primaryText(context),
                fontWeight: FontWeight.w700,
              ),
        ),
        const SizedBox(height: AppSpacing.xs),
        _OpcaoTipo(
          selecionado: _isPontual,
          titulo: 'Pontual',
          subtitulo: 'Somente para encomendas específicas.',
          onTap: _enviando ? null : _aoTrocarParaPontual,
        ),
        const SizedBox(height: AppSpacing.xs),
        _OpcaoTipo(
          selecionado: !_isPontual,
          titulo: 'Permanente',
          subtitulo:
              'Para encomendas futuras, até revogação ou término da validade.',
          onTap: _enviando ? null : _aoTrocarParaPermanente,
        ),
        const SizedBox(height: AppSpacing.md),
        if (_isPontual) ...[
          ..._conteudoFormularioPontual(context, opcoes, pendentes),
        ] else ...[
          ..._conteudoPessoaPermanente(context),
        ],
        if (!_isPontual && opcoes.length > 1) ...[
          const SizedBox(height: AppSpacing.md),
          Text(
            'Vínculo / unidade *',
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: HomeSurface.primaryText(context),
                ),
          ),
          const SizedBox(height: AppSpacing.xs),
          DropdownButtonFormField<int>(
            value: _vinculoSelecionado,
            decoration: InputDecoration(
              filled: true,
              fillColor: HomeSurface.cardBackground(context),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
              ),
            ),
            items: opcoes
                .map(
                  (o) => DropdownMenuItem(
                    value: o.idVinculo,
                    child: Text(o.rotulo),
                  ),
                )
                .toList(),
            onChanged: _enviando
                ? null
                : (v) => setState(() => _vinculoSelecionado = v),
          ),
        ],
        if (!_isPontual) ...[
          const SizedBox(height: AppSpacing.md),
          Text(
            'Validade da autorização',
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: HomeSurface.primaryText(context),
                ),
          ),
          _OpcaoTipo(
            selecionado: _modoValidade == _ModoValidadePermanente.indefinida,
            titulo: 'Sem data de término',
            subtitulo: 'Válida até você revogar.',
            onTap: _enviando
                ? null
                : () => setState(() {
                      _modoValidade = _ModoValidadePermanente.indefinida;
                      _validade = null;
                    }),
          ),
          const SizedBox(height: AppSpacing.xs),
          _OpcaoTipo(
            selecionado: _modoValidade == _ModoValidadePermanente.comTermino,
            titulo: 'Definir data de término',
            subtitulo: 'Último dia em que a autorização vale.',
            onTap: _enviando
                ? null
                : () => setState(
                      () => _modoValidade = _ModoValidadePermanente.comTermino,
                    ),
          ),
          if (_modoValidade == _ModoValidadePermanente.comTermino) ...[
            const SizedBox(height: AppSpacing.xs),
            Align(
              alignment: Alignment.centerLeft,
              child: OutlinedButton.icon(
                onPressed: _enviando ? null : _escolherValidade,
                icon: const Icon(Icons.calendar_today_rounded, size: 18),
                label: Text(
                  _validade == null
                      ? 'Selecionar data de término *'
                      : formatarDataTerminoAutorizacao(_validade),
                ),
              ),
            ),
          ],
        ],
        if (_erro != null && !_isPontual) ...[
          const SizedBox(height: AppSpacing.sm),
          Text(
            _erro!,
            style: TextStyle(color: Theme.of(context).colorScheme.error),
          ),
        ],
        if (!_isPontual) ...[
          const SizedBox(height: AppSpacing.lg),
          FilledButton(
            onPressed: _enviando ? null : () => _salvar(opcoes, pendentes),
            child: _enviando
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Text('Salvar autorização'),
          ),
        ],
      ],
    );
  }

  List<Widget> _conteudoPessoaPermanente(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    return [
      Text(
        'Pessoa autorizada *',
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: HomeSurface.primaryText(context),
              fontWeight: FontWeight.w700,
            ),
      ),
      const SizedBox(height: AppSpacing.xxs),
      Text(
        'Busque uma pessoa já cadastrada no condomínio.',
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: HomeSurface.secondaryText(context),
            ),
      ),
      const SizedBox(height: AppSpacing.xs),
      if (_pessoaSelecionada != null) ...[
        _PessoaSelecionadaCard(
          pessoa: _pessoaSelecionada!,
          onRemover: _enviando
              ? null
              : () => setState(_limparSelecaoPessoa),
        ),
      ] else ...[
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _buscaPessoaCtrl,
                enabled: !_enviando && !_buscandoPessoas,
                textCapitalization: TextCapitalization.words,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: 'Nome ou documento (mín. 3)',
                  filled: true,
                  fillColor: HomeSurface.cardBackground(context),
                  border: OutlineInputBorder(
                    borderRadius:
                        BorderRadius.circular(HomeSurface.minimalRadius),
                  ),
                  suffixIcon: _buscaPessoaCtrl.text.trim().isEmpty
                      ? null
                      : IconButton(
                          tooltip: 'Limpar',
                          onPressed: _enviando || _buscandoPessoas
                              ? null
                              : _limparCampoPessoaAutorizada,
                          icon: Icon(
                            Icons.close_rounded,
                            size: 20,
                            color: HomeSurface.secondaryText(context),
                          ),
                        ),
                ),
                onSubmitted: (_) => _buscarPessoas(),
              ),
            ),
            const SizedBox(width: AppSpacing.xs),
            FilledButton(
              onPressed:
                  _enviando || _buscandoPessoas ? null : _buscarPessoas,
              style: FilledButton.styleFrom(
                backgroundColor: accent,
                padding: const EdgeInsets.symmetric(
                  horizontal: AppSpacing.sm,
                  vertical: AppSpacing.sm + 2,
                ),
              ),
              child: _buscandoPessoas
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(Icons.search_rounded, size: 22),
            ),
          ],
        ),
        if (_resultadosPessoa.isNotEmpty) ...[
          const SizedBox(height: AppSpacing.sm),
          ..._resultadosPessoa.map(
            (p) => Padding(
              padding: const EdgeInsets.only(bottom: AppSpacing.xs),
              child: _ResultadoPessoaTile(
                pessoa: p,
                onTap: _enviando
                    ? null
                    : () => setState(() {
                          _pessoaSelecionada = p;
                          _resultadosPessoa = [];
                          _erro = null;
                        }),
              ),
            ),
          ),
        ],
      ],
    ];
  }

  List<Widget> _conteudoFormularioPontual(
    BuildContext context,
    List<MoradorVinculoConcedenteOption> opcoes,
    List<GuardaEncomendaResumo> pendentes,
  ) {
    final accent = HomeSurface.iconAccent(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final borderColor =
        isDark ? AppColors.fieldBorderDark : AppColors.fieldBorderLight;
    final vinculoFixo = widget.idVinculoConcedente;
    final vinculo = vinculoFixo ??
        _vinculoSelecionado ??
        (opcoes.length == 1 ? opcoes.first.idVinculo : null);
    final elegiveis = _pendentesElegiveis(pendentes, vinculo);
    final selecionadas = _idsEncomendasSelecionadas.length;
    final multiplosVinculos = opcoes.length > 1 && vinculoFixo == null;

    return [
      if (multiplosVinculos) ...[
        Text(
          'Vínculo / unidade *',
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                color: HomeSurface.primaryText(context),
                fontWeight: FontWeight.w700,
              ),
        ),
        const SizedBox(height: AppSpacing.xs),
        DropdownButtonFormField<int>(
          value: _vinculoSelecionado,
          decoration: InputDecoration(
            filled: true,
            fillColor: HomeSurface.cardBackground(context),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
            ),
          ),
          items: opcoes
              .map(
                (o) => DropdownMenuItem(
                  value: o.idVinculo,
                  child: Text(o.rotulo),
                ),
              )
              .toList(),
          onChanged: _enviando
              ? null
              : (v) => _aoTrocarVinculoPontual(v, pendentes),
        ),
        const SizedBox(height: AppSpacing.md),
      ],
      Text(
        'Selecione as encomendas *',
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: HomeSurface.primaryText(context),
              fontWeight: FontWeight.w700,
            ),
      ),
      const SizedBox(height: AppSpacing.xxs),
      Text(
        'Escolha uma ou mais encomendas pendentes.',
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: HomeSurface.secondaryText(context),
              height: 1.35,
            ),
      ),
      if (selecionadas > 0) ...[
        const SizedBox(height: AppSpacing.xs),
        Text(
          _contadorEncomendasSelecionadas(selecionadas),
          style: Theme.of(context).textTheme.labelMedium?.copyWith(
                color: accent,
                fontWeight: FontWeight.w700,
              ),
        ),
      ],
      const SizedBox(height: AppSpacing.sm),
      if (vinculo == null && multiplosVinculos)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
          child: Text(
            'Selecione o vínculo para listar as encomendas elegíveis.',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: HomeSurface.secondaryText(context),
                ),
          ),
        )
      else if (elegiveis.isEmpty)
        Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm),
          child: Text(
            'Nenhuma encomenda pendente elegível neste vínculo.',
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                  color: HomeSurface.secondaryText(context),
                ),
          ),
        )
      else
        ...elegiveis.map((e) {
          final marcada =
              _idsEncomendasSelecionadas.contains(e.idGuardaEncomenda);
          return Padding(
            padding: const EdgeInsets.only(bottom: AppSpacing.xs),
            child: _PontualEncomendaCheckbox(
              encomenda: e,
              selecionada: marcada,
              onChanged: _enviando
                  ? null
                  : (v) {
                      setState(() {
                        if (v == true) {
                          _idsEncomendasSelecionadas.add(e.idGuardaEncomenda);
                        } else {
                          _idsEncomendasSelecionadas
                              .remove(e.idGuardaEncomenda);
                        }
                      });
                    },
            ),
          );
        }),
      const SizedBox(height: AppSpacing.md),
      Text(
        'Nome do autorizado *',
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: HomeSurface.primaryText(context),
              fontWeight: FontWeight.w700,
            ),
      ),
      const SizedBox(height: AppSpacing.xs),
      TextField(
        controller: _nomeCtrl,
        enabled: !_enviando,
        textCapitalization: TextCapitalization.words,
        textInputAction: TextInputAction.done,
        decoration: InputDecoration(
          hintText: 'Nome completo',
          hintStyle: Theme.of(context).textTheme.bodyMedium?.copyWith(
                color: HomeSurface.secondaryText(context),
                fontWeight: FontWeight.w400,
              ),
          filled: true,
          fillColor: HomeSurface.cardBackground(context),
          prefixIcon: Icon(
            Icons.person_outline_rounded,
            color: HomeSurface.secondaryText(context),
            size: 20,
          ),
          contentPadding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.sm,
            vertical: AppSpacing.sm + 2,
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
            borderSide: BorderSide(color: borderColor),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
            borderSide: BorderSide(color: accent, width: 1.1),
          ),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
          ),
        ),
      ),
      const SizedBox(height: AppSpacing.md),
      const _PontualInfoCard(),
      if (_erro != null) ...[
        const SizedBox(height: AppSpacing.sm),
        Text(
          _erro!,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: Theme.of(context).colorScheme.error,
                fontWeight: FontWeight.w600,
              ),
        ),
      ],
      const SizedBox(height: AppSpacing.lg),
      SizedBox(
        width: double.infinity,
        child: FilledButton.icon(
          onPressed: _enviando ? null : () => _salvar(opcoes, pendentes),
          style: FilledButton.styleFrom(
            backgroundColor: accent,
            foregroundColor: Colors.white,
            disabledBackgroundColor: accent.withValues(alpha: 0.45),
            disabledForegroundColor: Colors.white.withValues(alpha: 0.85),
            elevation: 0,
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm + 4),
            shape: const StadiumBorder(),
          ),
          icon: _enviando
              ? SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white.withValues(alpha: 0.9),
                  ),
                )
              : const Icon(Icons.check_rounded, size: 22),
          label: Text(
            _enviando ? 'Salvando…' : 'Salvar autorização',
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
        ),
      ),
      const SizedBox(height: AppSpacing.sm),
      SizedBox(
        width: double.infinity,
        child: OutlinedButton(
          onPressed: _enviando ? null : () => context.pop(),
          style: OutlinedButton.styleFrom(
            foregroundColor: accent,
            side: BorderSide(color: accent.withValues(alpha: 0.55)),
            padding: const EdgeInsets.symmetric(vertical: AppSpacing.sm + 4),
            shape: const StadiumBorder(),
          ),
          child: const Text(
            'Cancelar',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
        ),
      ),
    ];
  }

  Future<void> _escolherValidade() async {
    final hoje = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      firstDate: DateTime(hoje.year, hoje.month, hoje.day),
      lastDate: hoje.add(const Duration(days: 365 * 3)),
      initialDate: _validade ?? hoje,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _validade = fimDoDiaCivilUtc(picked);
    });
  }

  Future<void> _salvar(
    List<MoradorVinculoConcedenteOption> opcoes,
    List<GuardaEncomendaResumo> pendentes,
  ) async {
    if (!_isPontual && _pessoaSelecionada == null) {
      setState(() => _erro = 'Selecione a pessoa autorizada.');
      return;
    }

    final nome = _isPontual ? _nomeCtrl.text.trim() : _pessoaSelecionada!.nome;
    if (_isPontual && nome.isEmpty) {
      setState(() => _erro = 'Informe o nome completo do autorizado.');
      return;
    }

    final vinculoCtx = widget.idVinculoConcedente ??
        _vinculoSelecionado ??
        (opcoes.length == 1 ? opcoes.first.idVinculo : null);
    final elegiveisIds = _pendentesElegiveis(pendentes, vinculoCtx)
        .map((e) => e.idGuardaEncomenda)
        .toSet();

    if (_isPontual) {
      if (_idsEncomendasSelecionadas.isEmpty) {
        setState(() => _erro = 'Selecione ao menos uma encomenda pendente.');
        return;
      }
      if (!_idsEncomendasSelecionadas.every(elegiveisIds.contains)) {
        setState(
          () => _erro = 'Uma ou mais encomendas não estão pendentes ou não são elegíveis.',
        );
        return;
      }
    }

    var vinculo = _vinculoSelecionado;
    if (_isPontual && widget.idVinculoConcedente != null) {
      vinculo = widget.idVinculoConcedente;
    }
    vinculo ??= opcoes.length == 1 ? opcoes.first.idVinculo : null;
    if (vinculo == null) {
      setState(() => _erro = 'Selecione o vínculo concedente.');
      return;
    }

    DateTime? dataValidadeEnvio;
    if (!_isPontual && _modoValidade == _ModoValidadePermanente.comTermino) {
      if (_validade == null) {
        setState(() => _erro = 'Informe a data de término da autorização.');
        return;
      }
      if (dataTerminoCivilNoPassado(_validade!)) {
        setState(() => _erro = 'A data de término não pode estar no passado.');
        return;
      }
      dataValidadeEnvio = _validade;
    }

    setState(() {
      _enviando = true;
      _erro = null;
    });

    final tipo = _isPontual
        ? TipoAutorizacaoRetiradaCodigos.pontual
        : TipoAutorizacaoRetiradaCodigos.permanente;

    try {
      if (_isPontual) {
        final ids = _idsEncomendasSelecionadas.toList()..sort();
        final criadas = await ref.read(encomendaRepositoryProvider).criarAutorizacoesPontuais(
              CriarAutorizacoesPontuaisRetiradaRequest(
                idVinculoConcedente: vinculo,
                nomeTerceiro: nome,
                idsGuardaEncomenda: ids,
              ),
            );
        invalidarCachesAutorizacaoEncomenda(
          ref,
          idsGuardaEncomenda: ids,
        );
        if (!mounted) return;
        final msg = ids.length == 1
            ? 'Autorização registrada.'
            : 'Autorizações registradas.';
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
        final authIds = criadas
            .map((a) => a.idAutorizacaoRetirada)
            .whereType<int>()
            .toList();
        if (authIds.isNotEmpty) {
          await emitirPassaportePontualDialog(context, ref, idsAutorizacao: authIds);
        }
      } else {
        final request = CriarAutorizacaoRetiradaRequest(
          tipoAutorizacao: tipo,
          idVinculoConcedente: vinculo,
          idPessoaTerceiro: _pessoaSelecionada!.idPessoa,
          dataValidade: dataValidadeEnvio,
        );
        final criada = await ref.read(encomendaRepositoryProvider).criarAutorizacao(request);
        invalidarCachesAutorizacaoEncomenda(ref);
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Autorização registrada.')),
        );
        final idAuth = criada.idAutorizacaoRetirada;
        if (idAuth != null) {
          final horas = await showDialog<int>(
            context: context,
            builder: (ctx) => AlertDialog(
              title: const Text('Passaporte opcional'),
              content: const Text(
                'Gerar QR/código para agilizar retiradas na portaria? '
                'A autorização permanece válida sem o passaporte.',
              ),
              actions: [
                TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Agora não')),
                FilledButton(onPressed: () => Navigator.pop(ctx, 24), child: const Text('Gerar (24h)')),
              ],
            ),
          );
          if (horas != null && mounted) {
            try {
              final pass = await ref.read(encomendaRepositoryProvider).emitirPassaporte(
                    EmitirPassaporteRetiradaRequest(idAutorizacao: idAuth, validadeHoras: horas),
                  );
              if (!mounted) return;
              await Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => EncomendaPassaportePage(passaporte: pass),
                ),
              );
            } catch (_) {
              // Passaporte é opcional; falha não impede fluxo.
            }
          }
        }
      }
      if (mounted) context.pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _enviando = false;
        _erro = e is ApiException
            ? e.message
            : 'Não foi possível salvar. Tente novamente.';
      });
    }
  }
}

class _OpcaoTipo extends StatelessWidget {
  const _OpcaoTipo({
    required this.selecionado,
    required this.titulo,
    required this.subtitulo,
    required this.onTap,
  });

  final bool selecionado;
  final String titulo;
  final String subtitulo;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        child: Ink(
          decoration: HomeSurface.minimalCardDecoration(context).copyWith(
            border: Border.all(
              color: selecionado
                  ? accent.withValues(alpha: 0.55)
                  : HomeSurface.listDivider(context),
              width: selecionado ? 1.5 : 1,
            ),
          ),
          padding: const EdgeInsets.all(AppSpacing.sm),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                selecionado
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_off_rounded,
                color: selecionado ? accent : HomeSurface.secondaryText(context),
                size: 22,
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      titulo,
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    Text(
                      subtitulo,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: HomeSurface.secondaryText(context),
                          ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ErroVinculo extends StatelessWidget {
  const _ErroVinculo({required this.onVoltar});

  final VoidCallback onVoltar;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Não foi possível identificar seu vínculo de morador ativo neste condomínio. '
              'Verifique seus vínculos com a administração.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: HomeSurface.secondaryText(context),
                  ),
            ),
            const SizedBox(height: AppSpacing.md),
            TextButton(onPressed: onVoltar, child: const Text('Voltar')),
          ],
        ),
      ),
    );
  }
}

class _PontualEncomendaCheckbox extends StatelessWidget {
  const _PontualEncomendaCheckbox({
    required this.encomenda,
    required this.selecionada,
    required this.onChanged,
  });

  final GuardaEncomendaResumo encomenda;
  final bool selecionada;
  final ValueChanged<bool?>? onChanged;

  bool get _pendente => encomenda.situacao == SituacaoEncomendaCodigos.pendente;

  @override
  Widget build(BuildContext context) {
    final codigo =
        encomenda.codigoEncomenda ?? 'Encomenda #${encomenda.idGuardaEncomenda}';
    final accent = HomeSurface.iconAccent(context);
    final borderColor = selecionada
        ? accent.withValues(alpha: 0.55)
        : HomeSurface.listDivider(context);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onChanged == null ? null : () => onChanged!(!selecionada),
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        child: Ink(
          decoration: HomeSurface.minimalCardDecoration(context).copyWith(
            border: Border.all(
              color: borderColor,
              width: selecionada ? 1.5 : 1,
            ),
            color: selecionada
                ? accent.withValues(
                    alpha: Theme.of(context).brightness == Brightness.dark
                        ? 0.12
                        : 0.06,
                  )
                : null,
          ),
          padding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.xs,
            vertical: AppSpacing.xs + 2,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Checkbox(
                value: selecionada,
                onChanged: onChanged,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                visualDensity: VisualDensity.compact,
                activeColor: accent,
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      codigo,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            color: HomeSurface.primaryText(context),
                            fontWeight: FontWeight.w800,
                            height: 1.2,
                          ),
                    ),
                    if (encomenda.dataHoraEntrada != null) ...[
                      const SizedBox(height: AppSpacing.xxs),
                      Text(
                        'Recebida em: ${formatarDataHoraLocal(encomenda.dataHoraEntrada)}',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: HomeSurface.secondaryText(context),
                              height: 1.3,
                            ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: AppSpacing.xxs),
              EncomendaSituacaoChip(pendente: _pendente),
            ],
          ),
        ),
      ),
    );
  }
}

class _PessoaSelecionadaCard extends StatelessWidget {
  const _PessoaSelecionadaCard({required this.pessoa, this.onRemover});

  final PessoaAutorizacaoRetiradaLookup pessoa;
  final VoidCallback? onRemover;

  @override
  Widget build(BuildContext context) {
    final accent = HomeSurface.iconAccent(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppSpacing.sm),
      decoration: HomeSurface.minimalCardDecoration(context).copyWith(
        border: Border.all(color: accent.withValues(alpha: 0.45)),
      ),
      child: Row(
        children: [
          Icon(Icons.check_circle_rounded, color: accent, size: 22),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  pessoa.nome,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                        color: HomeSurface.primaryText(context),
                      ),
                ),
                if (pessoa.identificacaoSecundaria != null)
                  Text(
                    pessoa.identificacaoSecundaria!,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: HomeSurface.secondaryText(context),
                        ),
                  ),
              ],
            ),
          ),
          if (onRemover != null)
            IconButton(
              onPressed: onRemover,
              icon: Icon(Icons.close_rounded, color: HomeSurface.secondaryText(context)),
            ),
        ],
      ),
    );
  }
}

class _ResultadoPessoaTile extends StatelessWidget {
  const _ResultadoPessoaTile({required this.pessoa, this.onTap});

  final PessoaAutorizacaoRetiradaLookup pessoa;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
        child: Ink(
          decoration: HomeSurface.minimalCardDecoration(context),
          padding: const EdgeInsets.all(AppSpacing.sm),
          child: Row(
            children: [
              Icon(
                Icons.person_outline_rounded,
                color: HomeSurface.secondaryText(context),
              ),
              const SizedBox(width: AppSpacing.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      pessoa.nome,
                      style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                            color: HomeSurface.primaryText(context),
                          ),
                    ),
                    if (pessoa.identificacaoSecundaria != null)
                      Text(
                        pessoa.identificacaoSecundaria!,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: HomeSurface.secondaryText(context),
                            ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PontualInfoCard extends StatelessWidget {
  const _PontualInfoCard();

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final decoration = BoxDecoration(
      color: isDark
          ? AppColors.blueDeep.withValues(alpha: 0.35)
          : AppColors.bluePrimary.withValues(alpha: 0.07),
      borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
      border: Border.all(
        color: isDark
            ? Colors.white.withValues(alpha: 0.06)
            : AppColors.bluePrimary.withValues(alpha: 0.12),
      ),
    );

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.sm,
      ),
      decoration: decoration,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.info_outline_rounded,
            size: 20,
            color: HomeSurface.iconAccent(context),
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Autorização pontual',
                  style: Theme.of(context).textTheme.labelMedium?.copyWith(
                        color: HomeSurface.primaryText(context),
                        fontWeight: FontWeight.w700,
                        height: 1.25,
                      ),
                ),
                const SizedBox(height: 2),
                Text(
                  'O autorizado poderá retirar as encomendas selecionadas na portaria.',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: HomeSurface.secondaryText(context),
                        height: 1.35,
                      ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}