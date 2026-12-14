# P1-8 — Ba trạng thái nửa vời: quyết định (2026-12-14)

Nguồn: `docs/SCIENCEPEDIA_ARCHITECTURE_AUDIT.md` §13 + §14 P1-8.
Mỗi mục: bằng chứng → quyết định → vì sao → hệ quả. Test khoá cả ba:
`sciencepedia/src/lib/p1-8-decisions.test.ts`.

## 1. continue-explore — GỠ điểm ghi mồ côi (không gắn lại bề mặt)

**Bằng chứng.** Rail "Tiếp tục khám phá" trên trang chủ bị chủ sản phẩm
ra lệnh gỡ cùng ngày ra mắt (2026-12-09, ghi trong
`src/app/[locale]/page.tsx`). Sau đó `lib/progress.ts` vẫn ghi hai kho
localStorage (`atlas-systems-visited` từ Human Atlas, `articles-read`
từ trang bài viết) và `lib/continue-explore.ts` vẫn dựng thẻ từ chúng,
nhưng không bề mặt nào đọc — ghi mà không đọc.

**Quyết định.** Gỡ hẳn: `lib/progress.ts`, `lib/continue-explore.ts`
(+ test của chúng), `MarkArticleRead`, bốn điểm ghi trong Human Atlas.
Không gắn lại dải "Tiếp tục khám phá" lên trang chủ: làm vậy là đảo
ngược lệnh gỡ của chủ sản phẩm mà không có lệnh mới.

**Hệ quả.** Dấu vết còn sống ở bề mặt riêng của chúng, không đổi: mô
hình vi mô đã mở (`visited-models`, dải tiếp tục ở trang mô hình) và
tiến độ Học chòm sao (`learn-progress`). Hai key localStorage cũ còn
nằm trên máy người đọc cũ thì vô hại và không còn ai ghi thêm; không
cần di trú. Muốn có bề mặt "tiếp tục" trong tương lai thì đó là quyết
định sản phẩm mới, dựng lại từ hai kho còn sống.

## 2. Theme — giao diện TỐI là chính thức duy nhất

**Bằng chứng.** Palette sáng đầy đủ trong `:root`, palette tối trong
`.dark`, `next-themes` + `ThemeToggle` hoàn chỉnh — nhưng toggle không
mount ở đâu, người dùng không đổi được theme. Palette sáng chưa từng
tới được người dùng nên chưa từng qua QA thị giác; nội dung chủ đạo là
ảnh thiên văn và cảnh WebGL nền vũ trụ (lý do mặc định tối đã ghi trong
`providers.tsx` cũ), các công cụ nhập vai tự giả định nền tối.

**Quyết định.** Dark-only chính thức, thay vì mount toggle để phơi một
giao diện sáng chưa kiểm chứng lên 13 công cụ: lớp `dark` gắn tĩnh
trên `<html>`, gỡ `ThemeProvider`/`next-themes` khỏi mã, xoá
`theme-toggle.tsx` và khoá i18n theme, gộp palette tối vào `:root`
(xoá palette sáng + khối `.dark`), `color-scheme: dark`, Sonner/Atlas
cố định tối. Biến thể `dark:` giữ nguyên (luôn khớp) để không viết lại
mọi utility.

**Hệ quả.** Giá trị màu tính ra không đổi so với trước (trước đây mặc
định đã là tối). Dependency `next-themes` còn trong `package.json`
nhưng không còn import — gỡ dependency thuộc đợt dọn P2-5 để tránh
xung đột lockfile với các đợt song song; tương tự `cmdk` (xem mục 3).

## 3. ⌘K — KHÔI PHỤC lối tắt bàn phím

**Bằng chứng.** `search-command.tsx` hoàn chỉnh nhưng không nơi nào
gắn; comment ở API search/rate-limit vẫn khẳng định hộp ⌘K sống. Lý do
nó chết: ô header từng là nút giả mở hộp thoại (thấy ô nhập mà gõ
không được, tắt JS là hỏng) — nay ô header là form thật. `cmdk` có
trong dependency nhưng component không dùng nó (dialog tự chế).

**Quyết định.** Khôi phục dạng lối tắt bàn phím thuần ⌘K/Ctrl+K
(`search-command-mount.tsx`, nạp động sau lần bấm đầu tiên, không nút
giả, không nhãn phím tắt trên giao diện). Kết quả: đích tĩnh công cụ +
mô hình vi mô khớp trên máy qua `search-destinations` (như trang
/search) đứng trước bài viết từ `/api/search`; Enter không chọn gì thì
đi trang /search đầy đủ. Thuật ngữ chỉ ở trang /search (cần CSDL).

**Hệ quả.** Comment cũ về ⌘K nay đúng sự thật. `cmdk` vẫn không được
dùng — gỡ ở P2-5 cùng `next-themes`/`date-fns`.
