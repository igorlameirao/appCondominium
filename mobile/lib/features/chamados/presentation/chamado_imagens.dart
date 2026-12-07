import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

typedef ChamadoImagemArquivo = ({Uint8List bytes, String filename, String contentType});

const int chamadoMaxImagensPorEnvio = 5;
const int chamadoMaxBytesPorImagem = 5 * 1024 * 1024;

const Set<String> chamadoImagemContentTypes = {
  'image/jpeg',
  'image/png',
  'image/webp',
};

String? detectarContentTypeImagemChamado(Uint8List bytes) {
  if (bytes.length >= 8 &&
      bytes[0] == 0x89 &&
      bytes[1] == 0x50 &&
      bytes[2] == 0x4E &&
      bytes[3] == 0x47) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF) {
    return 'image/jpeg';
  }
  if (bytes.length >= 12 &&
      bytes[0] == 0x52 && // R
      bytes[1] == 0x49 && // I
      bytes[2] == 0x46 && // F
      bytes[3] == 0x46 && // F
      bytes[8] == 0x57 && // W
      bytes[9] == 0x45 && // E
      bytes[10] == 0x42 && // B
      bytes[11] == 0x50) {
    // P
    return 'image/webp';
  }
  return null;
}

String normalizarContentTypeImagemChamado(String? raw) {
  final tipo = (raw ?? '').trim().toLowerCase();
  if (tipo == 'image/jpg') return 'image/jpeg';
  return tipo;
}

String extensaoArquivo(String nome) {
  final i = nome.lastIndexOf('.');
  if (i < 0) return '';
  return nome.substring(i).toLowerCase();
}

String extensaoPorContentType(String contentType) {
  switch (normalizarContentTypeImagemChamado(contentType)) {
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    default:
      return '.jpg';
  }
}

/// Valida bytes contra JPG/JPEG/PNG/WebP pela assinatura (fonte de verdade).
/// Normaliza a extensão do nome quando o picker reencoda (ex.: HEIC → JPEG).
ChamadoImagemArquivo? validarImagemChamado({
  required Uint8List bytes,
  required String filename,
  String? mimeHint,
}) {
  if (bytes.isEmpty || bytes.length > chamadoMaxBytesPorImagem) return null;

  final detectado = detectarContentTypeImagemChamado(bytes);
  if (detectado == null || !chamadoImagemContentTypes.contains(detectado)) {
    return null;
  }

  final declarado = normalizarContentTypeImagemChamado(mimeHint);
  if (declarado.isNotEmpty &&
      chamadoImagemContentTypes.contains(declarado) &&
      declarado != detectado) {
    return null;
  }

  final bruto = filename.trim().isNotEmpty ? filename.trim() : 'imagem';
  final ext = extensaoArquivo(bruto);
  final base = ext.isEmpty ? bruto : bruto.substring(0, bruto.length - ext.length);
  final baseLimpa = base.isEmpty ? 'imagem' : base;
  final nome = '$baseLimpa${extensaoPorContentType(detectado)}';
  return (bytes: bytes, filename: nome, contentType: detectado);
}

Future<ChamadoImagemArquivo?> capturarImagemChamado(
  ImageSource source, {
  int imageQuality = 85,
}) async {
  final picker = ImagePicker();
  final file = await picker.pickImage(source: source, imageQuality: imageQuality);
  if (file == null) return null;
  final bytes = await file.readAsBytes();
  final name = file.name.isNotEmpty ? file.name : 'imagem.jpg';
  final mime = file.mimeType;
  return validarImagemChamado(bytes: bytes, filename: name, mimeHint: mime);
}

Future<void> adicionarImagemChamado(
  BuildContext context,
  ImageSource source,
  List<ChamadoImagemArquivo> destino,
) async {
  if (destino.length >= chamadoMaxImagensPorEnvio) return;
  final imagem = await capturarImagemChamado(source);
  if (!context.mounted) return;
  if (imagem == null) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Imagem inválida. Use JPG, JPEG, PNG ou WebP com até 5 MB.',
        ),
      ),
    );
    return;
  }
  destino.add(imagem);
}

Widget chamadoBotoesCameraGaleria({
  required bool enabled,
  required VoidCallback onCamera,
  required VoidCallback onGaleria,
}) {
  return Row(
    children: [
      OutlinedButton.icon(
        onPressed: enabled ? onCamera : null,
        icon: const Icon(Icons.photo_camera_outlined, size: 20),
        label: const Text('Câmera'),
      ),
      const SizedBox(width: 8),
      OutlinedButton.icon(
        onPressed: enabled ? onGaleria : null,
        icon: const Icon(Icons.photo_library_outlined, size: 20),
        label: const Text('Galeria'),
      ),
    ],
  );
}

/// Miniaturas das imagens ainda não enviadas, com remoção antes do envio.
Widget chamadoMiniaturasPendentes({
  required List<ChamadoImagemArquivo> imagens,
  required void Function(int index) onRemover,
  double tamanho = 72,
}) {
  if (imagens.isEmpty) return const SizedBox.shrink();
  return Padding(
    padding: const EdgeInsets.only(top: 8),
    child: Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (var i = 0; i < imagens.length; i++)
          Stack(
            clipBehavior: Clip.none,
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(8),
                child: Image.memory(
                  imagens[i].bytes,
                  width: tamanho,
                  height: tamanho,
                  fit: BoxFit.cover,
                ),
              ),
              Positioned(
                right: -6,
                top: -6,
                child: Material(
                  color: Colors.black87,
                  shape: const CircleBorder(),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: () => onRemover(i),
                    child: const Padding(
                      padding: EdgeInsets.all(4),
                      child: Icon(Icons.close, size: 16, color: Colors.white),
                    ),
                  ),
                ),
              ),
            ],
          ),
      ],
    ),
  );
}

/// Miniatura de anexo já gravado — toque amplia (via [onTap]).
class ChamadoAnexoMiniatura extends StatefulWidget {
  const ChamadoAnexoMiniatura({
    required this.idAnexo,
    required this.carregar,
    required this.onTap,
    this.tamanho = 72,
    super.key,
  });

  final int idAnexo;
  final Future<Uint8List?> Function(int idAnexo) carregar;
  final Future<void> Function(Uint8List bytes) onTap;
  final double tamanho;

  @override
  State<ChamadoAnexoMiniatura> createState() => _ChamadoAnexoMiniaturaState();
}

class _ChamadoAnexoMiniaturaState extends State<ChamadoAnexoMiniatura> {
  late Future<Uint8List?> _bytes;

  @override
  void initState() {
    super.initState();
    _bytes = widget.carregar(widget.idAnexo);
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Uint8List?>(
      future: _bytes,
      builder: (context, snap) {
        final data = snap.data;
        return Material(
          color: Colors.grey.shade200,
          borderRadius: BorderRadius.circular(8),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: data == null
                ? null
                : () => widget.onTap(data),
            child: SizedBox(
              width: widget.tamanho,
              height: widget.tamanho,
              child: data != null
                  ? Image.memory(data, fit: BoxFit.cover)
                  : const Center(
                      child: SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ),
            ),
          ),
        );
      },
    );
  }
}
