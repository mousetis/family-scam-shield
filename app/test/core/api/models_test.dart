import 'package:flutter_test/flutter_test.dart';
import 'package:scam_shield/core/api/models.dart';

Map<String, Object?> quotaJson() => <String, Object?>{
  'fullRemaining': 9,
  'fullLimit': 10,
  'resetsAt': '2026-12-11T00:00:00+07:00',
};

Map<String, Object?> okJson({
  String level = 'danger',
  String mode = 'full',
  String? caution,
}) => <String, Object?>{
  'status': 'ok',
  'level': level,
  'mode': mode,
  'reasons': <String>['Tin nhắn đòi mã OTP.'],
  'actions': <String>['Không đưa mã OTP cho ai.'],
  'caution': ?caution,
  'quota': quotaJson(),
};

void main() {
  group('CheckResult.fromJson', () {
    test('parses an ok danger result', () {
      final CheckResult r = CheckResult.fromJson(okJson());
      expect(r.status, CheckStatus.ok);
      expect(r.level, RiskLevel.danger);
      expect(r.mode, CheckMode.full);
      expect(r.reasons, <String>['Tin nhắn đòi mã OTP.']);
      expect(r.actions, <String>['Không đưa mã OTP cho ai.']);
      expect(r.quota.fullRemaining, 9);
      expect(r.quota.fullLimit, 10);
      expect(r.quota.resetsAt, DateTime.utc(2026, 12, 10, 17));
    });

    test('parses no_sign with caution', () {
      final CheckResult r = CheckResult.fromJson(
        okJson(level: 'no_sign', caution: 'Hãy vẫn cẩn thận.'),
      );
      expect(r.level, RiskLevel.noSign);
      expect(r.caution, 'Hãy vẫn cẩn thận.');
    });

    test('parses unavailable and rejected', () {
      final CheckResult u = CheckResult.fromJson(<String, Object?>{
        'status': 'unavailable',
        'caution': 'Hãy vẫn cẩn thận.',
        'message': 'Chưa thể kiểm tra lúc này.',
        'quota': quotaJson(),
      });
      expect(u.status, CheckStatus.unavailable);
      expect(u.level, isNull);
      final CheckResult r = CheckResult.fromJson(<String, Object?>{
        'status': 'rejected',
        'message': 'Tin quá dài.',
        'quota': quotaJson(),
      });
      expect(r.status, CheckStatus.rejected);
      expect(r.message, 'Tin quá dài.');
    });

    // Giá trị lạ của level KHÔNG BAO GIỜ được hiểu thành no_sign.
    for (final Object? badLevel in <Object?>[
      'safe',
      'SAFE',
      '',
      'none',
      0,
      null,
    ]) {
      test('rejects ok result with level ${badLevel ?? 'missing'}', () {
        final Map<String, Object?> json = okJson()..['level'] = badLevel;
        expect(
          () => CheckResult.fromJson(json),
          throwsA(isA<ApiFormatException>()),
        );
      });
    }

    final Map<String, Map<String, Object?> Function()> invalid =
        <String, Map<String, Object?> Function()>{
          'unknown status': () => okJson()..['status'] = 'maybe',
          'unknown mode': () => okJson()..['mode'] = 'turbo',
          'missing mode': () => okJson()..remove('mode'),
          'no reasons': () => okJson()..['reasons'] = <String>[],
          'too many actions': () =>
              okJson()..['actions'] = <String>['a', 'b', 'c', 'd'],
          'non-string reason': () => okJson()..['reasons'] = <Object>[1],
          'no_sign without caution': () => okJson(level: 'no_sign'),
          'basic no_sign': () =>
              okJson(level: 'no_sign', mode: 'basic', caution: 'x'),
          'level on unavailable': () => <String, Object?>{
            'status': 'unavailable',
            'level': 'no_sign',
            'caution': 'x',
            'message': 'y',
            'quota': quotaJson(),
          },
          'unavailable without caution': () => <String, Object?>{
            'status': 'unavailable',
            'message': 'y',
            'quota': quotaJson(),
          },
          'missing quota': () => okJson()..remove('quota'),
          'bad resetsAt': () =>
              okJson()..['quota'] = (quotaJson()..['resetsAt'] = 'tomorrow'),
          'negative remaining': () =>
              okJson()..['quota'] = (quotaJson()..['fullRemaining'] = -1),
        };

    invalid.forEach((String name, Map<String, Object?> Function() build) {
      test('rejects $name', () {
        expect(
          () => CheckResult.fromJson(build()),
          throwsA(isA<ApiFormatException>()),
        );
      });
    });

    test('rejects a body that is not an object', () {
      expect(
        () => CheckResult.fromJson(<Object>[]),
        throwsA(isA<ApiFormatException>()),
      );
      expect(
        () => CheckResult.fromJson('ok'),
        throwsA(isA<ApiFormatException>()),
      );
    });
  });

  test('CheckRequest.toJson uses wire names', () {
    expect(
      const CheckRequest(text: 'abc', inputType: InputType.imageOcr).toJson(),
      <String, Object>{'text': 'abc', 'inputType': 'image_ocr'},
    );
  });

  test('ApiFormatException never includes values', () {
    expect(const ApiFormatException('level').toString(), contains('level'));
  });
}
