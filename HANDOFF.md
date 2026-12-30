# HANDOFF — Sciencepedia

> Ảnh chụp trạng thái công việc tại **2026-12-30**, đối chiếu với `main` ở `9ea173b8` (PR #580), CSDL
> production (truy vấn chỉ đọc) và trang đang chạy. Quy tắc lâu dài nằm ở `CLAUDE.md` — đọc file đó trước.
> File này là trạng thái tạm: cập nhật hoặc xoá mục khi việc xong. Lịch sử các đợt trước nằm trong git log.
> Không có secret trong file này; giá trị thật nằm ở `.env` (không commit) và dashboard Cloudflare.

## 1. Trạng thái

- Trang chạy ở **sciencepedia.vn trên Cloudflare Workers**; đẩy `main` là Workers Builds tự deploy. Tài khoản
  Vercel bị khoá tới 17/01/2027, nên check `Vercel` trên PR luôn đỏ ("Account is blocked") — check thật là `checks`
  (`.github/workflows/ci.yml`). Việc phải làm khi Vercel mở lại: `sciencepedia/docs/cloudflare-migration.md`.
- Kho bài: 119 bài PUBLISHED, 118 có dấu duyệt; 1 bài DRAFT đã ký. 20 bài chưa có bản EN, 42 bài chưa gắn entity.
- Mảng truyền thống (Tác động cột sống / Bấm huyệt / Y học cổ truyền) đã xoá khỏi CSDL lẫn code; ba trang danh mục
  trả trang 404 và `noindex`.

## 2. Việc đang dở

### Chờ người làm

1. **Bài Sarcopenia — nên làm trước, có phần an toàn.** Bản đã duyệt bị một lượt lưu qua `/admin` đè mất 62 phút sau khi
   xuất bản (09/10); bản đang chạy khuyên người cao tuổi ăn thêm đạm mà không còn ngoại lệ bệnh thận nặng. Phiếu:
   `docs/content/checks/2026-12-30/`. Trong `sciencepedia/`:
   `npm run corrections:1230 -- --write`, đọc lại bài, rồi ký bằng
   `npx tsx --env-file-if-exists=.env scripts/pass-factcheck-2026-12-30.ts`.
   Nếu bản rút gọn là lưu nhầm thì khôi phục bản đầy đủ từ `Revision` 2026-10-09 03:33 UTC thay cho lệnh trên.
2. **Bài sao lấp lánh** (`bi-an-bau-troi-dem-tai-sao-ngoi-sao-lap-lanh-con-hanh-tinh-thi-khong`): đã sửa theo phiếu 15/10,
   còn thiếu chữ ký. Đọc cả /vi và /en rồi chạy `npx tsx --env-file-if-exists=.env scripts/pass-factcheck-2026-10-15.ts`.
3. **Ảnh bìa chưa ghi công:** bài "Bản thiết kế chung của sự sống" (không rõ gốc; có thể thay bằng Commons
   "Homology vertebrates-en.svg", CC BY-SA 4.0) và bài Sarcopenia.
4. **Đo FPS Human Atlas trên máy Android tầm trung:** mở `/vi/human-atlas?fps=1`, đợi tải xong, xoay đều ~10 giây ở ba
   kịch bản (toàn thân, một view hệ, một cấu trúc zoom gần), gửi số trung bình kèm dòng GPU/DPR.

### Chờ quyết định

- **Form `/admin` giữ byline khi nội dung đổi** (`src/server/actions/articles.ts`): đây là lỗ khiến bài Sarcopenia đứng
  byline trên chữ chưa ai duyệt. Tự gỡ byline khi thân bài đổi là cách glossary đang làm, nhưng cổng xuất bản khi đó
  sẽ chặn cả lượt sửa chính tả của bài PUBLISHED — cần chủ sản phẩm chọn.
- **Tên Việt của sarcopenia** (tiêu đề còn "Chứng teo cơ…", rộng hơn khái niệm).
- **Chính tả "hóa" / "hoá":** 59 bài có dạng đầu, 30 bài có dạng sau. Thuật ngữ đã chốt: "tích lũy đột biến", "đa hiệu
  đối kháng", "than chì".
- **Bài Sóng điện từ:** số tần số/công suất là của Mỹ (có ghi rõ); muốn số Việt Nam cần văn bản quy hoạch tần số.

### Human Atlas — còn lại

- Chưa có số đo tốc độ tin được trên desktop: đo bằng bộ đếm khung trong trang, chạy xen kẽ cũ/mới ≥ 3 lần. Khi đang chọn
  cấu trúc thì "Tự xoay" không chạy, nên số đo lúc đó là trang đứng yên.
- Thớ cơ hình quạt chưa vẽ theo hướng thớ. Đoán theo hộp bao là sai giải phẫu.
- Màu cơ quan chưa đo bằng số theo ảnh mẫu như đã làm với xương.

### Video "Thu phóng hai chiều" — xong, đã gắn vào /zoom (2026-12-28)

Hình và tiếng đã được chủ sản phẩm duyệt 2026-12-25: **không đổi nữa** khi chưa có yêu cầu mới. Bộ dựng ở
`sciencepedia/video/dual-zoom/`, đọc `README.md` ở đó trước. Lịch sử từng bước nằm ở nhánh
`claude/video-thu-phong-hai-chieu` — đừng xoá và đừng merge nhánh ấy (126 MB bản xem thử cũ).

Khung tương tác của `/zoom?mode=dual` cũng dùng bộ hình này (2026-12-28, README mục "Hình của khung tương tác trên trang").
Mục video 33 giây ở cuối trang đã gỡ cùng ngày theo yêu cầu chủ sản phẩm; hai đoạn hình của khung vẫn ở `public/video/` thay vì R2.

Routine "Khung mẫu video thu phóng hai chiều" thuộc tài khoản cũ: nếu nó có lịch lặp thì tắt ở đó,
kẻo chạy lại lượt 1.

## 3. Quy ước dễ quên

- Thẩm định: skill `tham-dinh-bai-da-dang`. Chỉ thẩm định bài **chưa có dấu duyệt**; bài đã ký chỉ làm lại khi chủ sản
  phẩm yêu cầu, hoặc khi chữ đang chạy khác chữ đã ký. Bài giữ PUBLISHED trong lúc sửa. Agent không ký byline.
- Khung lưu ý theo danh mục nằm trong code (`src/lib/category-notices.ts`), không trong CSDL, và chỉ đặt ở trang danh mục.
- Theme mặc định là dark. Chụp giao diện sáng thì đặt `localStorage.theme = "light"`; giả lập `prefers-color-scheme` là chưa đủ.
- Kiểm UI không cần CSDL prod: dựng Postgres tạm, `npx prisma migrate deploy`, rồi `db:seed`, `taxonomy:tier2`,
  `taxonomy:tech`, `taxonomy:health` (ba lệnh sau thêm `-- --write`), cuối cùng `npm run build && npx next start`.
- Repo nằm trong OneDrive nên quét cả cây rất chậm; làm việc trong worktree ngắn như `C:/wts/<tên>`.
