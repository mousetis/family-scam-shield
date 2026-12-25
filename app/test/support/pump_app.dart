import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:scam_shield/core/providers.dart';
import 'package:scam_shield/core/router.dart';
import 'package:scam_shield/core/theme/app_theme.dart';
import 'package:scam_shield/core/tts/tts_service.dart';
import 'package:scam_shield/l10n/generated/app_localizations.dart';
import 'package:scam_shield/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fake_api_client.dart';
import 'fake_tts.dart';

class AppHarness {
  AppHarness(this.api, this.tts, this.prefs);

  final FakeApiClient api;
  final FakeTtsEngine tts;
  final SharedPreferences prefs;
}

/// Dựng toàn bộ app với ApiClient và bộ đọc giả (không mạng, không plugin thật).
Future<AppHarness> pumpScamShield(
  WidgetTester tester, {
  bool privacySeen = true,
  FakeApiClient? api,
  FakeTtsEngine? tts,
}) async {
  SharedPreferences.setMockInitialValues(<String, Object>{
    if (privacySeen) privacyNoticeSeenKey: true,
  });
  final SharedPreferences prefs = await SharedPreferences.getInstance();
  final FakeApiClient fakeApi = api ?? FakeApiClient();
  final FakeTtsEngine fakeTts = tts ?? FakeTtsEngine();
  await tester.pumpWidget(
    ProviderScope(
      overrides: <Override>[
        sharedPreferencesProvider.overrideWithValue(prefs),
        apiClientProvider.overrideWithValue(fakeApi),
        ttsServiceProvider.overrideWithValue(TtsService(fakeTts)),
      ],
      child: const ScamShieldApp(),
    ),
  );
  await tester.pumpAndSettle();
  return AppHarness(fakeApi, fakeTts, prefs);
}

/// Bọc một widget riêng lẻ trong MaterialApp có theme và tiếng Việt như app thật.
Widget wrapForTest(Widget child) => MaterialApp(
  theme: buildAppTheme(),
  locale: const Locale('vi'),
  localizationsDelegates: AppLocalizations.localizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  home: child,
);
