import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../firebase_options.dart';
import 'push_payload.dart';

const _prefsKeyBannerPendingRevision = 'banner_sync_pending_revision';
const _prefsKeyBannerPendingCondo = 'banner_sync_pending_condo';

@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  if (!isBannerSyncSilentPayload(message.data)) return;

  final sync = BannerSyncPushPayload.fromData(message.data);
  if (sync == null) return;

  final prefs = await SharedPreferences.getInstance();
  final atual = prefs.getInt(_prefsKeyBannerPendingRevision) ?? 0;
  if (sync.revision > atual) {
    await prefs.setInt(_prefsKeyBannerPendingRevision, sync.revision);
    await prefs.setInt(_prefsKeyBannerPendingCondo, sync.idCondominio);
  }
}

Future<void> aplicarBannerSyncPendenteBackground(SharedPreferences prefs) {
  return prefs.remove(_prefsKeyBannerPendingRevision);
}

int? lerBannerSyncRevisionPendente(SharedPreferences prefs) =>
    prefs.getInt(_prefsKeyBannerPendingRevision);

int? lerBannerSyncCondoPendente(SharedPreferences prefs) =>
    prefs.getInt(_prefsKeyBannerPendingCondo);