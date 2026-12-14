# scripts/archive — script đính chính một lần, đã chạy xong

Các script trong thư mục này là đính chính nội dung **một lần** theo từng
đợt fact-check (2026-09 → 2026-10), đã thực thi trên production và không
còn npm script nào trỏ vào (kiểm toán kiến trúc 2026-12-14, P2-5). Chúng
được giữ làm hồ sơ: claim cũ là gì, đổi thành gì, dựa vào nguồn nào — cùng
lý do tồn tại của bảng `Revision`.

Không chạy lại trừ khi hiểu rõ hệ quả: phần lớn ghi thẳng vào CSDL khi có
`--write`. Nếu thật sự cần chạy lại một script, gọi trực tiếp bằng tsx từ
thư mục `sciencepedia/`:

```bash
npx tsx --env-file-if-exists=.env scripts/archive/apply-corrections-2026-10-26.ts          # in kế hoạch
npx tsx --env-file-if-exists=.env scripts/archive/apply-corrections-2026-10-26.ts --write  # thực thi
```

Đường dẫn import tương đối đã được chỉnh theo vị trí mới (`../lib/...`,
`../data/...`) nên typecheck vẫn phủ thư mục này. Dữ liệu kế hoạch của
từng đợt vẫn ở `scripts/data/corrections-*/`.

Script đính chính **mới** viết ở `scripts/` như thường lệ; chạy xong và
qua đợt thì chuyển vào đây, gỡ npm script kèm theo.
