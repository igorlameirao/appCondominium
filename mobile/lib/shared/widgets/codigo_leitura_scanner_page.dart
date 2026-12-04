import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../app/theme/app_spacing.dart';
import '../../features/home/presentation/theme/home_surface.dart';

/// Leitor de QR Code e códigos de barras (rastreio, etiquetas, etc.).
class CodigoLeituraScannerPage extends StatefulWidget {
  const CodigoLeituraScannerPage({
    this.titulo = 'Ler código',
    super.key,
  });

  final String titulo;

  @override
  State<CodigoLeituraScannerPage> createState() =>
      _CodigoLeituraScannerPageState();
}

class _CodigoLeituraScannerPageState extends State<CodigoLeituraScannerPage> {
  final _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.noDuplicates,
    facing: CameraFacing.back,
    formats: const [
      BarcodeFormat.qrCode,
      BarcodeFormat.code128,
      BarcodeFormat.code39,
      BarcodeFormat.itf14,
      BarcodeFormat.ean13,
      BarcodeFormat.ean8,
      BarcodeFormat.pdf417,
      BarcodeFormat.dataMatrix,
      BarcodeFormat.code93,
      BarcodeFormat.codabar,
      BarcodeFormat.upcA,
      BarcodeFormat.upcE,
    ],
  );
  bool _capturado = false;
  String? _erroPermissao;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _aoDetectar(BarcodeCapture capture) {
    if (_capturado) return;
    final raw = capture.barcodes.firstOrNull?.rawValue;
    if (raw == null || raw.isEmpty) return;
    _capturado = true;
    Navigator.of(context).pop(raw);
  }

  @override
  Widget build(BuildContext context) {
    final overlayStyle = HomeSurface.systemUiOverlayStyle(context);

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        title: Text(widget.titulo),
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        systemOverlayStyle: overlayStyle,
        actions: [
          IconButton(
            tooltip: 'Lanterna',
            onPressed: () => _controller.toggleTorch(),
            icon: const Icon(Icons.flash_on_rounded),
          ),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          MobileScanner(
            controller: _controller,
            onDetect: _aoDetectar,
            errorBuilder: (context, error) {
              _erroPermissao ??= error.errorCode.name;
              return _MensagemCentral(
                icone: Icons.videocam_off_outlined,
                texto: _mensagemErroCamera(error),
              );
            },
          ),
          const _MascaraLeituraRetangular(),
          if (_erroPermissao != null)
            _MensagemCentral(
              icone: Icons.videocam_off_outlined,
              texto: _mensagemErroCamera(null),
            ),
        ],
      ),
    );
  }

  String _mensagemErroCamera(MobileScannerException? error) {
    if (error?.errorCode == MobileScannerErrorCode.permissionDenied) {
      return 'Permissão de câmera negada. Habilite nas configurações do aparelho.';
    }
  return 'Câmera indisponível. Verifique permissões ou tente novamente.';
  }
}

class _MascaraLeituraRetangular extends StatelessWidget {
  const _MascaraLeituraRetangular();

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        painter: _MascaraLeituraPainter(),
        child: const SizedBox.expand(),
      ),
    );
  }
}

class _MascaraLeituraPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final overlay = Paint()..color = Colors.black.withValues(alpha: 0.55);
    final holeW = size.width * 0.88;
    final holeH = size.height * 0.28;
    final left = (size.width - holeW) / 2;
    final top = (size.height - holeH) / 2;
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

class _MensagemCentral extends StatelessWidget {
  const _MensagemCentral({required this.icone, required this.texto});

  final IconData icone;
  final String texto;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Colors.black.withValues(alpha: 0.72),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.lg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icone, color: Colors.white, size: 48),
              const SizedBox(height: AppSpacing.md),
              Text(
                texto,
                textAlign: TextAlign.center,
                style: const TextStyle(color: Colors.white, height: 1.35),
              ),
            ],
          ),
        ),
      ),
    );
  }
}