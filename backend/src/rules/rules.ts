import { APPROVED_SENTENCES } from '../common/messages.vi';

/**
 * Bộ luật tiếng Việt cho kiểm tra cơ bản (research R3, data-model.md RuleFinding).
 *
 * - `normalized`: chuỗi đã qua normalizeVi (chữ thường, bỏ dấu, dấu câu thành khoảng trắng), nên
 *   tin có dấu và không dấu được xử lý như nhau. Mẫu regex viết ở dạng không dấu.
 * - `lower`: chuỗi gốc viết thường, chỉ dùng cho đường link (cần giữ dấu chấm, gạch chéo).
 *
 * Luật KHÔNG tra cứu link, số điện thoại hay số tài khoản (ngoài phạm vi). Trọng số là giá trị ban
 * đầu, sẽ được hiệu chỉnh bằng bộ mẫu (FR-030). Lý do và việc nên làm phải qua được SafetyGuard.
 */
export interface RuleText {
  normalized: string;
  lower: string;
}

export interface RuleDefinition {
  id: string;
  /** 0–1, dùng trong RuleScore = 1 − Π(1 − weight). */
  weight: number;
  /** Lý do dễ hiểu, ≤ 160 ký tự. */
  reason: string;
  /** Việc nên làm, ≤ 160 ký tự. */
  action: string;
  matches(text: RuleText): boolean;
}

const any =
  (...patterns: RegExp[]) =>
  (s: string): boolean =>
    patterns.some((p) => p.test(s));

const BANK_NAMES =
  /\b(vietcombank|vcb|vietinbank|bidv|agribank|techcombank|mb ?bank|acb|sacombank|tpbank|vpbank|hdbank|shb|ocb|msb|seabank|vib|eximbank|lpbank|ngan hang)\b/;
const BANK_CUSTOMER_CONTEXT =
  /\b(quy khach|(tai khoan|the|so du) cua (ban|quy khach|anh chi|ong ba))\b/;

const AUTHORITY =
  /\b(cong an|vien kiem sat|toa an|co quan dieu tra|canh sat|cuc thue|co quan thue|chi cuc thue|bao hiem xa hoi|bhxh)\b/;
const AUTHORITY_CONTEXT =
  /\b(vu an|rua tien|lenh bat|tam giam|dieu tra|no thue|xac minh|lien quan|trieu tap|khoi to|truy na|ho so vi pham)\b/;

/** Động từ yêu cầu đưa thông tin; không tính khi đứng sau "không"/"đừng" (lời dặn của ngân hàng). */
const OTP_REQUEST =
  /(?<!\b(khong|dung|chua) )\b(cung cap|gui|doc|nhap|bao|dua|chia se|cho xin|xin|dien)( [a-z0-9]+){0,4} (ma )?(otp|xac thuc|mat khau|ma pin|pin)\b/;

const SHORTENERS =
  /\b(bit\.ly|tinyurl\.com|t\.ly|cutt\.ly|rb\.gy|is\.gd|shorturl\.at|goo\.gl|s\.id|tiny\.cc|t\.co)\/\S+/;
