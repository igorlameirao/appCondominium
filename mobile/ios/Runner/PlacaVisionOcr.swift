import Flutter
import UIKit
import Vision

final class PlacaVisionOcr {
  private static let channelName = "br.com.appcondominium.mobile/placa_ocr"
  private static var busy = false

  static func register(with messenger: FlutterBinaryMessenger) {
    let channel = FlutterMethodChannel(name: channelName, binaryMessenger: messenger)
    channel.setMethodCallHandler { call, result in
      switch call.method {
      case "recognizeJpegDiag":
        guard
          let args = call.arguments as? [String: Any],
          let typed = args["bytes"] as? FlutterStandardTypedData
        else {
          result([
            "bitmapDecoded": false,
            "errorCode": "bad_args",
            "lines": [String](),
          ])
          return
        }
        if busy {
          result([
            "busyBlocked": true,
            "jpegBytes": typed.data.count,
          ])
          return
        }
        busy = true
        let rot = (args["rotation"] as? Int) ?? 0
        let data = typed.data
        DispatchQueue.global(qos: .userInitiated).async {
          defer { busy = false }
          guard let uiImage = UIImage(data: data), let cgImage = uiImage.cgImage else {
            DispatchQueue.main.async {
              result([
                "bitmapDecoded": false,
                "jpegBytes": data.count,
                "rotationSent": rot,
                "lines": [String](),
              ])
            }
            return
          }
          let w = cgImage.width
          let h = cgImage.height
          let request = VNRecognizeTextRequest()
          request.recognitionLevel = .accurate
          request.usesLanguageCorrection = false
          request.recognitionLanguages = ["pt-BR", "en-US"]
          let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
          do {
            try handler.perform([request])
            let linhas = (request.results ?? [])
              .compactMap { $0.topCandidates(1).first?.string }
              .filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            let full = linhas.joined(separator: "\n")
            DispatchQueue.main.async {
              result([
                "bitmapDecoded": true,
                "bitmapWidth": w,
                "bitmapHeight": h,
                "jpegBytes": data.count,
                "rotationSent": rot,
                "fullText": full,
                "lines": linhas,
                "lineCount": linhas.count,
              ])
            }
          } catch {
            DispatchQueue.main.async {
              result([
                "bitmapDecoded": true,
                "bitmapWidth": w,
                "bitmapHeight": h,
                "errorCode": "ocr_failed",
                "errorMessage": error.localizedDescription,
                "errorDetail": String(describing: error),
                "lines": [String](),
              ])
            }
          }
        }
      case "recognizeJpeg":
        guard !busy else {
          result(nil)
          return
        }
        guard
          let args = call.arguments as? [String: Any],
          let typed = args["bytes"] as? FlutterStandardTypedData
        else {
          result(FlutterError(code: "bad_args", message: "bytes ausentes", details: nil))
          return
        }
        busy = true
        let data = typed.data
        DispatchQueue.global(qos: .userInitiated).async {
          defer { busy = false }
          guard let uiImage = UIImage(data: data), let cgImage = uiImage.cgImage else {
            DispatchQueue.main.async { result([]) }
            return
          }
          let request = VNRecognizeTextRequest()
          request.recognitionLevel = .accurate
          request.usesLanguageCorrection = false
          request.recognitionLanguages = ["pt-BR", "en-US"]
          let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
          do {
            try handler.perform([request])
            let linhas = (request.results ?? [])
              .compactMap { $0.topCandidates(1).first?.string }
              .filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            DispatchQueue.main.async { result(linhas) }
          } catch {
            DispatchQueue.main.async {
              result(FlutterError(code: "ocr_failed", message: error.localizedDescription, details: nil))
            }
          }
        }
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }
}