import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../../app/theme/app_spacing.dart';
import '../../encomendas/presentation/encomenda_autorizacao_ui.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../data/chamado_codigos.dart';
import '../data/chamado_models.dart';
import 'chamado_imagens.dart';

class ChamadoSituacaoChip extends StatelessWidget {
  const ChamadoSituacaoChip({required this.situacao, super.key});

  final int situacao;

  @override
  Widget build(BuildContext context) {
    final color = switch (situacao) {
      ChamadoCodigos.situacaoFinalizado => Colors.green.shade700,
      ChamadoCodigos.situacaoCancelado => HomeSurface.secondaryText(context),
      ChamadoCodigos.situacaoEmAtendimento => HomeSurface.iconAccent(context),
      _ => HomeSurface.primaryText(context),
    };
  return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.sm,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        rotuloSituacaoChamado(situacao),
        style: Theme.of(context).textTheme.labelMedium?.copyWith(
              color: color,
              fontWeight: FontWeight.w700,
            ),
      ),
    );
  }
}

class ChamadoSituacaoExibicao extends StatelessWidget {
  const ChamadoSituacaoExibicao({
    required this.situacao,
    this.reaberturaPendente = false,
    this.alinhamento = CrossAxisAlignment.start,
    super.key,
  });

  final int situacao;
  final bool reaberturaPendente;
  final CrossAxisAlignment alinhamento;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: alinhamento,
      children: [
        ChamadoSituacaoChip(situacao: situacao),
        if (reaberturaPendente) ...[
          const SizedBox(height: AppSpacing.xs),
          Text(
            'Reabertura pendente',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: HomeSurface.iconAccent(context),
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ],
    );
  }
}

class ChamadoResumoCard extends StatelessWidget {
  const ChamadoResumoCard({
    required this.protocolo,
    required this.assunto,
    required this.categoriaNome,
    required this.situacao,
    required this.dataHoraUltimaMovimentacao,
    this.subtituloExtra,
    this.reaberturaPendente = false,
    this.rotuloRelacao,
    required this.onTap,
    super.key,
  });

  final String protocolo;
  final String assunto;
  final String categoriaNome;
  final int situacao;
  final DateTime dataHoraUltimaMovimentacao;
  final String? subtituloExtra;
  final bool reaberturaPendente;
  /// Ex.: "Meu chamado" / "Acompanhando" na aba Públicos.
  final String? rotuloRelacao;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.sm),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(HomeSurface.minimalRadius),
          child: Ink(
            decoration: HomeSurface.minimalCardDecoration(context),
            padding: const EdgeInsets.all(AppSpacing.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        protocolo.isNotEmpty ? protocolo : assunto,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                      ),
                    ),
                    ChamadoSituacaoExibicao(
                      situacao: situacao,
                      reaberturaPendente: reaberturaPendente,
                      alinhamento: CrossAxisAlignment.end,
                    ),
                  ],
                ),
                if (protocolo.isNotEmpty) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    assunto,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          color: HomeSurface.primaryText(context),
                        ),
                  ),
                ],
                const SizedBox(height: AppSpacing.xs),
                Text(
                  categoriaNome,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: HomeSurface.secondaryText(context),
                      ),
                ),
                if (rotuloRelacao != null) ...[
                  const SizedBox(height: AppSpacing.xs),
                  _ChamadoRelacaoChip(rotulo: rotuloRelacao!),
                ],
                if (subtituloExtra != null) ...[
                  const SizedBox(height: AppSpacing.xs),
                  Text(
                    subtituloExtra!,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: HomeSurface.secondaryText(context),
                        ),
                  ),
                ],
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'Atualizado em ${formatarDataHoraLocal(dataHoraUltimaMovimentacao)}',
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: HomeSurface.secondaryText(context),
                      ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ChamadoRelacaoChip extends StatelessWidget {
  const _ChamadoRelacaoChip({required this.rotulo});

  final String rotulo;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final meu = rotulo == 'Meu chamado';
    final meuFg = isDark ? const Color(0xFF90CAF9) : const Color(0xFF1565C0);
    final acompanhandoFg = isDark ? const Color(0xFF81C784) : const Color(0xFF2E7D32);
    final color = meu ? meuFg : acompanhandoFg;
    final bg = color.withValues(alpha: isDark ? 0.26 : 0.14);
    final border = color.withValues(alpha: isDark ? 0.65 : 0.5);

    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: AppSpacing.sm,
          vertical: 3,
        ),
        decoration: BoxDecoration(
          border: Border.all(color: border, width: 1),
          borderRadius: BorderRadius.circular(6),
          color: bg,
        ),
        child: Text(
          rotulo,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: color,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.2,
              ),
        ),
      ),
    );
  }
}

class ChamadoMensagemComImagens {
  const ChamadoMensagemComImagens({required this.mensagem, this.imagens = const []});

  final String mensagem;
  final List<ChamadoImagemArquivo> imagens;
}

