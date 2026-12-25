import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:scam_shield/core/api/api_client.dart';
import 'package:scam_shield/core/api/models.dart';
import 'package:scam_shield/features/onboarding/privacy_notice_screen.dart';
import 'package:scam_shield/features/result/risk_card.dart';
import 'package:scam_shield/features/result/unavailable_screen.dart';

import 'support/fake_api_client.dart';
import 'support/pump_app.dart';

/// T048: khả năng tiếp cận cho M0, M1, M3, M4 (ba mức và nhãn `basic`), M5 (cả biến thể hết
/// lượt) theo Hiến pháp Nguyên tắc III và FR-020.
typedef Scenario = Future<void> Function(WidgetTester tester);

const String longScam =
    'Vietcombank thông báo: tài khoản của quý khách đã bị tạm khoá do đăng nhập lạ. '
    'Vui lòng cung cấp mã OTP để mở khoá trong vòng 24 giờ.';

Future<void> tapCheck(WidgetTester tester) async {
  final Finder button = find.widgetWithText(FilledButton, 'Kiểm tra');
  // Đợi cuộn tự động (hiện con trỏ nhập chữ) xong rồi mới cuộn tới nút.
  await tester.pumpAndSettle();
  await tester.ensureVisible(button);
  await tester.pumpAndSettle();
  await tester.tap(button);
}

Future<void> openResult(
  WidgetTester tester,
  ApiOutcome<CheckResult> outcome,
) async {
  final AppHarness h = await pumpScamShield(tester);
  h.api.next = () => outcome;
  await tester.enterText(find.byType(TextField), longScam);
  await tapCheck(tester);
  await tester.pumpAndSettle();
  // Bảo đảm đã thật sự tới M4/M5, không kiểm tra nhầm M1.
  expect(
    find.byType(RiskCard).evaluate().length +
        find.byType(UnavailableScreen).evaluate().length,
    1,
  );
}

CheckResult longResult(RiskLevel level, {CheckMode mode = CheckMode.full}) =>
    CheckResult(
      status: CheckStatus.ok,
      level: level,
      mode: mode,
      reasons: <String>[
        'Tin nhắn giả danh ngân hàng và nói tài khoản của bạn bị khoá để bạn lo lắng.',
        'Tin nhắn đòi bạn đưa mã OTP. Ngân hàng thật không bao giờ hỏi mã này.',
        'Tin nhắn hối thúc bạn làm trong 24 giờ để bạn không kịp hỏi ai.',
      ],
      actions: <String>[
        'Không đưa mã OTP hay mật khẩu cho bất kỳ ai, kể cả người xưng là nhân viên ngân hàng.',
        'Gọi số tổng đài in trên thẻ ngân hàng để hỏi lại, không gọi số trong tin nhắn.',
        'Hỏi người thân trước khi làm gì.',
      ],
      caution: level == RiskLevel.noSign ? cautionText : null,
      quota: quota(),
    );

final Map<String, Scenario> scenarios = <String, Scenario>{
  'M0 privacy notice': (WidgetTester tester) async {
    await pumpScamShield(tester, privacySeen: false);
  },
  'M1 input': (WidgetTester tester) async {
    await pumpScamShield(tester);
  },
  'M1 input with an error': (WidgetTester tester) async {
    await pumpScamShield(tester);
    await tapCheck(tester);
    await tester.pumpAndSettle();
    expect(
      find.text('Bạn hãy dán tin nhắn cần kiểm tra vào ô trên'),
      findsOneWidget,
    );
  },
  'M3 checking': (WidgetTester tester) async {
    final AppHarness h = await pumpScamShield(tester);
    h.api.hold = Completer<void>();
    await tester.enterText(find.byType(TextField), longScam);
    await tapCheck(tester);
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.text('Huỷ'), findsOneWidget);
  },
  'M4 danger': (WidgetTester tester) =>
      openResult(tester, ApiSuccess<CheckResult>(longResult(RiskLevel.danger))),
  'M4 suspicious': (WidgetTester tester) => openResult(
    tester,
    ApiSuccess<CheckResult>(longResult(RiskLevel.suspicious)),
  ),
  'M4 no_sign': (WidgetTester tester) =>
      openResult(tester, ApiSuccess<CheckResult>(longResult(RiskLevel.noSign))),
  'M4 basic': (WidgetTester tester) => openResult(
    tester,
    ApiSuccess<CheckResult>(
      longResult(RiskLevel.danger, mode: CheckMode.basic),
    ),
  ),
  'M5 unavailable': (WidgetTester tester) => openResult(
    tester,
    const ApiUnavailable<CheckResult>(UnavailableReason.offline),
  ),
  'M5 no full checks left': (WidgetTester tester) => openResult(
    tester,
    ApiSuccess<CheckResult>(
      unavailableResult(
        message:
            'Kiểm tra cơ bản chưa thấy dấu hiệu rõ ràng, nhưng chưa thể kết luận. '
            'Lượt kiểm tra đầy đủ mới có lúc 0 giờ.',
        remaining: 0,
      ),
    ),
  ),
};

/// Điện thoại Android nhỏ phổ biến: 360 × 640 dp.
void useSmallPhone(WidgetTester tester) {
  tester.view.physicalSize = const Size(1080, 1920);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
}

void main() {
  for (final MapEntry<String, Scenario> s in scenarios.entries) {
    group(s.key, () {
      testWidgets('meets tap-target, label and contrast guidelines', (
        WidgetTester tester,
      ) async {
        useSmallPhone(tester);
        final SemanticsHandle semantics = tester.ensureSemantics();
        await s.value(tester);
        await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
        await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
        await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
        await expectLater(tester, meetsGuideline(textContrastGuideline));
        semantics.dispose();
      });

      testWidgets('text scale ×2 does not overflow', (
        WidgetTester tester,
      ) async {
        useSmallPhone(tester);
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        await s.value(tester);
        // Lỗi tràn bố cục (RenderFlex overflowed) được báo thành exception.
        expect(tester.takeException(), isNull);
      });
    });
  }

  testWidgets('M0 uses the zero-retention wording when days = 0', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      wrapForTest(PrivacyNoticeScreen(retentionDays: 0, onAccepted: () {})),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('cũng không lưu lại'), findsOneWidget);
    expect(find.textContaining('tối đa'), findsNothing);
  });
}
