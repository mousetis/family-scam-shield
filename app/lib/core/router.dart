import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../features/check/check_screen.dart';
import '../features/onboarding/privacy_notice_screen.dart';
import 'providers.dart';

/// Router tối giản: M0 thông báo riêng tư → luồng kiểm tra (M1/M3/M4/M5 trên một route).
abstract final class AppRoutes {
  static const String onboarding = '/onboarding';
  static const String check = '/check';
}

/// Cờ đã xem thông báo riêng tư lần đầu (FR-025).
const String privacyNoticeSeenKey = 'privacy_notice_seen';

String initialRouteFor(SharedPreferences prefs) =>
    prefs.getBool(privacyNoticeSeenKey) ?? false
    ? AppRoutes.check
    : AppRoutes.onboarding;

/// Chỉ dựng đúng một màn hình đầu, không đẩy thêm '/' như mặc định của Navigator.
List<Route<dynamic>> onGenerateInitialRoutes(String initialRoute) =>
    <Route<dynamic>>[onGenerateRoute(RouteSettings(name: initialRoute))];

Route<dynamic> onGenerateRoute(RouteSettings settings) {
  final WidgetBuilder builder = switch (settings.name) {
    AppRoutes.onboarding => (BuildContext context) => Consumer(
      builder: (BuildContext context, WidgetRef ref, _) => PrivacyNoticeScreen(
        onAccepted: () async {
          final NavigatorState nav = Navigator.of(context);
          await ref
              .read(sharedPreferencesProvider)
              .setBool(privacyNoticeSeenKey, true);
          await nav.pushReplacementNamed(AppRoutes.check);
        },
      ),
    ),
    // Mặc định và đường dẫn lạ: về luồng kiểm tra.
    _ => (BuildContext context) => const CheckFlowScreen(),
  };
  return MaterialPageRoute<void>(builder: builder, settings: settings);
}
