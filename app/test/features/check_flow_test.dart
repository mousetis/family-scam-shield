import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:scam_shield/core/api/api_client.dart';
import 'package:scam_shield/core/api/models.dart';
import 'package:scam_shield/core/router.dart';
import 'package:scam_shield/core/theme/app_theme.dart';
import 'package:scam_shield/features/result/risk_card.dart';

import '../support/fake_api_client.dart';
import '../support/fake_tts.dart';
import '../support/pump_app.dart';

/// T047: luồng US1 với ApiClient giả (contracts/app-screens.md M0–M5).
const String scamText = 'Vietcombank: vui long cung cap ma OTP de mo khoa.';

Future<void> submit(WidgetTester tester, [String text = scamText]) async {
  await tester.enterText(find.byType(TextField), text);
  await tapVisible(tester, find.widgetWithText(FilledButton, 'Kiểm tra'));
  await tester.pumpAndSettle();
}

/// Cuộn tới nút rồi bấm, như người dùng thật.
Future<void> tapVisible(WidgetTester tester, Finder finder) async {
  // Đợi cuộn tự động (hiện con trỏ nhập chữ) xong rồi mới cuộn tới nút.
  await tester.pumpAndSettle();
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
}

Color? cardColor(WidgetTester tester) => tester
    .widget<Material>(
      find
          .descendant(
            of: find.byType(RiskCard),
            matching: find.byType(Material),
          )
          .first,
    )
    .color;

