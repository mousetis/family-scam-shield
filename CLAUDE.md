# Hướng dẫn cho Claude Code – Scam Shield

## Quy tắc commit

- Viết commit theo [Conventional Commits](https://www.conventionalcommits.org/):
  `<type>(<scope>): <mô tả>`. Các type thường dùng: `feat`, `fix`, `test`, `refactor`, `docs`,
  `chore`, `ci`, `build`.
- Message commit viết bằng **tiếng Anh**, thể mệnh lệnh, chữ thường ở đầu, không có dấu chấm cuối.
- **Mỗi commit một việc.** Không gộp các thay đổi không liên quan vào cùng một commit.
- Scope là `app` (Flutter) hoặc `backend` (NestJS) khi thay đổi nằm trong thư mục đó. Thay đổi ở chỗ
  khác thì bỏ scope, hoặc dùng scope phù hợp như `ci`, `eval`, `specs`.

Ví dụ:

```text
feat(backend): add safety guard for forbidden safe-claims
test(app): add accessibility checks for result screen
ci: add gitleaks secret scan workflow
docs(specs): clarify basic-mode result rules
```

## Khi implement (`/speckit-implement`)

- Commit sau **từng nhóm việc nhỏ đã qua kiểm thử**: chạy lint, kiểm tra kiểu và test liên quan
  trước. Chỉ commit khi tất cả đều xanh.
- Không commit khi test đang đỏ. Không commit `.env` hay bất kỳ khoá bí mật nào.
