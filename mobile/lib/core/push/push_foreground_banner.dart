import 'push_payload.dart';

class PushForegroundBanner {
  const PushForegroundBanner({
    required this.texto,
    this.payload,
  });

  final String texto;
  final EncomendaPushPayload? payload;
}