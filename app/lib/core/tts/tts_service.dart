import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// Lớp mỏng quanh bộ đọc của hệ điều hành, để test thay bằng bản giả.
abstract interface class TtsEngine {
  Future<bool> isLanguageAvailable(String language);
  Future<void> setLanguage(String language);

  /// Hoàn thành khi đọc xong câu (hoặc khi bị dừng).
  Future<void> speak(String text);
  Future<void> stop();
}

/// Bộ đọc thật dùng `flutter_tts`. Không ghi log nội dung (Hiến pháp Nguyên tắc II).
class FlutterTtsEngine implements TtsEngine {
  FlutterTtsEngine([FlutterTts? tts]) : _tts = tts ?? FlutterTts();

  final FlutterTts _tts;
  bool _configured = false;

  @override
  Future<bool> isLanguageAvailable(String language) async =>
      await _tts.isLanguageAvailable(language) == true;

  @override
  Future<void> setLanguage(String language) async {
    if (!_configured) {
      // speak() chỉ hoàn thành khi đọc xong, để đọc lần lượt từng phần.
      await _tts.awaitSpeakCompletion(true);
      _configured = true;
    }
    await _tts.setLanguage(language);
  }

  @override
  Future<void> speak(String text) async {
    await _tts.speak(text);
  }

  @override
  Future<void> stop() async {
    await _tts.stop();
  }
}

enum TtsStartResult {
  /// Đã đọc (hết hoặc bị dừng giữa chừng).
  started,

  /// Máy chưa có giọng tiếng Việt: app hiện hướng dẫn cài (research R7).
  missingVoice,
}

/// Nút "Đọc to" (FR-017): bấm để đọc lần lượt từng phần, bấm lại để dừng.
class TtsService {
  TtsService(this._engine);

  static const String language = 'vi-VN';

  final TtsEngine _engine;

  /// `true` trong lúc đang đọc; giao diện đổi nút thành "Dừng đọc".
  final ValueNotifier<bool> speaking = ValueNotifier<bool>(false);

  int _run = 0;

  /// Đang đọc thì dừng; chưa đọc thì đọc [parts] theo thứ tự.
  Future<TtsStartResult> toggle(List<String> parts) async {
    if (speaking.value) {
      await stop();
      return TtsStartResult.started;
    }
    return _read(parts);
  }

  Future<void> stop() async {
    _run++;
    if (!speaking.value) return;
    speaking.value = false;
    await _engine.stop();
  }

  Future<TtsStartResult> _read(List<String> parts) async {
    if (!await _engine.isLanguageAvailable(language)) {
      return TtsStartResult.missingVoice;
    }
    final int run = ++_run;
    speaking.value = true;
    try {
      await _engine.setLanguage(language);
      for (final String part in parts) {
        if (run != _run) break;
        if (part.trim().isEmpty) continue;
        await _engine.speak(part);
      }
    } finally {
      if (run == _run) speaking.value = false;
    }
    return TtsStartResult.started;
  }

  void dispose() {
    _run++;
    speaking.dispose();
  }
}