void main() {
  group('M4 result levels (text + icon + colour)', () {
    final Map<RiskLevel, (String, IconData, Color)> expected =
        <RiskLevel, (String, IconData, Color)>{
          RiskLevel.danger: (
            'NGUY HIỂM',
            RiskCard.iconFor(RiskLevel.danger),
            RiskPalette.danger.background,
          ),
          RiskLevel.suspicious: (
            'ĐÁNG NGỜ',
            RiskCard.iconFor(RiskLevel.suspicious),
            RiskPalette.suspicious.background,
          ),
          RiskLevel.noSign: (
            'CHƯA THẤY DẤU HIỆU',
            RiskCard.iconFor(RiskLevel.noSign),
            RiskPalette.noSign.background,
          ),
        };

    for (final MapEntry<RiskLevel, (String, IconData, Color)> e
        in expected.entries) {
      testWidgets(e.key.wire, (WidgetTester tester) async {
        final AppHarness h = await pumpScamShield(tester);
        h.api.next = () => ApiSuccess<CheckResult>(okResult(e.key));
        await submit(tester);
        final (String label, IconData icon, Color color) = e.value;
        expect(find.text(label), findsOneWidget);
        expect(
          find.descendant(
            of: find.byType(RiskCard),
            matching: find.byIcon(icon),
          ),
          findsOneWidget,
        );
        expect(cardColor(tester), color);
        expect(find.text('Vì sao?'), findsOneWidget);
        expect(find.text('Lý do thứ nhất.'), findsOneWidget);
        expect(find.text('Bạn nên làm gì?'), findsOneWidget);
        expect(find.text('Không chuyển tiền.'), findsOneWidget);
        expect(find.text('Đọc to'), findsOneWidget);
        expect(find.text('Kiểm tra tin khác'), findsOneWidget);
      });
    }
  });

  test('no level uses a tick or a shield icon (Hiến pháp Nguyên tắc I)', () {
    for (final RiskLevel level in RiskLevel.values) {
      final IconData icon = RiskCard.iconFor(level);
      for (final IconData banned in <IconData>[
        Icons.check,
        Icons.check_circle,
        Icons.check_circle_outline,
        Icons.done,
        Icons.verified,
        Icons.verified_user,
        Icons.shield,
        Icons.security,
      ]) {
        expect(icon, isNot(banned));
      }
    }
  });

  testWidgets('no_sign always shows the caution box', (
    WidgetTester tester,
  ) async {
    final AppHarness h = await pumpScamShield(tester);
    h.api.next = () => ApiSuccess<CheckResult>(okResult(RiskLevel.noSign));
    await submit(tester, 'Tối nay về ăn cơm nhé con');
    expect(find.text(cautionText), findsOneWidget);
  });

  testWidgets('danger has no caution box', (WidgetTester tester) async {
    await pumpScamShield(tester);
    await submit(tester);
    expect(find.text(cautionText), findsNothing);
  });

  testWidgets('basic mode shows its label', (WidgetTester tester) async {
    final AppHarness h = await pumpScamShield(tester);
    h.api.next = () => ApiSuccess<CheckResult>(
      okResult(RiskLevel.suspicious, mode: CheckMode.basic),
    );
    await submit(tester);
    expect(find.text('Kết quả kiểm tra cơ bản'), findsOneWidget);
  });

  testWidgets('full mode has no basic label', (WidgetTester tester) async {
    await pumpScamShield(tester);
    await submit(tester);
    expect(find.text('Kết quả kiểm tra cơ bản'), findsNothing);
  });

  group('M1 input', () {
    testWidgets('shows the title, the hint and one primary button', (
      WidgetTester tester,
    ) async {
      await pumpScamShield(tester);
      expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);
      expect(find.text('Dán tin nhắn cần kiểm tra vào đây'), findsOneWidget);
      expect(find.byType(FilledButton), findsOneWidget);
      // Nút chọn ảnh tạm ẩn cho đến US2.
      expect(find.text('Chọn ảnh chụp màn hình'), findsNothing);
    });

    testWidgets('empty input shows a reminder and does not call the API', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      await submit(tester, '   ');
      expect(
        find.text('Bạn hãy dán tin nhắn cần kiểm tra vào ô trên'),
        findsOneWidget,
      );
      expect(h.api.requests, isEmpty);
    });

    testWidgets('too long input shows a message and does not call the API', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      await submit(tester, 'a' * 5001);
      expect(
        find.text(
          'Tin quá dài. Bạn hãy chỉ dán phần tin nhắn đáng ngờ (tối đa 5.000 chữ).',
        ),
        findsOneWidget,
      );
      expect(h.api.requests, isEmpty);
    });

    testWidgets('a server rejection is shown under the input', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () => ApiSuccess<CheckResult>(
        rejectedResult('Bạn hãy dán tin nhắn cần kiểm tra vào ô trên.'),
      );
      await submit(tester);
      expect(
        find.text('Bạn hãy dán tin nhắn cần kiểm tra vào ô trên.'),
        findsOneWidget,
      );
      expect(find.byType(RiskCard), findsNothing);
    });
  });

  testWidgets('main flow needs at most 3 taps (FR-021)', (
    WidgetTester tester,
  ) async {
    await pumpScamShield(tester);
    int taps = 0;
    await tester.enterText(
      find.byType(TextField),
      scamText,
    ); // dán, không phải bấm
    await tapVisible(tester, find.widgetWithText(FilledButton, 'Kiểm tra'));
    taps++;
    await tester.pumpAndSettle();
    expect(find.byType(RiskCard), findsOneWidget);
    expect(taps, lessThanOrEqualTo(3));
  });

  testWidgets('"Kiểm tra tin khác" clears the input and the result', (
    WidgetTester tester,
  ) async {
    await pumpScamShield(tester);
    await submit(tester);
    await tapVisible(tester, find.text('Kiểm tra tin khác'));
    await tester.pumpAndSettle();
    expect(find.byType(RiskCard), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      '',
    );
  });

  testWidgets('system back on the result also clears everything (FR-024)', (
    WidgetTester tester,
  ) async {
    await pumpScamShield(tester);
    await submit(tester);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.byType(RiskCard), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      '',
    );
  });

  testWidgets('M3 shows progress and "Huỷ" returns to the input', (
    WidgetTester tester,
  ) async {
    final AppHarness h = await pumpScamShield(tester);
    h.api.hold = Completer<void>();
    await tester.enterText(find.byType(TextField), scamText);
    await tapVisible(tester, find.widgetWithText(FilledButton, 'Kiểm tra'));
    await tester.pump();
    expect(find.text('Đang kiểm tra, bạn chờ một chút…'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsOneWidget);

    await tester.tap(find.text('Huỷ'));
    await tester.pumpAndSettle();
    expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      scamText,
    );
  });

  group('M5 unavailable', () {
    testWidgets('server unavailable: no level, caution, retry works', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () => ApiSuccess<CheckResult>(unavailableResult());
      await submit(tester);
      expect(find.text('CHƯA THỂ KIỂM TRA LÚC NÀY'), findsOneWidget);
      expect(find.byType(RiskCard), findsNothing);
      expect(find.text(cautionText), findsOneWidget);

      h.api.next = () => ApiSuccess<CheckResult>(okResult(RiskLevel.danger));
      await tapVisible(tester, find.text('Thử lại'));
      await tester.pumpAndSettle();
      expect(h.api.requests, hasLength(2));
      expect(find.text('NGUY HIỂM'), findsOneWidget);
    });

    testWidgets('offline shows the network message (FR-015)', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () =>
          const ApiUnavailable<CheckResult>(UnavailableReason.offline);
      await submit(tester);
      expect(
        find.text(
          'Điện thoại đang không có mạng. Bạn hãy kết nối mạng rồi thử lại.',
        ),
        findsOneWidget,
      );
      expect(find.text(cautionText), findsOneWidget);
      expect(find.text('Thử lại'), findsOneWidget);
    });

    testWidgets('timeout shows the generic message', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () =>
          const ApiUnavailable<CheckResult>(UnavailableReason.timeout);
      await submit(tester);
      expect(
        find.text('Chưa thể kiểm tra lúc này. Bạn hãy thử lại sau ít phút.'),
        findsOneWidget,
      );
    });

    testWidgets('no full checks left: inconclusive message, no retry button', (
      WidgetTester tester,
    ) async {
      const String inconclusive =
          'Kiểm tra cơ bản chưa thấy dấu hiệu rõ ràng, nhưng chưa thể kết luận. '
          'Lượt kiểm tra đầy đủ mới có lúc 0 giờ.';
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () => ApiSuccess<CheckResult>(
        unavailableResult(message: inconclusive, remaining: 0),
      );
      await submit(tester);
      expect(find.text(inconclusive), findsOneWidget);
      expect(find.text('Thử lại'), findsNothing);
      expect(find.text('Kiểm tra tin khác'), findsOneWidget);
    });
  });

  group('Đọc to (FR-017)', () {
    testWidgets('reads level, reasons, actions, then caution; toggles label', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester);
      h.api.next = () => ApiSuccess<CheckResult>(okResult(RiskLevel.noSign));
      await submit(tester);
      await tapVisible(tester, find.text('Đọc to'));
      await tester.pump();
      expect(h.tts.spoken.first, contains('CHƯA THẤY DẤU HIỆU'));
      expect(find.text('Dừng đọc'), findsOneWidget);

      for (
        int i = 0;
        i < 10 && find.text('Dừng đọc').evaluate().isNotEmpty;
        i++
      ) {
        h.tts.finishCurrent();
        await tester.pump();
      }
      expect(h.tts.spoken.join(' '), contains('Lý do thứ nhất.'));
      expect(h.tts.spoken.join(' '), contains('Không chuyển tiền.'));
      expect(h.tts.spoken.last, cautionText);
      expect(find.text('Đọc to'), findsOneWidget);
    });

    testWidgets('pressing "Dừng đọc" stops', (WidgetTester tester) async {
      final AppHarness h = await pumpScamShield(tester);
      await submit(tester);
      await tapVisible(tester, find.text('Đọc to'));
      await tester.pump();
      await tapVisible(tester, find.text('Dừng đọc'));
      await tester.pumpAndSettle();
      expect(h.tts.calls, contains('stop'));
      expect(find.text('Đọc to'), findsOneWidget);
    });

    testWidgets('missing Vietnamese voice shows how to install one', (
      WidgetTester tester,
    ) async {
      await pumpScamShield(
        tester,
        tts: FakeTtsEngine(vietnameseAvailable: false),
      );
      await submit(tester);
      await tapVisible(tester, find.text('Đọc to'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('chưa có giọng đọc tiếng Việt'),
        findsOneWidget,
      );
    });
  });

  group('M0 privacy notice (FR-025)', () {
    testWidgets('first launch shows the notice with the retention days', (
      WidgetTester tester,
    ) async {
      await pumpScamShield(tester, privacySeen: false);
      expect(find.text('Trước khi bắt đầu'), findsOneWidget);
      expect(find.textContaining('tối đa 30 ngày'), findsOneWidget);
      expect(find.byType(FilledButton), findsOneWidget);
    });

    testWidgets('"Tôi hiểu" saves the flag and opens M1', (
      WidgetTester tester,
    ) async {
      final AppHarness h = await pumpScamShield(tester, privacySeen: false);
      await tapVisible(tester, find.text('Tôi hiểu'));
      await tester.pumpAndSettle();
      expect(h.prefs.getBool(privacyNoticeSeenKey), isTrue);
      expect(find.text('Kiểm tra tin nhắn lạ'), findsOneWidget);
      expect(find.byType(BackButton), findsNothing);
    });
  });
}
