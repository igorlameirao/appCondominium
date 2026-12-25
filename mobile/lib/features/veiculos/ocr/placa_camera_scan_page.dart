import 'dart:async';
import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';

import '../../../app/theme/app_spacing.dart';
import '../../home/presentation/theme/home_surface.dart';
import '../presentation/veiculo_placa_input.dart';
import 'placa_brasil_parser.dart';
import 'placa_ocr_pipeline.dart';
import 'placa_ocr_platform.dart';

/// Leitura de placa com confirmação manual (sem OCR externo nem persistência de imagem).
class PlacaCameraScanPage extends StatefulWidget {
  const PlacaCameraScanPage({super.key});

  @override
  State<PlacaCameraScanPage> createState() => _PlacaCameraScanPageState();
}

class _PlacaCameraScanPageState extends State<PlacaCameraScanPage>
    with WidgetsBindingObserver {
  CameraController? _controller;
  String? _erro;
  bool _processandoFrame = false;
  bool _pausado = false;
  bool _iniciandoCamera = false;
  DateTime _ultimoOcr = DateTime.fromMillisecondsSinceEpoch(0);
  static const _intervaloMinimo = Duration(milliseconds: 450);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _iniciarCamera();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _encerrarCamera();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      _encerrarCamera();
      return;
    }
    if (state == AppLifecycleState.resumed) {
      final ctrl = _controller;
      if (ctrl == null || !ctrl.value.isInitialized) {
        _iniciarCamera();
      }
    }
  }

  Future<void> _encerrarCamera() async {
    final ctrl = _controller;
    _controller = null;
    if (ctrl != null) {
      try {
        if (ctrl.value.isStreamingImages) {
          await ctrl.stopImageStream();
        }
      } catch (_) {}
      await ctrl.dispose();
    }
  }

  Future<void> _iniciarCamera() async {
    if (_iniciandoCamera) return;
    final atual = _controller;
    if (atual != null && atual.value.isInitialized) return;
    _iniciandoCamera = true;
    if (mounted) setState(() => _erro = null);
    try {
      final cameras = await availableCameras();
      final traseira = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => cameras.first,
      );
      final ctrl = CameraController(
        traseira,
        ResolutionPreset.medium,
        enableAudio: false,
        imageFormatGroup:
            Platform.isAndroid ? ImageFormatGroup.yuv420 : ImageFormatGroup.bgra8888,
      );
      await ctrl.initialize();
      if (!mounted) {
        await ctrl.dispose();
        return;
      }
      setState(() => _controller = ctrl);
      await ctrl.startImageStream(_aoFrame);
    } on CameraException catch (e) {
      if (mounted) setState(() => _erro = _mensagemErro(e));
    } catch (_) {
      if (mounted) {
        setState(() => _erro = 'Não foi possível abrir a câmera.');
      }
    } finally {
      _iniciandoCamera = false;
    }
  }

  String _mensagemErro(CameraException e) {
    if (e.code == 'CameraAccessDenied') {
      return 'Permissão de câmera negada. Habilite nas configurações do aparelho.';
    }
    return 'Câmera indisponível. Verifique permissões ou tente novamente.';
  }

  Future<void> _aoFrame(CameraImage image) async {
    if (_pausado || _processandoFrame || !mounted) return;
    final agora = DateTime.now();
    if (agora.difference(_ultimoOcr) < _intervaloMinimo) return;

    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized) return;

    _processandoFrame = true;
    _ultimoOcr = agora;
    try {
      final rotation = ctrl.description.sensorOrientation;
      final convertido = await jpegDoFrameCamera(
        image,
        rotationDegrees: rotation,
      );
      final jpeg = convertido.jpeg;
      if (jpeg == null) return;
      if (!mounted || _pausado) return;

      final linhas = await PlacaOcrPlatform.recognizeJpeg(jpeg, rotation: 0);
      if (!mounted || _pausado) return;
      if (linhas.isEmpty) return;

      final candidatos = PlacaBrasilParser.extrairCandidatos(linhas);
      if (candidatos.isEmpty) return;

      _pausado = true;
      try {
        await ctrl.stopImageStream();
      } catch (_) {}

      if (!mounted) return;
      final confirmada = await _confirmarPlaca(candidatos.first);
      if (!mounted) return;
      if (confirmada != null && confirmada.isNotEmpty) {
        Navigator.of(context).pop(confirmada);
        return;
      }
      _pausado = false;
      if (ctrl.value.isInitialized) {
        await ctrl.startImageStream(_aoFrame);
      }
    } finally {
      _processandoFrame = false;
    }
  }

  Future<String?> _confirmarPlaca(String sugestao) async {
    final ctrl = TextEditingController(text: sugestao.toUpperCase());
    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              AppSpacing.md,
              AppSpacing.md,
              AppSpacing.md,
              MediaQuery.viewInsetsOf(ctx).bottom + AppSpacing.lg,
            ),
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Confirmar placa',
                    style: Theme.of(ctx).textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  const Text(
                    'Confira ou corrija a leitura. Caracteres ambíguos não são '
                    'substituídos automaticamente.',
                  ),
                  const SizedBox(height: AppSpacing.sm),
                  TextField(
                    controller: ctrl,
                    autofocus: false,
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: kPlacaInputFormatters,
                    decoration: const InputDecoration(
                      labelText: 'Placa',
                      border: OutlineInputBorder(),
                    ),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  FilledButton(
                    onPressed: () {
                      final v =
                          PlacaBrasilParser.sanitizarEntradaManual(ctrl.text);
                      if (v.length < 7) {
                        ScaffoldMessenger.of(ctx).showSnackBar(
                          const SnackBar(
                            content:
                                Text('Informe uma placa válida (7 caracteres).'),
                          ),
                        );
                        return;
                      }
                      Navigator.pop(ctx, v);
                    },
                    child: const Text('Usar esta placa'),
                  ),
                  TextButton(
                    onPressed: () => Navigator.pop(ctx),
                    child: const Text('Ler novamente'),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Future<void> _toggleTorch() async {
    final ctrl = _controller;
    if (ctrl == null) return;
    await ctrl.setFlashMode(
      ctrl.value.flashMode == FlashMode.torch ? FlashMode.off : FlashMode.torch,
    );
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final overlayStyle = HomeSurface.systemUiOverlayStyle(context);
    final ctrl = _controller;

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        title: const Text('Ler placa'),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        systemOverlayStyle: overlayStyle,
        actions: [
          if (ctrl != null && ctrl.value.isInitialized)
            IconButton(
              tooltip: 'Lanterna',
              onPressed: _toggleTorch,
              icon: Icon(
                ctrl.value.flashMode == FlashMode.torch
                    ? Icons.flash_on_rounded
                    : Icons.flash_off_rounded,
              ),
            ),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          if (ctrl != null && ctrl.value.isInitialized)
            CameraPreview(ctrl)
          else if (_erro != null)
            Center(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.lg),
                child: Text(
                  _erro!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white),
                ),
              ),
            )
          else
            const Center(child: CircularProgressIndicator(color: Colors.white)),
          const _MascaraPlacaEnquadramento(),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.md,
                  AppSpacing.sm,
                  AppSpacing.md,
                  AppSpacing.md,
                ),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.55),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: AppSpacing.sm,
                      vertical: AppSpacing.xs + 2,
                    ),
                    child: Text(
                      'Posicione a placa dentro da área destacada',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.95),
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        height: 1.35,
                        shadows: const [
                          Shadow(
                            blurRadius: 4,
                            color: Colors.black54,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MascaraPlacaEnquadramento extends StatelessWidget {
  const _MascaraPlacaEnquadramento();

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        painter: _MascaraPlacaPainter(),
        child: const SizedBox.expand(),
      ),
    );
  }
}

class _MascaraPlacaPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final overlay = Paint()..color = Colors.black.withValues(alpha: 0.55);
    final holeW = size.width * 0.88;
    final holeH = size.height * 0.22;
    final left = (size.width - holeW) / 2;
    final top = size.height * 0.36;
    final hole = RRect.fromRectAndRadius(
      Rect.fromLTWH(left, top, holeW, holeH),
      const Radius.circular(12),
    );

    final fundo = Path()..addRect(Offset.zero & size);
    final recorte = Path()..addRRect(hole);
    final mascara = Path.combine(PathOperation.difference, fundo, recorte);
    canvas.drawPath(mascara, overlay);

    final borda = Paint()
      ..color = Colors.white.withValues(alpha: 0.85)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawRRect(hole, borda);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
