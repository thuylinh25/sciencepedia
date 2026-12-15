# Chuyển Sciencepedia sang Cloudflare Workers

Nhánh `cloudflare-workers` (2026-12-15), theo đường Tuệ Pháp đã chạy thật.
Vercel vẫn là production/fallback trong lúc dual-run; **chưa cắt DNS, chưa
đổi Production branch** cho tới khi chủ sở hữu duyệt bản preview.

## Kiến trúc

- `@opennextjs/cloudflare` dựng Next.js 15 thành Worker
  (`open-next.config.ts`, `wrangler.jsonc`, wrapper `worker/index.mjs`).
- Lệnh: `npm run cf:build` (prisma generate + OpenNext build),
  `npx wrangler deploy`.
- **Prisma**: engine nhị phân mặc định không chạy trên Workers.
  `src/lib/prisma.ts` chọn `@prisma/adapter-pg` + `pg` khi
  `SCIENCEPEDIA_RUNTIME=cloudflare` (khai trong `wrangler.jsonc` vars),
  nối thẳng pooler Supabase qua `nodejs_compat`. Mọi môi trường khác giữ
  nguyên đường cũ. Nâng cấp sau: Hyperdrive (thay chuỗi kết nối vào
  `DATABASE_URL`, không sửa mã) nếu độ trễ/kết nối thành vấn đề.
- **Cron**: Cron Trigger `0 1 * * *` (08:00 ICT) gọi
  `/api/cron/sky-reminders` kèm `Authorization: Bearer $CRON_SECRET`.
  Dual-run chỉ bật cron ở **một** phía: Vercel đang chạy; muốn Cloudflare
  nhận thì đặt `CRON_SECRET` ở Worker **và** gỡ `crons` khỏi
  `vercel.json` cùng một lượt, tránh thư nhắc hai lần.
- **sharp**: thư viện native, không chạy trên Workers. Đã chuyển sang nạp
  lười (`src/lib/sharp.ts`): tải ảnh biên tập/dựng biến thể WebP tạm thời
  vẫn làm qua bản Vercel; mô tả alt tự động gửi nguyên byte khi định dạng
  Gemini nhận. Phương án dài hạn: Cloudflare Images hoặc dựng biến thể
  ngoài Worker — quyết định riêng, chưa làm.
- Ảnh tĩnh vẫn ở R2 (`NEXT_PUBLIC_ASSET_BASE_URL`), `public/` chỉ ~3,5 MB.

## Việc chủ sở hữu làm trên dashboard (một lần)

Token API hiện có không đủ quyền Workers/Builds nên các bước này làm tay,
đúng như Tuệ Pháp:

1. Cloudflare Dashboard → Workers & Pages → Create → Worker tên
   `sciencepedia`, kết nối Builds với repo `thuylinh25/sciencepedia`.
2. Build settings: root directory `sciencepedia`, build command
   `npm run cf:build`, deploy command `npx wrangler deploy`,
   production branch `cloudflare-workers` (preview); đổi sang `main`
   chỉ sau khi duyệt preview và gộp nhánh.
3. Biến môi trường build + secrets runtime: chép từ Vercel Production
   (không dán vào chat). Tối thiểu để preview chạy thật:
   `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`,
   `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
   `AUTH_FACEBOOK_ID`, `AUTH_FACEBOOK_SECRET`, `CRON_SECRET`,
   `RESEND_API_KEY`, `MAIL_FROM`, `MEILISEARCH_HOST`,
   `MEILISEARCH_MASTER_KEY`, `NEXT_PUBLIC_MEILISEARCH_HOST`,
   `NEXT_PUBLIC_MEILISEARCH_SEARCH_KEY`, `GEMINI_API_KEY`,
   `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`,
   `CLOUDFLARE_R2_BUCKET`, `CLOUDFLARE_R2_ACCESS_KEY_ID`,
   `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `UNSPLASH_ACCESS_KEY`,
   `NEXT_PUBLIC_ASSET_BASE_URL`, `NEXT_PUBLIC_SITE_URL`
   (đặt bằng URL preview trong lúc thử).
   Lưu ý build dựng trang tĩnh có truy vấn DB nên `DATABASE_URL` phải có
   ở **build** như trên Vercel hiện nay.
   Biến tuỳ chọn (code có mặc định, chép nếu Vercel đang đặt):
   `ANTHROPIC_MODEL`, `GEMINI_MODEL`, `OPENROUTER_MODELS`,
   `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_NASA_API_KEY`,
   `NEXT_PUBLIC_ALADIN_SCRIPT_URL`, `NEXT_PUBLIC_HUMAN_ATLAS_BASE_URL`.
4. OAuth callback: thêm redirect URI của URL preview vào GitHub/Google/
   Facebook app (giữ nguyên URI Vercel), nếu không đăng nhập preview hỏng.
5. Kiểm tra preview: trang chủ VI/EN, một bài viết (đọc DB), bầu trời
   đêm/Hệ Mặt Trời, tìm kiếm, đăng nhập, sitemap. Duyệt xong mới gộp
   `cloudflare-workers` vào `main` và đổi Production branch.

## Tên miền

Production hiện là `sciencepedia-sciencepedia.vercel.app`.
`sciencepedia.vn` là tên fanpage, chưa xác nhận quyền sở hữu/quản lý tên
miền — không gắn domain khi chưa rõ. Preview dùng
`sciencepedia.lethuylinh25.workers.dev`.

## Giới hạn gói Free cần theo dõi

~100.000 request/ngày, CPU/request thấp, giới hạn kích thước Worker,
~3.000 phút build/tháng. Đo kích thước bundle sau mỗi lần build lớn;
vượt thì cân nhắc Workers Paid ($5/tháng) bằng số đo, không đoán.