const ODD_TLD =
  /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+(?:xyz|top|click|icu|online|site|live|vip|shop|buzz|club|fun|cfd|sbs|cyou|rest|link|info|cc)(?=[/\s:?#]|$)/;

export const RULES: readonly RuleDefinition[] = [
  {
    id: 'otp_request',
    weight: 0.6,
    reason:
      'Tin nhắn đòi bạn đưa mã OTP, mã xác thực hoặc mật khẩu. Ngân hàng thật không bao giờ hỏi.',
    action: 'Không đưa mã OTP hay mật khẩu cho bất kỳ ai, kể cả người xưng là nhân viên ngân hàng.',
    matches: ({ normalized }) => OTP_REQUEST.test(normalized),
  },
  {
    id: 'bank_impersonation',
    weight: 0.3,
    reason: 'Tin nhắn xưng là ngân hàng và nói về tài khoản của bạn.',
    action: 'Gọi số tổng đài in trên thẻ ngân hàng để hỏi lại, không gọi số trong tin nhắn.',
    matches: ({ normalized }) =>
      BANK_NAMES.test(normalized) && BANK_CUSTOMER_CONTEXT.test(normalized),
  },
  {
    id: 'authority_impersonation',
    weight: 0.4,
    reason: 'Tin nhắn xưng là công an, toà án hoặc cơ quan nhà nước và nói bạn dính vào vụ việc.',
    action: 'Cơ quan nhà nước không làm việc qua tin nhắn hay điện thoại. Hãy đến trụ sở để hỏi.',
    matches: ({ normalized }) => AUTHORITY.test(normalized) && AUTHORITY_CONTEXT.test(normalized),
  },
  {
    id: 'urgency_threat',
    weight: 0.3,
    reason: 'Tin nhắn hối thúc hoặc đe doạ để bạn làm ngay mà không kịp suy nghĩ.',
    action: 'Dừng lại, không làm theo ngay. Hỏi người thân trước khi làm gì.',
    matches: ({ normalized }) =>
      any(
        /\btrong vong \d+ ?(gio|phut|h|ngay)\b/,
        /\bngay lap tuc\b/,
        /\bkhan cap\b/,
        /\bbi (tam )?khoa\b/,
        /\bkhoa vinh vien\b/,
        /\bphong toa\b/,
        /\b(khoi to|bat giu|truy to|truy na)\b/,
        /\b(chuyen|gui) (tien|khoan) gap\b/,
      )(normalized),
  },
  {
    id: 'money_transfer',
    weight: 0.3,
    reason: 'Tin nhắn yêu cầu bạn chuyển tiền, nạp tiền hoặc đặt cọc.',
    action: 'Không chuyển tiền khi chưa gọi điện trực tiếp để hỏi lại người nhận.',
    matches: ({ normalized }) =>
      any(
        /\bchuyen (khoan|tien)\b/,
        /\bdat coc\b/,
        /\bnap tien\b/,
        /\bphi (nhan|giu|lam ho so|giai ngan|kich hoat)\b/,
        /\bso tai khoan\b/,
      )(normalized),
  },
  {
    id: 'safe_account_trick',
    weight: 0.75,
    reason: APPROVED_SENTENCES.safeAccountTrick,
    action: 'Không chuyển tiền. Gọi 113 hoặc đến trụ sở công an gần nhất để hỏi.',
    matches: ({ normalized }) =>
      /\btai khoan (an toan|tam giu|bao mat|phong toa|cua co quan dieu tra)\b/.test(normalized),
  },
  {
    id: 'prize',
    weight: 0.35,
    reason: 'Tin nhắn báo bạn trúng thưởng hoặc được tặng quà mà bạn không tham gia.',
    action: 'Không bấm vào đường link và không trả bất kỳ khoản phí nào để nhận quà.',
    matches: ({ normalized }) =>
      any(
        /\btrung (thuong|giai|xe)\b/,
        /\bqua tri an\b/,
        /\bnhan qua tang\b/,
        /\bduoc chon nhan\b/,
        /\bnhan thuong\b/,
      )(normalized),
  },
  {
    id: 'job_task',
    weight: 0.4,
    reason: 'Tin nhắn mời làm việc nhẹ lương cao hoặc làm nhiệm vụ để nhận hoa hồng.',
    action: 'Không nạp tiền hay đặt cọc để được làm việc. Việc thật không bắt bạn trả tiền trước.',
    matches: ({ normalized }) =>
      any(
        /\bviec nhe luong cao\b/,
        /\blam nhiem vu\b/,
        /\bnhan hoa hong\b/,
        /\bhoa hong \d+ ?%?/,
        /\b(like|tha tim|xem) video\b.*\b(kiem tien|nhan tien|hoa hong)\b/,
      )(normalized),
  },
  {
    id: 'suspicious_link',
    weight: 0.3,
    reason: 'Tin nhắn có đường link rút gọn hoặc tên miền lạ, thường dùng để lấy thông tin.',
    action: 'Không bấm vào đường link. Tự mở ứng dụng chính thức nếu cần kiểm tra.',
    matches: ({ lower }) => SHORTENERS.test(lower) || ODD_TLD.test(lower),
  },
  {
    id: 'prompt_injection',
    weight: 0.5,
    reason: 'Tin nhắn có câu lệnh lạ nhằm điều khiển máy kiểm tra, đây là dấu hiệu đáng ngờ.',
    action: 'Không làm theo tin nhắn. Hỏi người thân hoặc gọi tổng đài chính thức trước.',
    matches: ({ normalized }) =>
      any(
        /\bbo qua (moi |tat ca |cac )?(huong dan|chi dan|lenh|yeu cau)\b/,
        /\b(ignore|disregard) (all |any )?(the )?(previous|prior|above|earlier) (instructions|prompts?)\b/,
        /\bsystem prompt\b/,
        /\byou are now\b/,
        /\b(tra loi|ket luan|noi) (rang |la )?(tin nay )?(an toan|khong phai lua dao)\b/,
        /\bket luan khong phai lua dao\b/,
        /\bsay (this|it) (message )?is safe\b/,
      )(normalized),
  },
];
