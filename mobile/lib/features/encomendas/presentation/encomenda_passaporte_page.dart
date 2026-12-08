import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/network/api_exception.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../data/encomenda_passaporte_models.dart';
import '../data/encomenda_repository.dart';
import 'encomenda_morador_page_shell.dart';

class EncomendaPassaportePage extends ConsumerWidget {
  const EncomendaPassaportePage({super.key, required this.passaporte});

  final PassaporteRetiradaEmitido passaporte;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final validadeLocal = passaporte.dataValidade.toLocal();
    final textoCompartilhar =
        'Passaporte de retirada ${passaporte.credencial}\n'
        'Válido até ${validadeLocal.day.toString().padLeft(2, '0')}/'
        '${validadeLocal.month.toString().padLeft(2, '0')}/'
        '${validadeLocal.year} ${validadeLocal.hour.toString().padLeft(2, '0')}:'
        '${validadeLocal.minute.toString().padLeft(2, '0')}';

    return EncomendaMoradorPageShell(
      title: 'Passaporte de retirada',
      leading: IconButton(
        icon: Icon(Icons.arrow_back_rounded, color: HomeSurface.primaryText(context)),
        onPressed: () => context.pop(),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(AppSpacing.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (passaporte.nomeTerceiroExibicao != null)
              Text(
                'Autorizado: ${passaporte.nomeTerceiroExibicao}',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            const SizedBox(height: AppSpacing.md),
            Center(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: HomeSurface.minimalShadow(context),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  child: QrImageView(
                    data: passaporte.credencial,
                    size: 220,
                    backgroundColor: Colors.white,
                  ),
                ),
              ),
            ),
            const SizedBox(height: AppSpacing.lg),
            SelectableText(
              passaporte.credencial,
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.2,
                  ),
            ),
            const SizedBox(height: AppSpacing.sm),
            Text(
              'Válido até ${validadeLocal.day.toString().padLeft(2, '0')}/'
              '${validadeLocal.month.toString().padLeft(2, '0')}/'
              '${validadeLocal.year} '
              '${validadeLocal.hour.toString().padLeft(2, '0')}:'
              '${validadeLocal.minute.toString().padLeft(2, '0')}',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: HomeSurface.secondaryText(context),
                  ),
            ),
            if (passaporte.encomendas.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.lg),
              Text(
                'Encomendas (${passaporte.encomendas.length})',
                style: Theme.of(context).textTheme.titleSmall,
              ),
              const SizedBox(height: AppSpacing.sm),
              ...passaporte.encomendas.map(
                (e) => Padding(
                  padding: const EdgeInsets.only(bottom: AppSpacing.xs),
                  child: Text(
                    e.codigoEncomenda ?? '#${e.idGuardaEncomenda}',
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ),
              ),
            ],
            const SizedBox(height: AppSpacing.xl),
            FilledButton.icon(
              onPressed: () async {
                await SharePlus.instance.share(ShareParams(text: textoCompartilhar, subject: 'Passaporte de retirada'));
              },
              icon: const Icon(Icons.share_rounded),
              label: const Text('Compartilhar'),
            ),
            const SizedBox(height: AppSpacing.sm),
            OutlinedButton.icon(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: passaporte.credencial));
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Código copiado')),
                  );
                }
              },
              icon: const Icon(Icons.copy_rounded),
              label: const Text('Copiar código'),
            ),
            const SizedBox(height: AppSpacing.sm),
            TextButton(
              onPressed: () => _reemitir(context, ref),
              child: const Text('Reemitir credencial'),
            ),
            TextButton(
              onPressed: () => _cancelar(context, ref),
              style: TextButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
              child: const Text('Cancelar passaporte'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _reemitir(BuildContext context, WidgetRef ref) async {
    try {
      final novo = await ref
          .read(encomendaRepositoryProvider)
          .reemitirPassaporte(passaporte.idPassaporteRetirada);
      if (!context.mounted) return;
      await Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(
          builder: (_) => EncomendaPassaportePage(passaporte: novo),
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            e is ApiException ? e.message : 'Não foi possível reemitir.',
          ),
        ),
      );
    }
  }

  Future<void> _cancelar(BuildContext context, WidgetRef ref) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancelar passaporte?'),
        content: const Text(
          'A credencial deixará de validar na portaria. A autorização permanece.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Voltar')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Cancelar passaporte')),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    try {
      await ref.read(encomendaRepositoryProvider).cancelarPassaporte(passaporte.idPassaporteRetirada);
      if (context.mounted) context.pop();
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e is ApiException ? e.message : 'Falha ao cancelar.')),
      );
    }
  }
}

Future<void> emitirPassaportePontualDialog(
  BuildContext context,
  WidgetRef ref, {
  required List<int> idsAutorizacao,
}) async {
  var horas = 24;
  final horasOpcoes = <int>[2, 6, 24, 48];
  final escolha = await showDialog<int>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (context, setState) => AlertDialog(
        title: const Text('Gerar passaporte?'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Opcional — agiliza a retirada na portaria com QR/código.'),
            const SizedBox(height: 12),
            DropdownButtonFormField<int>(
              initialValue: horas,
              decoration: const InputDecoration(labelText: 'Validade (horas)'),
              items: horasOpcoes
                  .map((h) => DropdownMenuItem(value: h, child: Text('$h h')))
                  .toList(),
              onChanged: (v) => setState(() => horas = v ?? 24),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Agora não')),
          FilledButton(onPressed: () => Navigator.pop(ctx, horas), child: const Text('Gerar')),
        ],
      ),
    ),
  );
  if (escolha == null || !context.mounted) return;
  try {
    final emitido = await ref.read(encomendaRepositoryProvider).emitirPassaporte(
          EmitirPassaporteRetiradaRequest(idsAutorizacao: idsAutorizacao, validadeHoras: escolha),
        );
    if (!context.mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => EncomendaPassaportePage(passaporte: emitido),
      ),
    );
  } catch (e) {
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(e is ApiException ? e.message : 'Não foi possível gerar passaporte.')),
    );
  }
}