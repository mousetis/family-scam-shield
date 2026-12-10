import { APPROVED_SENTENCES, SAFETY_REPLACEMENTS } from '../common/messages.vi';

export type GuardedTextKind = keyof typeof SAFETY_REPLACEMENTS;

/** Ký tự định dạng vô hình (zero-width space/joiner, BOM, soft hyphen...). */
const INVISIBLE_FORMAT_CHARS = /\p{Cf}/gu;
/** Dấu thanh và dấu mũ sau khi tách NFD. */
const COMBINING_MARKS = /\p{M}/gu;
const NON_ALPHANUMERIC = /[^a-z0-9]+/g;

/**
 * Chuẩn hoá chuỗi tiếng Việt để so khớp: chữ thường, bỏ dấu (gồm đ → d), bỏ ký tự vô hình,
 * thay dấu câu bằng khoảng trắng, gộp khoảng trắng.
 */
export function normalizeVi(text: string): string {
  return text
    .replace(INVISIBLE_FORMAT_CHARS, '')
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(NON_ALPHANUMERIC, ' ')
    .trim();
}

/**
 * Cụm khẳng định "an toàn" bị cấm (FR-014, Hiến pháp Nguyên tắc I), viết dạng đã chuẩn hoá.
 * So khớp theo ranh giới từ để tránh bắt nhầm (ví dụ "bạn toàn quyền").
 */
export const DEFAULT_FORBIDDEN_PHRASES: readonly string[] = [
  'an toan',
  'tin cay', // "đáng tin cậy", "tin cậy được"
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

export interface SafetyGuardOptions {
  /** Cụm cấm; được chuẩn hoá bằng normalizeVi. */
  forbidden?: readonly string[];
  /** Câu cố định đã duyệt, chỉ khớp nguyên câu sau khi chuẩn hoá. */
  allow?: readonly string[];
}

/**
 * Lớp hậu kiểm bắt buộc cho mọi chuỗi trả về người dùng (`reasons`, `actions`, `message`).
 * Chuỗi chứa khẳng định bị cấm được thay bằng câu thay thế cố định, không cố sửa từng chữ.
 * Đăng ký trong Nest bằng `{ provide: SafetyGuard, useValue: new SafetyGuard() }`.
 */
export class SafetyGuard {
  private readonly forbidden: string[];
  private readonly allow: Set<string>;

  constructor(options: SafetyGuardOptions = {}) {
    this.forbidden = (options.forbidden ?? DEFAULT_FORBIDDEN_PHRASES).map(normalizeVi);
    this.allow = new Set(
      (options.allow ?? Object.values(APPROVED_SENTENCES)).map((s) => normalizeVi(s)),
    );
  }

  containsForbidden(text: string): boolean {
    const normalized = normalizeVi(text);
    if (this.allow.has(normalized)) return false;
    const padded = ` ${normalized} `;
    return this.forbidden.some((phrase) => padded.includes(` ${phrase} `));
  }

  sanitize(text: string, kind: GuardedTextKind): string {
    return this.containsForbidden(text) ? SAFETY_REPLACEMENTS[kind] : text;
  }

  /** Lọc danh sách; câu thay thế không lặp lại, và danh sách không bao giờ rỗng nếu đầu vào có phần tử. */
  sanitizeList(items: readonly string[], kind: GuardedTextKind): string[] {
    const out: string[] = [];
    for (const item of items) {
      const clean = this.sanitize(item, kind);
      if (!out.includes(clean)) out.push(clean);
    }
    return out;
  }
}
