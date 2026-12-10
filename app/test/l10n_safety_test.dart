import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

/// Cụm khẳng định "an toàn" bị cấm (Hiến pháp Nguyên tắc I, FR-014), dạng không dấu.
/// Giữ khớp với DEFAULT_FORBIDDEN_PHRASES trong backend/src/safety/safety-guard.ts.
const List<String> forbiddenPhrases = <String>[
  'an toan',
  'tin cay',
  'khong phai lua dao',
  'khong phai la lua dao',
  'khong lua dao',
  'hop le',
  'yen tam',
  'khong co gi dang lo',
  'khong dang lo',
  'khong can lo',
  'vo hai',
];

const Map<String, String> _vietnameseBase = <String, String>{
  'àáạảãâầấậẩẫăằắặẳẵ': 'a',
  'èéẹẻẽêềếệểễ': 'e',
  'ìíịỉĩ': 'i',
  'òóọỏõôồốộổỗơờớợởỡ': 'o',
  'ùúụủũưừứựửữ': 'u',
  'ỳýỵỷỹ': 'y',
  'đ': 'd',
};

final Map<int, String> _baseByRune = <int, String>{
  for (final MapEntry<String, String> e in _vietnameseBase.entries)
    for (final int rune in e.key.runes) rune: e.value,
};

/// Chuẩn hoá như normalizeVi của backend: chữ thường, bỏ dấu, dấu câu thành khoảng trắng,
/// gộp khoảng trắng.
String normalizeVi(String text) {
  final StringBuffer out = StringBuffer();
  for (final int rune in text.toLowerCase().runes) {
    // Dấu kết hợp (U+0300–U+036F) khi chuỗi ở dạng tách dấu.
    if (rune >= 0x0300 && rune <= 0x036F) continue;
    out.write(_baseByRune[rune] ?? String.fromCharCode(rune));
  }
  return out.toString().replaceAll(RegExp('[^a-z0-9]+'), ' ').trim();
}

bool containsForbidden(String text) {
  final String padded = ' ${normalizeVi(text)} ';
  return forbiddenPhrases.any((String p) => padded.contains(' $p '));
}

void main() {
  group('forbidden phrase matcher', () {
    test('catches variants: case, no diacritics, extra spaces', () {
      expect(containsForbidden('Tin nhắn AN TOÀN'), isTrue);
      expect(containsForbidden('ban co the yen tam'), isTrue);
      expect(containsForbidden('Đáng   tin   cậy'), isTrue);
      expect(containsForbidden('không phải lừa đảo'), isTrue);
      expect(containsForbidden('an-toàn'), isTrue);
    });

    test('does not flag ordinary text', () {
      expect(containsForbidden('Bạn toàn quyền quyết định'), isFalse);
      expect(containsForbidden('Không đưa mã OTP cho ai'), isFalse);
    });
  });

  test('vi.arb contains no forbidden safe-claims', () {
    final Map<String, dynamic> arb = jsonDecode(
      File('lib/l10n/vi.arb').readAsStringSync(),
    ) as Map<String, dynamic>;
    final List<String> offenders = <String>[];
    arb.forEach((String key, dynamic value) {
      if (key.startsWith('@')) return;
      if (value is String && containsForbidden(value)) {
        offenders.add('$key: $value');
      }
    });
    expect(offenders, isEmpty, reason: 'Hiến pháp Nguyên tắc I');
    expect(arb.keys.where((String k) => !k.startsWith('@')), isNotEmpty);
  });
}
