<!--
Sync Impact Report
- Version change: 1.0.1 → 1.0.2 (PATCH)
- Lý do: làm rõ quan hệ giữa Nguyên tắc I và VI (phát hiện C1 của /speckit-analyze cho spec
  001-scam-check-mvp). Câu cũ có thể bị hiểu là cấm luôn phân tích cục bộ khi hết hạn mức, mâu
  thuẫn với Nguyên tắc VI. Ý nghĩa cốt lõi không đổi: không bao giờ mặc định về mức thấp nhất.
- Nguyên tắc sửa: I. Không bao giờ khẳng định nội dung là an toàn (tên nguyên tắc giữ nguyên)
  - Gạch đầu dòng "Khi hệ thống lỗi, hết hạn mức hoặc không chắc chắn…": thêm ngoại lệ cho phân
    tích cục bộ tìm thấy dấu hiệu rủi ro (chỉ được trả "Nguy hiểm" hoặc "Đáng ngờ").
- Mục thêm: không có
- Mục bị xoá: không có
- Template phụ thuộc: không sửa (đọc hiến pháp lúc chạy).
- TODO hoãn lại: không có.
-->

# Hiến pháp dự án Scam Shield

## Core Principles

### I. Không bao giờ khẳng định nội dung là an toàn (KHÔNG THƯƠNG LƯỢNG)

Scam Shield chỉ chỉ ra **dấu hiệu rủi ro**, không bao giờ bảo đảm một nội dung là vô hại.

- Mọi kết quả hiển thị cho người dùng MUST thuộc một trong các mức: "Nguy hiểm", "Đáng ngờ",
  hoặc "Chưa thấy dấu hiệu". Không có mức "An toàn".
