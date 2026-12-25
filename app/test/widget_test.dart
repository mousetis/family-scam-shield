import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:scam_shield/core/providers.dart';
import 'package:scam_shield/core/router.dart';
import 'package:scam_shield/main.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'support/pump_app.dart';

Future<void> pumpApp(
  WidgetTester tester,
  Map<String, Object> prefsValues,
) async {
  SharedPreferences.setMockInitialValues(prefsValues);
  final SharedPreferences prefs = await SharedPreferences.getInstance();
  await tester.pumpWidget(
    ProviderScope(
      overrides: <Override>[sharedPreferencesProvider.overrideWithValue(prefs)],
      child: const ScamShieldApp(),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('first launch opens the privacy notice in Vietnamese', (
    WidgetTester tester,
  ) async {
    await pumpApp(tester, <String, Object>{});
    expect(find.text('Trước khi bắt đầu'), findsOneWidget);
    expect(find.text('Tôi hiểu'), findsOneWidget);
    // Chỉ một màn hình trong ngăn xếp: không có nút quay lại.
    expect(find.byType(BackButton), findsNothing);
  });

  testWidgets('later launches open the check screen', (
    WidgetTester tester,
  ) async {
    await pumpApp(tester, <String, Object>{privacyNoticeSeenKey: true});
    expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);
    expect(find.byType(BackButton), findsNothing);
  });

  testWidgets('navigates onboarding → check → result → check', (
    WidgetTester tester,
  ) async {
    await pumpScamShield(tester, privacySeen: false);
    await tester.tap(find.text('Tôi hiểu'));
    await tester.pumpAndSettle();
    expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Tin nhắn lạ');
    await tester.tap(find.widgetWithText(FilledButton, 'Kiểm tra'));
    await tester.pumpAndSettle();
    final Finder another = find.text('Kiểm tra tin khác');
    expect(another, findsOneWidget);

    await tester.ensureVisible(another);
    await tester.pump();
    await tester.tap(another);
    await tester.pumpAndSettle();
    expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);
  });

  testWidgets('uses the Vietnamese locale and the senior-friendly theme', (
    WidgetTester tester,
  ) async {
    await pumpApp(tester, <String, Object>{privacyNoticeSeenKey: true});
    final BuildContext context = tester.element(
      find.text('Kiểm tra tin nhắn lạ'),
    );
    expect(Localizations.localeOf(context), const Locale('vi'));
    expect(Theme.of(context).textTheme.bodyLarge?.fontSize, 20);
  });

  test(
    'apiClientProvider builds a client from the overridden preferences',
    () async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      final ProviderContainer container = ProviderContainer(
        overrides: <Override>[
          sharedPreferencesProvider.overrideWithValue(prefs),
        ],
      );
      addTearDown(container.dispose);
      expect(container.read(apiClientProvider), isNotNull);
      final String id = await container
          .read(installIdServiceProvider)
          .getOrCreate();
      expect(id, hasLength(36));
    },
  );
}
