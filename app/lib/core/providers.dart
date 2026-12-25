import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api/api_client.dart';
import 'install_id.dart';
import 'tts/tts_service.dart';

/// Được ghi đè trong `main()` sau khi `SharedPreferences.getInstance()` xong.
final Provider<SharedPreferences> sharedPreferencesProvider =
    Provider<SharedPreferences>(
      (Ref ref) => throw UnimplementedError(
        'sharedPreferencesProvider must be overridden in main()',
      ),
    );

final Provider<InstallIdService> installIdServiceProvider =
    Provider<InstallIdService>(
      (Ref ref) => InstallIdService(ref.watch(sharedPreferencesProvider)),
    );

final Provider<ApiClient> apiClientProvider = Provider<ApiClient>((Ref ref) {
  final InstallIdService installIds = ref.watch(installIdServiceProvider);
  final ApiClient client = ApiClient(
    baseUrl: ApiClient.baseUrlFromEnvironment,
    installId: installIds.getOrCreate,
  );
  ref.onDispose(client.close);
  return client;
});

/// Bộ đọc to tiếng Việt (FR-017); test ghi đè bằng bộ đọc giả.
final Provider<TtsService> ttsServiceProvider = Provider<TtsService>((Ref ref) {
  final TtsService tts = TtsService(FlutterTtsEngine());
  ref.onDispose(tts.dispose);
  return tts;
});