- Mức "Chưa thấy dấu hiệu" MUST kèm lời nhắc cảnh giác (ví dụ: "Hãy vẫn cẩn thận: không chuyển tiền,
  không cung cấp mã OTP, hỏi người thân khi chưa chắc chắn").
- Giao diện, thông báo, API, tài liệu và câu trả lời do AI sinh ra MUST NOT chứa các khẳng định
  như "an toàn", "đáng tin cậy", "không phải lừa đảo", "hợp lệ", "yên tâm" hay tương đương
  khi nói về nội dung người dùng gửi.
- Đầu ra của mô hình AI MUST đi qua lớp hậu kiểm chặn/thay thế các khẳng định trên trước khi
  tới người dùng; lớp này MUST có test tự động.
- Khi hệ thống lỗi, hết hạn mức hoặc không chắc chắn, kết quả MUST là "Chưa thể kiểm tra" kèm
  lời khuyên cảnh giác, trừ khi phân tích cục bộ (Nguyên tắc VI) tìm thấy dấu hiệu rủi ro; khi đó
  được trả "Nguy hiểm" hoặc "Đáng ngờ". Không bao giờ mặc định về mức "Chưa thấy dấu hiệu".

Lý do: một lời "an toàn" sai có thể khiến người dùng, đặc biệt người lớn tuổi, mất tiền thật.
Âm tính giả nguy hiểm hơn dương tính giả.

### II. Riêng tư theo mặc định và không lộ khoá bí mật (KHÔNG THƯƠNG LƯỢNG)

- Nội dung người dùng gửi (tin nhắn, đường link, số điện thoại, ảnh chụp…) MUST NOT được lưu
  bền vững (cơ sở dữ liệu, file, bộ nhớ đệm lâu dài, log, công cụ theo dõi lỗi) theo mặc định.
  Nội dung chỉ tồn tại trong bộ nhớ trong thời gian xử lý một yêu cầu.
- Log và số liệu vận hành chỉ được chứa metadata không định danh (thời gian, mức rủi ro, độ
  trễ, mã lỗi). Mọi tính năng cần lưu nội dung MUST là tự chọn (opt-in) có đồng ý rõ ràng,
  có thời hạn xoá tự động và được ghi trong spec.
- Khi gửi nội dung tới dịch vụ AI bên thứ ba, MUST chọn gói/cấu hình không dùng dữ liệu để huấn
  luyện, và chính sách riêng tư MUST nói rõ việc này cho người dùng bằng lời đơn giản.
- Khoá API, mật khẩu, token MUST NOT xuất hiện trong mã nguồn, lịch sử git, file cấu hình được
  commit hay bundle phía client. Bí mật chỉ nạp qua biến môi trường hoặc trình quản lý bí mật;
  file `.env` MUST nằm trong `.gitignore` và chỉ commit `.env.example` không chứa giá trị thật.
- CI MUST chạy quét bí mật (ví dụ gitleaks) trên mọi thay đổi; phát hiện bí mật thì chặn merge
  và khoá bị lộ MUST được thu hồi, không chỉ xoá khỏi mã.

Lý do: người dùng gửi những nội dung nhạy cảm nhất của họ; một sản phẩm chống lừa đảo không
được trở thành nguồn rò rỉ dữ liệu.

### III. Giao diện đơn giản, chữ to, thân thiện với người lớn tuổi

- Cỡ chữ nội dung tối thiểu 18px (tương đương), tiêu đề và kết quả tối thiểu 24px; giao diện
  MUST vẫn dùng được khi người dùng phóng to 200%.
- Vùng bấm tối thiểu 48×48px; độ tương phản văn bản đạt tối thiểu WCAG 2.1 AA (4.5:1).
- Mỗi màn hình có đúng một hành động chính rõ ràng. Luồng chính (dán/gửi nội dung → xem kết
  quả) MUST hoàn thành được trong tối đa 3 bước.
- Mức rủi ro MUST được truyền đạt bằng cả chữ, biểu tượng và màu (không chỉ dựa vào màu).
- Ngôn ngữ hiển thị là tiếng Việt phổ thông, câu ngắn, không thuật ngữ kỹ thuật; mỗi kết quả
  MUST kèm lời khuyên hành động cụ thể (nên làm gì tiếp theo).
- Mỗi tính năng có giao diện MUST được kiểm tra khả năng tiếp cận tự động (ví dụ axe) trong CI.

Lý do: người lớn tuổi là nhóm dễ bị lừa nhất và cũng là nhóm khó dùng giao diện phức tạp nhất.

### IV. Kiểm thử bắt buộc cho nghiệp vụ quan trọng

- Các nghiệp vụ sau MUST có test tự động trước khi merge: logic chấm điểm/phân loại rủi ro,
  ánh xạ điểm → mức hiển thị, lớp chặn khẳng định "an toàn" (Nguyên tắc I), xử lý lỗi/hết hạn
  mức, việc không lưu nội dung người dùng (Nguyên tắc II), và giới hạn chi phí (Nguyên tắc VI).
- Mỗi lỗi nghiệp vụ được sửa MUST kèm một test tái hiện lỗi đó.
- Test MUST chạy được không cần mạng và không tốn chi phí AI: các lời gọi dịch vụ ngoài được
  giả lập (mock/fixture) trong test thường; test gọi dịch vụ thật chỉ chạy thủ công hoặc theo
  lịch, có giới hạn chi phí.

Lý do: sai sót ở những chỗ này trực tiếp gây hại cho người dùng hoặc phá vỡ cam kết của dự án.

### V. Độ chính xác phát hiện phải đo được

- Dự án MUST duy trì một bộ dữ liệu đánh giá có nhãn (lừa đảo / không lừa đảo, theo loại lừa
  đảo phổ biến tại Việt Nam), đã được ẩn danh hoàn toàn, có phiên bản trong repo.
- Một lệnh đánh giá duy nhất MUST tính và in ra tối thiểu: recall (tỉ lệ bắt được lừa đảo),
  precision, F1 và tỉ lệ âm tính giả, trên toàn bộ và theo từng loại lừa đảo.
- Recall lớp "lừa đảo" là chỉ số ưu tiên số một. Mọi thay đổi ảnh hưởng tới phát hiện (luật,
  prompt, mô hình, ngưỡng) MUST NOT làm recall giảm quá 2 điểm phần trăm so với mốc đã ghi nhận
  mà không có lý do được chấp thuận và ghi vào changelog.
- Kết quả đánh giá mới nhất MUST được ghi lại (ví dụ `docs/danh-gia.md`) để có thể trích dẫn
  trung thực, không phóng đại, trong README và CV.

Lý do: "phát hiện lừa đảo" không có số đo thì không kiểm chứng được và không cải tiến được.

### VI. Chi phí vận hành dưới 200.000đ/tháng

- Tổng chi phí cloud và AI MUST dưới 200.000đ mỗi tháng ở tải dự kiến.
- Mỗi kế hoạch (plan) dùng dịch vụ trả phí MUST có ước tính chi phí hàng tháng.
- Ưu tiên luật/heuristic cục bộ và gói miễn phí; chỉ gọi AI khi cần. Lời gọi AI MUST có giới
  hạn token đầu vào/đầu ra, giới hạn tần suất theo người dùng/IP và hạn mức tổng theo ngày.
- Khi chạm hạn mức, hệ thống MUST xuống cấp an toàn (chỉ dùng phân tích cục bộ, hiển thị theo
  Nguyên tắc I) thay vì tiếp tục phát sinh chi phí.
- MUST bật cảnh báo ngân sách trên nhà cung cấp cloud/AI ở mức 50%, 80% và 100%.

Lý do: dự án cá nhân phải bền vững lâu dài; chi phí mất kiểm soát sẽ buộc phải tắt dịch vụ.

## Tiêu chuẩn sản phẩm & tài liệu

- Scam Shield là sản phẩm thật, có người dùng thật và được đưa vào CV: mã nguồn MUST dễ đọc, có
  cấu trúc rõ ràng; README MUST mô tả được sản phẩm, kiến trúc, cách chạy, cách đánh giá và
  các con số độ chính xác thật (Nguyên tắc V).
- Toàn bộ tài liệu dự án (README, spec, plan, tasks, hướng dẫn, chính sách riêng tư, changelog)
  MUST viết bằng tiếng Việt. Tên biến, hàm, mã nguồn và thông điệp commit MAY dùng tiếng Anh
  theo quy ước kỹ thuật thông thường.
- Mọi câu chữ hiển thị cho người dùng MUST tuân thủ Nguyên tắc I và III.

## Quy trình phát triển & cổng chất lượng

- Mọi thay đổi đi qua pull request vào nhánh chính; không push trực tiếp.
- CI MUST chạy trên mọi pull request và chặn merge khi bất kỳ bước nào thất bại:
  1. Lint và kiểm tra kiểu (nếu ngôn ngữ hỗ trợ).
  2. Toàn bộ test tự động (Nguyên tắc IV).
  3. Quét bí mật (Nguyên tắc II).
  4. Kiểm tra khả năng tiếp cận cho giao diện (Nguyên tắc III).
  5. Đánh giá độ chính xác trên bộ dữ liệu offline khi thay đổi đụng tới logic phát hiện
     (Nguyên tắc V).
- Mỗi spec/plan MUST có mục "Kiểm tra theo Hiến pháp" xác nhận tuân thủ cả sáu nguyên tắc; mọi
  ngoại lệ MUST được ghi lý do và phương án thay thế đơn giản hơn đã bị loại.

## Governance

- Hiến pháp này có hiệu lực cao hơn mọi quy ước, thói quen hay tài liệu khác của dự án. Khi
  mâu thuẫn, Hiến pháp thắng.
- Sửa đổi: đề xuất bằng pull request sửa file này, kèm Sync Impact Report, lý do và tác động
  tới spec/plan/mã hiện có; chủ dự án phê duyệt trước khi merge.
- Phiên bản theo semantic versioning: MAJOR khi xoá hoặc định nghĩa lại nguyên tắc theo cách
  không tương thích; MINOR khi thêm nguyên tắc/mục hoặc mở rộng đáng kể; PATCH khi làm rõ câu
  chữ, sửa lỗi chính tả.
- Tuân thủ: mỗi review pull request MUST kiểm tra các nguyên tắc liên quan; Nguyên tắc I và II
  không có ngoại lệ. Rà soát toàn bộ Hiến pháp ít nhất mỗi quý hoặc trước mỗi lần phát hành lớn.

**Version**: 1.0.2 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10