Future<ChamadoMensagemComImagens?> solicitarMensagemComImagensDialog(
  BuildContext context, {
  required String titulo,
  required String label,
  bool imagensOpcionais = true,
  int maxLines = 4,
}) {
  return showDialog<ChamadoMensagemComImagens>(
    context: context,
    builder: (ctx) => _MensagemComImagensDialog(
      titulo: titulo,
      label: label,
      imagensOpcionais: imagensOpcionais,
      maxLines: maxLines,
    ),
  );
}

class _MensagemComImagensDialog extends StatefulWidget {
  const _MensagemComImagensDialog({
    required this.titulo,
    required this.label,
    required this.imagensOpcionais,
    required this.maxLines,
  });

  final String titulo;
  final String label;
  final bool imagensOpcionais;
  final int maxLines;

  @override
  State<_MensagemComImagensDialog> createState() => _MensagemComImagensDialogState();
}

class _MensagemComImagensDialogState extends State<_MensagemComImagensDialog> {
  final _ctrl = TextEditingController();
  final _imagens = <ChamadoImagemArquivo>[];

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _adicionar(ImageSource source) async {
    final antes = _imagens.length;
    await adicionarImagemChamado(context, source, _imagens);
    if (_imagens.length > antes && mounted) setState(() {});
  }

  void _removerImagem(int index) {
    setState(() => _imagens.removeAt(index));
  }

  void _confirmar() {
    final texto = _ctrl.text.trim();
    if (texto.isEmpty) return;
    Navigator.of(context).pop(
      ChamadoMensagemComImagens(
        mensagem: texto,
        imagens: List.of(_imagens),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      scrollable: true,
      title: Text(widget.titulo),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextField(
            controller: _ctrl,
            maxLines: widget.maxLines,
            keyboardType: TextInputType.multiline,
            decoration: InputDecoration(labelText: widget.label),
          ),
          if (widget.imagensOpcionais) ...[
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Imagens (${_imagens.length}/$chamadoMaxImagensPorEnvio)',
              style: Theme.of(context).textTheme.labelMedium,
            ),
            const SizedBox(height: AppSpacing.xs),
            chamadoBotoesCameraGaleria(
              enabled: _imagens.length < chamadoMaxImagensPorEnvio,
              onCamera: () => _adicionar(ImageSource.camera),
              onGaleria: () => _adicionar(ImageSource.gallery),
            ),
            chamadoMiniaturasPendentes(
              imagens: _imagens,
              onRemover: _removerImagem,
            ),
          ],
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: _confirmar,
          child: const Text('Confirmar'),
        ),
      ],
    );
  }
}

Future<void> exibirAnexoChamado(
  BuildContext context,
  Future<Uint8List?> Function() carregar,
) async {
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => const Center(child: CircularProgressIndicator()),
  );
  Uint8List? bytes;
  try {
    bytes = await carregar();
  } finally {
    if (context.mounted) Navigator.of(context).pop();
  }
  if (!context.mounted) return;
  if (bytes == null) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Não foi possível carregar o anexo.')),
    );
    return;
  }
  await showDialog<void>(
    context: context,
    builder: (ctx) => Dialog(
      child: InteractiveViewer(
        child: Image.memory(bytes!, fit: BoxFit.contain),
      ),
    ),
  );
}

Widget chamadoHistoricoTile(
  BuildContext context,
  ChamadoHistoricoItem h, {
  required Future<Uint8List?> Function(int idAnexo) carregarAnexo,
}) {
  Future<void> ampliar(Uint8List bytes) =>
      exibirAnexoChamado(context, () async => bytes);
  return ListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(rotuloTipoHistoricoChamado(h.tipoHistorico)),
    subtitle: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (h.atorExibicao?.isNotEmpty == true) Text(h.atorExibicao!),
        if (h.conteudo?.isNotEmpty == true) Text(h.conteudo!),
        Text(
          formatarDataHoraLocal(h.dataHora),
          style: Theme.of(context).textTheme.labelSmall,
        ),
        if (h.anexos.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: AppSpacing.xs),
            child: Wrap(
              spacing: AppSpacing.xs,
              runSpacing: AppSpacing.xs,
              children: [
                for (final a in h.anexos)
                  ChamadoAnexoMiniatura(
                    idAnexo: a.idChamadoAnexo,
                    carregar: carregarAnexo,
                    onTap: ampliar,
                  ),
              ],
            ),
          ),
      ],
    ),
  );
}

Future<String?> solicitarTextoDialog(
  BuildContext context, {
  required String titulo,
  required String label,
  int maxLines = 4,
}) async {
  final ctrl = TextEditingController();
  final resultado = await showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      scrollable: true,
      title: Text(titulo),
      content: TextField(
        controller: ctrl,
        maxLines: maxLines,
        keyboardType: TextInputType.multiline,
        decoration: InputDecoration(labelText: label),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: const Text('Cancelar'),
        ),
        FilledButton(
          onPressed: () => Navigator.of(ctx).pop(ctrl.text.trim()),
          child: const Text('Confirmar'),
        ),
      ],
    ),
  );
  ctrl.dispose();
  if (resultado == null || resultado.isEmpty) return null;
  return resultado;
}