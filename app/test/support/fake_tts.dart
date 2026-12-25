import 'dart:async';

import 'package:scam_shield/core/tts/tts_service.dart';

/// Bộ đọc giả: ghi lại lệnh, mỗi câu "đọc xong" khi test gọi [finishCurrent].
class FakeTtsEngine implements TtsEngine {
  FakeTtsEngine({this.vietnameseAvailable = true});

  final bool vietnameseAvailable;
  final List<String> spoken = <String>[];
  final List<String> calls = <String>[];
  Completer<void>? _current;

  @override
  Future<bool> isLanguageAvailable(String language) async {
    calls.add('isLanguageAvailable:$language');
    return vietnameseAvailable && language == 'vi-VN';
  }

  @override
  Future<void> setLanguage(String language) async {
    calls.add('setLanguage:$language');
  }

  @override
  Future<void> speak(String text) {
    spoken.add(text);
    _current = Completer<void>();
    return _current!.future;
  }

  @override
  Future<void> stop() async {
    calls.add('stop');
    final Completer<void>? current = _current;
    if (current != null && !current.isCompleted) current.complete();
  }

  void finishCurrent() => _current?.complete();
}
