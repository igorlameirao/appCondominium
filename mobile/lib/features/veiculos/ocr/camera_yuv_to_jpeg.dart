import 'dart:typed_data';

import 'package:camera/camera.dart';
import 'package:image/image.dart' as img;

/// Converte frame da câmera em JPEG em memória (sem gravar ficheiro).
/// [rotationDegrees] aplica rotação no bitmap antes do JPEG (ML Kit com rotação 0).
Future<Uint8List?> cameraImageToJpeg(
  CameraImage image, {
  int rotationDegrees = 0,
  int quality = 80,
}) async {
  var converted = cameraImageToRgb(image);
  if (converted == null) return null;
  if (rotationDegrees != 0) {
    converted = img.copyRotate(converted, angle: rotationDegrees);
  }
  return Uint8List.fromList(img.encodeJpg(converted, quality: quality));
}

/// RGB a partir do buffer da câmera (YUV420/NV21 no Android, BGRA no iOS).
img.Image? cameraImageToRgb(CameraImage image) {
  switch (image.format.group) {
    case ImageFormatGroup.yuv420:
      return _yuv420ToImage(image);
    case ImageFormatGroup.nv21:
      return _nv21ToImage(image);
    case ImageFormatGroup.bgra8888:
      return _bgra8888ToImage(image);
    default:
      return null;
  }
}

img.Image? _bgra8888ToImage(CameraImage image) {
  if (image.planes.isEmpty) return null;
  final plane = image.planes[0];
  return img.Image.fromBytes(
    width: image.width,
    height: image.height,
    bytes: plane.bytes.buffer,
    bytesOffset: plane.bytes.offsetInBytes,
    rowStride: plane.bytesPerRow,
    order: img.ChannelOrder.bgra,
  );
}

img.Image? _nv21ToImage(CameraImage image) {
  if (image.planes.length < 2) return null;
  final width = image.width;
  final height = image.height;
  final yPlane = image.planes[0];
  final vuPlane = image.planes[1];
  final out = img.Image(width: width, height: height);
  final yRowStride = yPlane.bytesPerRow;

  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      final yIndex = y * yRowStride + x;
      if (yIndex >= yPlane.bytes.length) continue;
      final uvIndex = (y ~/ 2) * vuPlane.bytesPerRow + (x ~/ 2) * 2;
      if (uvIndex + 1 >= vuPlane.bytes.length) continue;
      final yVal = yPlane.bytes[yIndex];
      final vVal = vuPlane.bytes[uvIndex];
      final uVal = vuPlane.bytes[uvIndex + 1];
      _setPixelYuv(out, x, y, yVal, uVal, vVal);
    }
  }
  return out;
}

img.Image? _yuv420ToImage(CameraImage image) {
  if (image.planes.isEmpty) return null;
  if (image.planes.length == 2) {
    return _nv21ToImage(image);
  }
  if (image.planes.length < 3) return null;

  final width = image.width;
  final height = image.height;
  final yPlane = image.planes[0];
  final uPlane = image.planes[1];
  final vPlane = image.planes[2];

  final yRowStride = yPlane.bytesPerRow;
  final uvRowStride = uPlane.bytesPerRow;
  final uvPixelStride = uPlane.bytesPerPixel ?? 1;
  final chromaInterleaved = uvPixelStride == 2;

  final out = img.Image(width: width, height: height);

  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      final yIndex = y * yRowStride + x;
      if (yIndex >= yPlane.bytes.length) continue;

      final uvIndex = uvRowStride * (y ~/ 2) + (x ~/ 2) * uvPixelStride;
      if (uvIndex >= uPlane.bytes.length) continue;

      final yVal = yPlane.bytes[yIndex];
      late int uVal;
      late int vVal;

      if (chromaInterleaved) {
        if (uvIndex + 1 >= uPlane.bytes.length) continue;
        uVal = uPlane.bytes[uvIndex];
        vVal = uPlane.bytes[uvIndex + 1];
      } else {
        if (uvIndex >= vPlane.bytes.length) continue;
        uVal = uPlane.bytes[uvIndex];
        vVal = vPlane.bytes[uvIndex];
      }

      _setPixelYuv(out, x, y, yVal, uVal, vVal);
    }
  }
  return out;
}

void _setPixelYuv(
  img.Image out,
  int x,
  int y,
  int yVal,
  int uVal,
  int vVal,
) {
  final r = (yVal + 1.402 * (vVal - 128)).round().clamp(0, 255);
  final g = (yVal - 0.344136 * (uVal - 128) - 0.714136 * (vVal - 128))
      .round()
      .clamp(0, 255);
  final b = (yVal + 1.772 * (uVal - 128)).round().clamp(0, 255);
  out.setPixelRgb(x, y, r, g, b);
}