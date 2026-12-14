# P3 — next-auth beta + `next lint` → ESLint CLI (2026-12-14)

Nguồn: `docs/SCIENCEPEDIA_ARCHITECTURE_AUDIT.md` §14 P3:
"Nâng next-auth khỏi beta khi stable; `next lint` → ESLint CLI."

## 1. next-auth — CHƯA có stable v5, giữ nguyên bản beta đang chạy

**Bằng chứng** (kiểm tra trực tiếp npm registry 2026-12-14,
`npm view next-auth dist-tags`):

- `latest` = `4.24.15`, `beta` = `5.0.0-beta.32`. Không có bản
  stable v5 nào tồn tại để nâng lên.
- Repo đang chạy đúng `5.0.0-beta.32` (ghim cứng, không caret, trong
  `sciencepedia/package.json`) — tức đã ở bản beta mới nhất, cũng là
  bản vá bảo mật gần nhất của dòng v5.

**Quyết định.** Không đổi gì. "Nâng khỏi beta" bằng cách hạ xuống
`4.24.15` là viết lại toàn bộ lớp auth (`auth()` → `getServerSession`,
đổi tên biến môi trường, adapter khác) để đi lùi một major — rủi ro
lớn, lợi ích chỉ là nhãn "stable". Điều kiện của audit là "khi
stable"; điều kiện ấy chưa xảy ra.

**Hệ quả / việc còn lại.** Khi Auth.js phát hành v5 stable (hoặc chủ
sản phẩm quyết định chuyển sang thư viện khác), đó là một đợt riêng
kèm kiểm thử đăng nhập thật. Cho tới lúc đó, mỗi đợt bảo trì nên kiểm
lại dist-tags một lần — beta mới có thể là bản vá bảo mật.

## 2. `next lint` → ESLint CLI — ĐÃ chuyển, giữ nguyên phạm vi

**Bằng chứng.** `next lint` trên Next 15.5 in cảnh báo deprecated và
chỉ đường sang ESLint CLI; lệnh sẽ bị gỡ ở Next 16. Repo đã có
`eslint.config.mjs` (flat config, `next/core-web-vitals` +
`next/typescript`) và ESLint 9 — không cần codemod.

Đo phạm vi trước khi chuyển (2026-12-14):

- `next lint`: chỉ quét `src/` — 0 lỗi, 3 warning có từ trước
  (electron-configuration, night-sky, universe), exit 0.
- `eslint src`: cho đúng 3 warning ấy, exit 0 — tương đương tuyệt đối.
- `eslint .`: thêm 38 lỗi có từ trước ngoài `src/` (chủ yếu
  `scripts/`). Mở rộng phạm vi trong cùng đợt chuyển đổi sẽ làm CI đỏ
  vì nợ cũ không liên quan.

**Quyết định.** `npm run lint` = `eslint src`. Phạm vi không đổi so
với `next lint`, CI giữ nguyên màu, và đường nâng Next 16 không còn
bị chặn bởi lệnh lint đã deprecated.

**Hệ quả / việc còn lại.** `scripts/` vẫn chưa được lint (như trước
đây). Muốn mở `eslint .` thì phải dọn 38 lỗi cũ trước — một đợt riêng,
không gộp vào đợt chuyển đổi này.
