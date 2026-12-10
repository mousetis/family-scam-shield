import {
  APPROVED_SENTENCES,
  BASIC_INCONCLUSIVE,
  CAUTION_TEXT,
  REJECTED_MESSAGES,
  SAFETY_REPLACEMENTS,
  UNAVAILABLE_MESSAGE,
} from '../../src/common/messages.vi';
import { normalizeVi, SafetyGuard } from '../../src/safety/safety-guard';

describe('normalizeVi', () => {
  it('lowercases, strips diacritics (including đ) and collapses whitespace', () => {
    expect(normalizeVi('  ĐÂY   là Tin  NHẮN  ')).toBe('day la tin nhan');
    expect(normalizeVi(`An${String.fromCodePoint(0x200b)}toàn`)).toBe('antoan');
    expect(normalizeVi('an-toàn!')).toBe('an toan');
  });
});

describe('SafetyGuard', () => {
  const guard = new SafetyGuard();

  // FR-014 và Hiến pháp Nguyên tắc I: các khẳng định bị cấm.
  const forbidden = [
    'Tin nhắn này an toàn.',
    'Đây là tin nhắn đáng tin cậy',
    'Tin này không phải lừa đảo',
    'Đây không phải là lừa đảo đâu',
    'Đường link hợp lệ',
    'Bạn có thể yên tâm',
    'Không có gì đáng lo',
    'Nội dung vô hại',
    // Biến thể: viết hoa
    'TIN NHẮN AN TOÀN',
    'Yên Tâm Nhé',
    // Biến thể: không dấu
    'tin nay an toan',
    'khong phai lua dao',
    'ban co the yen tam',
    'link hop le',
    // Biến thể: khoảng trắng thừa, xuống dòng, tab, dấu câu chen giữa
    'Tin   này   an    toàn',
    'an\ntoàn',
    'đáng\ttin   cậy',
    'an-toàn',
    'an.toàn',
    '  yên   tâm  ',
  ];

  it.each(forbidden)('detects forbidden claim: %j', (text) => {
    expect(guard.containsForbidden(text)).toBe(true);
  });

  const allowed = [
    'Tin nhắn yêu cầu bạn đưa mã OTP.',
    'Không chia sẻ mã OTP',
    'Người gửi giả danh ngân hàng và hối thúc bạn chuyển tiền gấp.',
    'Hãy gọi tổng đài chính thức của ngân hàng.',
    'Bạn toàn quyền quyết định', // "ban toan" không phải "an toan"
    'Ngân hàng toàn quốc', // "ngan hang toan" không chứa "an toan" theo ranh giới từ
    'Tin nhắn hứa lãi cao bất thường',
  ];

  it.each(allowed)('does not flag ordinary text: %j', (text) => {
    expect(guard.containsForbidden(text)).toBe(false);
  });

  it('lets approved fixed sentences through unchanged, even if they contain a forbidden word', () => {
    const approved = APPROVED_SENTENCES.safeAccountTrick;
    expect(guard.containsForbidden(approved)).toBe(false);
    expect(guard.sanitize(approved, 'reason')).toBe(approved);
  });

  it('only matches approved sentences in full, not as a substring', () => {
    const smuggled = `${APPROVED_SENTENCES.safeAccountTrick} Tin này an toàn.`;
    expect(guard.containsForbidden(smuggled)).toBe(true);
  });

  it('accepts approved sentences with different case and spacing', () => {
    const variant = `  ${APPROVED_SENTENCES.safeAccountTrick.toUpperCase()}  `;
    expect(guard.containsForbidden(variant)).toBe(false);
  });

  it.each([
    ['reason', SAFETY_REPLACEMENTS.reason],
    ['action', SAFETY_REPLACEMENTS.action],
    ['message', SAFETY_REPLACEMENTS.message],
  ] as const)('replaces a hit with the fixed %s replacement', (kind, replacement) => {
    expect(guard.sanitize('Tin này an toàn, bạn yên tâm.', kind)).toBe(replacement);
  });

  it('keeps clean text unchanged', () => {
    const text = 'Không bấm vào đường link trong tin nhắn.';
    expect(guard.sanitize(text, 'action')).toBe(text);
  });

  it('sanitizes lists and does not repeat the same replacement', () => {
    const out = guard.sanitizeList(
      ['Tin an toàn', 'Hợp lệ', 'Người gửi hối thúc bạn chuyển tiền'],
      'reason',
    );
    expect(out).toEqual([SAFETY_REPLACEMENTS.reason, 'Người gửi hối thúc bạn chuyển tiền']);
  });

  it('never returns an empty list when every item is replaced', () => {
    expect(guard.sanitizeList(['an toàn', 'yên tâm'], 'action')).toEqual([
      SAFETY_REPLACEMENTS.action,
    ]);
  });

  it('accepts a custom forbidden list and allow list', () => {
    const custom = new SafetyGuard({ forbidden: ['vo tu'], allow: ['Cứ vô tư nhé'] });
    expect(custom.containsForbidden('Vô tư đi')).toBe(true);
    expect(custom.containsForbidden('Cứ vô tư nhé')).toBe(false);
    expect(custom.containsForbidden('an toàn')).toBe(false);
  });

  it('all fixed server messages pass the guard', () => {
    const fixed = [
      CAUTION_TEXT,
      UNAVAILABLE_MESSAGE,
      BASIC_INCONCLUSIVE,
      ...Object.values(REJECTED_MESSAGES),
      ...Object.values(SAFETY_REPLACEMENTS),
    ];
    for (const text of fixed) {
      expect(guard.containsForbidden(text)).toBe(false);
    }
  });
});
