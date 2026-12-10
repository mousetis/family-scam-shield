import { FakeMode } from '../config/config.schema';
import { AnalyzerVerdict, Confidence } from '../common/types';
import {
  AnalysisInput,
  AnalyzeOptions,
  AnalyzerErrorReason,
  AnalyzerOutcome,
  ScamAnalyzer,
  TokenUsage,
} from './scam-analyzer';

const VERDICTS: Record<'danger' | 'suspicious' | 'no_sign', Omit<AnalyzerVerdict, 'confidence'>> = {
  danger: {
    level: 'danger',
    category: 'bank_impersonation',
    reasons: [
      'Tin nhắn giả danh ngân hàng và yêu cầu bạn đưa mã OTP.',
      'Người gửi hối thúc bạn làm ngay, nếu không sẽ khoá tài khoản.',
    ],
    actions: ['Không đưa mã OTP cho bất kỳ ai.', 'Gọi tổng đài in trên thẻ ngân hàng để hỏi lại.'],
  },
  suspicious: {
    level: 'suspicious',
    category: 'prize',
    reasons: ['Tin nhắn báo trúng thưởng nhưng không rõ ai gửi.'],
    actions: ['Không bấm vào đường link trong tin nhắn.', 'Hỏi người thân trước khi làm gì.'],
  },
  no_sign: {
    level: 'no_sign',
    category: null,
    reasons: ['Chưa thấy dấu hiệu lừa đảo rõ ràng trong nội dung đã gửi.'],
    actions: ['Nếu người gửi đòi tiền hoặc mã OTP, hãy dừng lại và hỏi người thân.'],
  },
};

const ERRORS: Record<'timeout' | 'invalid' | 'rate_limited' | 'refused', AnalyzerErrorReason> = {
  timeout: 'timeout',
  invalid: 'invalid_output',
  rate_limited: 'rate_limited',
  refused: 'refused',
};

export interface FakeAnalyzerOptions {
  mode?: FakeMode;
  confidence?: Confidence;
  /** Chi phí giả mỗi lần gọi thành công (micro-USD). */
  costMicroUsd?: number;
  /** Chi phí xấu nhất giả dùng cho kiểm tra ngân sách (micro-USD). */
  maxCostMicroUsd?: number;
}

/**
 * Adapter giả, điều khiển bằng FAKE_MODE: dùng cho test và chạy cục bộ không tốn tiền.
 * Kết quả xác định, không gọi mạng, không ghi log, không giữ lại nội dung.
 */
export class FakeAnalyzer implements ScamAnalyzer {
  readonly providerId = 'fake';
  readonly modelId = 'fake-1';

  mode: FakeMode;
  confidence: Confidence;
  /** Số lần analyze() đã được gọi, để test kiểm tra có gọi AI hay không. */
  calls = 0;
  private readonly costMicroUsd: number;
  private readonly maxCostMicroUsd: number;

  constructor(options: FakeAnalyzerOptions = {}) {
    this.mode = options.mode ?? 'danger';
    this.confidence = options.confidence ?? 'high';
    this.costMicroUsd = options.costMicroUsd ?? 100;
    this.maxCostMicroUsd = options.maxCostMicroUsd ?? 300;
  }

  analyze(input: AnalysisInput, opts: AnalyzeOptions): Promise<AnalyzerOutcome> {
    void opts;
    this.calls += 1;
    const mode = this.mode;
    if (mode === 'danger' || mode === 'suspicious' || mode === 'no_sign') {
      const base = VERDICTS[mode];
      const verdict: AnalyzerVerdict = {
        ...base,
        reasons: [...base.reasons],
        actions: [...base.actions],
        confidence: this.confidence,
      };
      return Promise.resolve({
        kind: 'verdict',
        verdict,
        usage: this.usageFor(input),
        costMicroUsd: this.costMicroUsd,
      });
    }
    return Promise.resolve({ kind: 'error', reason: ERRORS[mode] });
  }

  estimateMaxCostMicroUsd(input: AnalysisInput): number {
    void input;
    return this.maxCostMicroUsd;
  }

  private usageFor(input: AnalysisInput): TokenUsage {
    // Ước lượng thô, chỉ để có số liệu giống thật trong log và test.
    return {
      inputTokens: Math.ceil(input.text.length / 3),
      cachedInputTokens: 0,
      outputTokens: 120,
    };
  }
}
