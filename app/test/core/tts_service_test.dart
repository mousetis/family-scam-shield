import 'package:flutter_test/flutter_test.dart';
import 'package:scam_shield/core/tts/tts_service.dart';

import '../support/fake_tts.dart';

void main() {
  test('reads every part in order, then reports it is done', () async {
    final FakeTtsEngine engine = FakeTtsEngine();
    final TtsService tts = TtsService(engine);
    final Future<TtsStartResult> run = tts.toggle(<String>[
      'NGUY HIỂM',
      'Lý do',
      'Việc nên làm',
    ]);
    await pumpEventQueue();
    expect(tts.speaking.value, isTrue);
    expect(engine.calls, contains('setLanguage:vi-VN'));
    expect(engine.spoken, <String>['NGUY HIỂM']);

    engine.finishCurrent();
    await pumpEventQueue();
    engine.finishCurrent();
    await pumpEventQueue();
    engine.finishCurrent();

    expect(await run, TtsStartResult.started);
    expect(engine.spoken, <String>['NGUY HIỂM', 'Lý do', 'Việc nên làm']);
    expect(tts.speaking.value, isFalse);
  });

  test('pressing again stops reading and skips the remaining parts', () async {
    final FakeTtsEngine engine = FakeTtsEngine();
    final TtsService tts = TtsService(engine);
    final Future<TtsStartResult> run = tts.toggle(<String>['một', 'hai']);
    await pumpEventQueue();

    await tts.toggle(<String>['một', 'hai']);
    await run;

    expect(engine.calls, contains('stop'));
    expect(engine.spoken, <String>['một']);
    expect(tts.speaking.value, isFalse);
  });

  test('without a Vietnamese voice nothing is read', () async {
    final FakeTtsEngine engine = FakeTtsEngine(vietnameseAvailable: false);
    final TtsService tts = TtsService(engine);
    expect(await tts.toggle(<String>['một']), TtsStartResult.missingVoice);
    expect(engine.spoken, isEmpty);
    expect(tts.speaking.value, isFalse);
  });

  test('skips blank parts', () async {
    final FakeTtsEngine engine = FakeTtsEngine();
    final TtsService tts = TtsService(engine);
    final Future<TtsStartResult> run = tts.toggle(<String>['  ', 'một']);
    await pumpEventQueue();
    engine.finishCurrent();
    await run;
    expect(engine.spoken, <String>['một']);
  });

  test('stop() is safe when nothing is being read', () async {
    final TtsService tts = TtsService(FakeTtsEngine());
    await tts.stop();
    expect(tts.speaking.value, isFalse);
  });
}
