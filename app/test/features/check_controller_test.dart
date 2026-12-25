import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:scam_shield/core/api/api_client.dart';
import 'package:scam_shield/core/api/models.dart';
import 'package:scam_shield/core/providers.dart';
import 'package:scam_shield/features/check/check_controller.dart';

import '../support/fake_api_client.dart';

void main() {
  late FakeApiClient api;
  late ProviderContainer container;
  late ProviderSubscription<CheckState> sub;

  setUp(() {
    api = FakeApiClient();
    container = ProviderContainer(
      overrides: <Override>[apiClientProvider.overrideWithValue(api)],
    );
    // Giữ provider sống như khi màn hình đang mở.
    sub = container.listen(checkControllerProvider, (_, _) {});
  });

  tearDown(() => container.dispose());

  CheckController controller() =>
      container.read(checkControllerProvider.notifier);
  CheckState state() => container.read(checkControllerProvider);

  test('starts empty, in the editing phase', () {
    expect(state().text, isEmpty);
    expect(state().phase, CheckPhase.editing);
    expect(state().result, isNull);
  });

  group(
    'blocks invalid input before sending (data-model.md CheckRequest.text)',
    () {
      for (final String text in <String>['', '   \n\t ']) {
        test('empty: "${text.replaceAll('\n', r'\n')}"', () async {
          controller().updateText(text);
          await controller().submit();
          expect(state().inputProblem, InputProblem.empty);
          expect(state().phase, CheckPhase.editing);
          expect(api.requests, isEmpty);
        });
      }

      test('over 5,000 characters', () async {
        controller().updateText('a' * 5001);
        await controller().submit();
        expect(state().inputProblem, InputProblem.tooLong);
        expect(api.requests, isEmpty);
      });

      test('exactly 5,000 characters after trimming is sent', () async {
        controller().updateText('  ${'a' * 5000}  ');
        await controller().submit();
        expect(api.requests.single.text, 'a' * 5000);
      });

      test('typing again clears the problem', () async {
        await controller().submit();
        controller().updateText('x');
        expect(state().inputProblem, isNull);
      });
    },
  );

  test('shows the checking phase, then the result', () async {
    api.hold = Completer<void>();
    controller().updateText('  Tin nhắn lạ  ');
    final Future<void> run = controller().submit();
    expect(state().phase, CheckPhase.checking);

    api.hold!.complete();
    await run;
    expect(state().phase, CheckPhase.result);
    expect(state().result?.level, RiskLevel.danger);
    expect(api.requests.single.text, 'Tin nhắn lạ');
    expect(api.requests.single.inputType, InputType.text);
  });

  test('network failure → unavailable with the reason', () async {
    api.next = () =>
        const ApiUnavailable<CheckResult>(UnavailableReason.offline);
    controller().updateText('abc');
    await controller().submit();
    expect(state().phase, CheckPhase.unavailable);
    expect(state().unavailableReason, UnavailableReason.offline);
    expect(state().result, isNull);
  });

  test('server "unavailable" → unavailable with the server result', () async {
    api.next = () => ApiSuccess<CheckResult>(unavailableResult());
    controller().updateText('abc');
    await controller().submit();
    expect(state().phase, CheckPhase.unavailable);
    expect(state().result?.status, CheckStatus.unavailable);
  });

  test('server "rejected" → back to editing with the server message', () async {
    api.next = () => ApiSuccess<CheckResult>(rejectedResult('Tin quá dài.'));
    controller().updateText('abc');
    await controller().submit();
    expect(state().phase, CheckPhase.editing);
    expect(state().serverMessage, 'Tin quá dài.');
    expect(state().text, 'abc');
  });

  test(
    'cancel returns to editing, keeps the text and ignores the late answer',
    () async {
      api.hold = Completer<void>();
      controller().updateText('abc');
      final Future<void> run = controller().submit();
      controller().cancel();
      expect(state().phase, CheckPhase.editing);
      expect(state().text, 'abc');
      await run;
      expect(state().phase, CheckPhase.editing);
      expect(state().result, isNull);
    },
  );

  test('retry sends the same text again', () async {
    api.next = () =>
        const ApiUnavailable<CheckResult>(UnavailableReason.timeout);
    controller().updateText('abc');
    await controller().submit();
    api.next = () => ApiSuccess<CheckResult>(okResult(RiskLevel.suspicious));
    await controller().retry();
    expect(api.requests.map((CheckRequest r) => r.text), <String>[
      'abc',
      'abc',
    ]);
    expect(state().phase, CheckPhase.result);
  });

  test('"check another" clears the text and the result (FR-024)', () async {
    controller().updateText('abc');
    await controller().submit();
    controller().reset();
    expect(state().text, isEmpty);
    expect(state().result, isNull);
    expect(state().phase, CheckPhase.editing);
  });

  test('leaving the screen disposes everything (FR-024)', () async {
    controller().updateText('abc');
    await controller().submit();
    sub.close();
    await container.pump();
    expect(container.read(checkControllerProvider).text, isEmpty);
    expect(container.read(checkControllerProvider).result, isNull);
  });
}
