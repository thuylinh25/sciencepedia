# Chuyển Sciencepedia sang Cloudflare Workers

Nhánh `cloudflare-workers` đã gộp vào `main` (PR #421, 2026-12-15).
Vercel vẫn là production/fallback trong lúc dual-run; **chưa cắt DNS**.
Bản Cloudflare là preview tại `sciencepedia.lethuylinh25.workers.dev`.

## Sự cố Batch 0 (2026-12-15) — đọc trước khi đụng cấu hình

Delta audit phát hiện mọi trang đọc CSDL trên Cloudflare trả 200 nhưng
chỉ là khung "Đang tải…", sitemap 136 URL so với 592 trên Vercel.
`/api/health` phía Cloudflare báo lỗi engine nhị phân của Prisma +
`search`/`storage` chưa cấu hình: **secret runtime trên Worker thiếu**
(biến đã đặt ở Builds là biến *build*, không tới được runtime), và mã
cũ lặng lẽ rơi về engine nhị phân khi thiếu `DATABASE_URL` thay vì báo
lỗi. Đã sửa trong mã:

- Thiếu `DATABASE_URL` khi `SCIENCEPEDIA_RUNTIME=cloudflare` →
  `CloudflareDatabaseUrlMissingError` rõ tên ở lần truy vấn đầu tiên;
  `/api/health` trả JSON chứa lỗi đó, trang DB hiện lỗi + thử lại.
  Không còn đường dự phòng lặng lẽ (`src/lib/prisma-runtime.ts`).
- Pool `pg`: TLS bật cho pooler Supabase kể cả khi chuỗi kết nối thiếu
  `sslmode`, `max: 5`, timeout kết nối 10s (hỏng nhanh, không treo).
- Sitemap hỏng CSDL thì ném lỗi (ISR giữ bản đầy đủ gần nhất; build
  hỏng ồn ào) thay vì xuất bản tĩnh rút gọn 136 URL với 200.
- Cron có cổng cứng `CRON_OWNER` (xem mục Cron).
- **Lớp nguyên nhân thứ hai (phát hiện sau Batch 0):** `wrangler.jsonc`
  thiếu `"keep_vars": true` nên mỗi lần Workers Builds deploy lại ghi
  đè toàn bộ *Variables* runtime bằng `vars` trong file — biến đặt tay
  trên dashboard (kể cả `DATABASE_URL` nếu đặt type Variable) bị xoá
  sau deploy; chỉ mục type **Secret** mới sống sót. Đó là lý do biến
  runtime "đã đặt rồi" vẫn biến mất. Đã thêm `"keep_vars": true`:
  biến dashboard được giữ qua deploy; biến trùng tên với `vars` trong
  file (`NEXT_PUBLIC_SITE_URL`, `SCIENCEPEDIA_RUNTIME`, `CRON_OWNER`)
  vẫn lấy giá trị trong file. Biến nhạy cảm vẫn đặt type Secret.
- Host `*.workers.dev` mang `X-Robots-Tag: noindex` tới lúc cắt domain
  (xem mục Tên miền).
- Sau mỗi deploy chạy smoke-check **nội dung**, không chỉ 200:
  `npm run smoke:content` (health DB, link bài/thuật ngữ thật trên
  trang chủ/từ điển, tiêu đề + canonical của một bài, sitemap ≥592 và
  không cụt hơn phía Vercel). Chạy cho một host:
  `node scripts/smoke-content.mjs https://sciencepedia.lethuylinh25.workers.dev`.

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
- **Cron nhắc bầu trời** (`0 1 * * *` = 08:00 ICT): **Cloudflare là phía
  gửi từ 2026-12-28**. Vercel bị tạm dừng từ 18/12 vì vượt hạn mức Hobby
  nên cron bên đó chết theo. `CRON_OWNER="cloudflare"` trong
  `wrangler.jsonc`, `crons` đã gỡ khỏi `vercel.json`; `cron-guard.test.mjs`
  chặn cảnh cả hai phía cùng gửi. Worker cần `CRON_SECRET`,
  `RESEND_API_KEY`, `MAIL_FROM` ở runtime. Kiểm: log Worker sau 08:00 có
  `[cron] nhắc bầu trời: 200 …`.
  **Khi Vercel mở lại (17/01/2027)**: cron gắn với bản deploy cũ vẫn còn
  lịch cho tới khi có bản production mới, nên phải tắt Cron Jobs trong
  Settings của project Vercel hoặc deploy lại, nếu không thư có thể gửi trùng.
- **sharp**: thư viện native, không chạy trên Workers. Đã chuyển sang nạp
  lười (`src/lib/sharp.ts`): tải ảnh biên tập/dựng biến thể WebP tạm thời
  vẫn làm qua bản Vercel; mô tả alt tự động gửi nguyên byte khi định dạng
  Gemini nhận. Phương án dài hạn: Cloudflare Images hoặc dựng biến thể
  ngoài Worker — quyết định riêng, chưa làm.
- Ảnh tĩnh vẫn ở R2 (`NEXT_PUBLIC_ASSET_BASE_URL`), `public/` chỉ ~3,5 MB.

## Việc chủ sở hữu làm trên dashboard

Token API hiện có không đủ quyền Workers/Builds nên các bước này làm tay,
đúng như Tuệ Pháp:

1. **Production branch của Workers Builds phải là `main`** (nhánh
   `cloudflare-workers` đã gộp xong ở PR #421; để nguyên nhánh cũ thì
   push `main` không deploy Cloudflare). Dashboard → Workers & Pages →
   `sciencepedia` → Settings → Builds → Production branch: `main`.
   Build settings: root directory `sciencepedia`, build command
   `npm run cf:build`, deploy command `npx wrangler deploy`.
2. **Secret RUNTIME** — Dashboard → Worker `sciencepedia` → Settings →
   **Variables and secrets** (KHÔNG phải Builds → Build variables;
   biến build không dùng được lúc chạy — đó là nguyên nhân sự cố
   Batch 0). Chép từ Vercel Production, không dán vào chat:
   `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`,
   `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`,
   `AUTH_FACEBOOK_ID`, `AUTH_FACEBOOK_SECRET`, `RESEND_API_KEY`,
   `MAIL_FROM`, `MEILISEARCH_HOST`, `MEILISEARCH_MASTER_KEY`,
   `NEXT_PUBLIC_MEILISEARCH_HOST`, `NEXT_PUBLIC_MEILISEARCH_SEARCH_KEY`,
   `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`,
   `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_R2_BUCKET`,
   `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`,
   `UNSPLASH_ACCESS_KEY`, `NEXT_PUBLIC_ASSET_BASE_URL`.
   (`NEXT_PUBLIC_SITE_URL` + `SCIENCEPEDIA_RUNTIME` + `CRON_OWNER` đã
   khai trong `wrangler.jsonc` vars, không cần đặt tay.)
   **Type:** biến nhạy cảm (chuỗi kết nối DB, mọi `*_SECRET`/`*_KEY`,
   `AUTH_SECRET`) đặt type **Secret**; biến công khai
   (`NEXT_PUBLIC_*`, `MAIL_FROM`, host/bucket) type Variable cũng được.
   `keep_vars: true` trong `wrangler.jsonc` giữ cả hai loại qua deploy —
   trước khi có nó, Variable đặt tay bị xoá sau mỗi lần Builds deploy
   (chỉ Secret sống sót). Đặt xong một lượt rồi mới deploy/smoke-check;
   nếu nghi biến đã bị xoá bởi deploy cũ, đặt lại toàn bộ danh sách
   trên rồi kiểm `/api/health`.
   Từ 2026-12-28 thêm `CRON_SECRET` (cùng giá trị với `.env` của máy chạy
   `npm run revalidate`): thiếu nó thì thư nhắc bầu trời không gửi.
   Biến tuỳ chọn (code có mặc định, chép nếu Vercel đang đặt):
   `ANTHROPIC_MODEL`, `GEMINI_MODEL`, `OPENROUTER_MODELS`,
   `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_NASA_API_KEY`,
   `NEXT_PUBLIC_ALADIN_SCRIPT_URL`, `NEXT_PUBLIC_HUMAN_ATLAS_BASE_URL`.
3. **Biến BUILD** (Builds → Build variables) giữ riêng cho bước dựng:
   build dựng trang tĩnh có truy vấn DB nên `DATABASE_URL`/`DIRECT_URL`
   phải có ở build như trên Vercel hiện nay. Có ở build không thay
   được secret runtime ở bước 2 — cần cả hai chỗ.
4. OAuth callback: thêm redirect URI của URL preview vào GitHub/Google/
   Facebook app (giữ nguyên URI Vercel), nếu không đăng nhập preview hỏng.
5. Sau khi đặt secret + deploy: chạy `npm run smoke:content` và mở
   máy thật kiểm trang chủ/bài viết/từ điển. Chỉ cắt DNS/domain khi
   smoke-check đạt cả hai host.

## Tên miền + canonical/noindex

Từ 2026-12-21 production là `sciencepedia.vn` (mua tại iNET, nameserver
Cloudflare, custom domain gắn Worker `sciencepedia`); `www` chuyển 308 về
apex trong Worker (`worker/host-redirect.mjs`). `workers.dev` giữ chạy
song song làm đường lui và vẫn noindex. Canonical/sitemap/OG chốt về
`https://sciencepedia.vn` trong `src/lib/utils.ts` (`siteBaseUrl`) vì biến
build `NEXT_PUBLIC_SITE_URL` từng trỏ host Vercel. OAuth: thêm callback
`https://sciencepedia.vn/api/auth/callback/github` và
`.../callback/google` (và `.../callback/facebook` nếu bật) vào app tương
ứng, giữ URI cũ.

Quyết định Batch 0 (delta audit A4): **workers.dev mang
`X-Robots-Tag: noindex`** (middleware, `src/lib/host-robots.ts`) trong
suốt dual-run — bản preview không được là bản duy nhất index được.
Cắt chuyển nguyên tử sang tên miền thật thì đổi `NEXT_PUBLIC_SITE_URL`
theo domain trong cùng lượt; host phục vụ không còn là workers.dev nên
header noindex tự hết, không cần sửa mã. Không cắt DNS/index trước khi
smoke-check nội dung đạt.

## Cache: asset tĩnh bất biến + HTML ẩn danh (delta audit A2/A6)

- **A2 — `/_next/static/*` bất biến trên Cloudflare.** Asset mang dấu
  vân nội dung được binding ASSETS phục vụ trước Next handler, nên
  `headers()` trong `next.config.ts` không chạm được vào chúng.
  Đường chính thức của OpenNext là `public/_headers` (chép vào
  `.open-next/assets` lúc build, Static Assets áp header) — khai
  `/_next/static/*` → `Cache-Control: public, max-age=31536000,
  immutable`, khớp Vercel. Wrapper Worker
  (`worker/cache-headers.mjs`) giữ làm lớp dự phòng; đo live sau
  #458 cho thấy Static Assets phục vụ chunk trước Worker nên
  wrapper một mình không đủ, và `run_worker_first` làm hỏng Workers
  Builds (#459) nên không dùng. Kiểm chứng sau deploy:
  `curl -sI <host>/_next/static/chunks/<chunk>.js` phải thấy
  `immutable` ở cả hai host.
- **A6 — HTML `private, no-store`: gốc rễ là `loading.tsx`.** Đo
  2026-12-16 cả hai host: mọi trang HTML (kể cả `/vi/privacy`,
  `/vi/series`) trả `private, no-cache, no-store` + Vercel `MISS`,
  dù nhiều trang khai `revalidate` ISR và bảng route build hiện
  `● SSG`. Chẩn đoán bằng build cục bộ với `dynamic = "error"` trên
  `/vi/privacy`: route dùng `headers()`. Thủ phạm: mọi `loading.tsx`
  gọi `getTranslations("common")` không locale (loading không nhận
  params) — next-intl phải đọc header `x-next-intl-locale` qua
  `headers()`, dynamic API đó kéo toàn bộ segment xuống render động.
  Đã sửa: nhãn tải song ngữ tĩnh (`route-loading.tsx`, test khoá
  `route-loading.test.ts` cấm next-intl server trong loading), và
  locale tường minh ở cây layout (`ClientMessagesProvider`,
  `SiteFooter`, `SearchHeaderForm`) thay vì `getLocale()`/
  `getMessages()` không locale. Sau sửa, build cục bộ (DB giả) đã
  thật sự prerender `/vi/categories` và chỉ hỏng vì DB giả không
  nối được — trước sửa trang đó lặng lẽ rơi xuống dynamic. Kèm theo:
  middleware next-intl không còn đặt cookie `NEXT_LOCALE`
  (`localeCookie: false`, `src/i18n/routing.ts`) — với
  `localePrefix: "always"` + `localeDetection: false` cookie không
  quyết định gì, mà phản hồi mang `Set-Cookie` thì CDN không đệm
  dùng chung cho khách ẩn danh được. Kiểm chứng sau deploy:
  `curl -sI <host>/vi/series` phải hết `private, no-store` (Vercel:
  `public, s-maxage=…` + `HIT`/`PRERENDER` ở lượt sau), và không còn
  `Set-Cookie: NEXT_LOCALE`.

## Kho cache R2 của OpenNext (2026-12-25, 503 vì trần CPU gói Free)

Workers Cache chỉ che lượt mở lặp lại. Lượt đầu ở mỗi vùng vẫn dựng cả trang
trên Worker, kể cả trang đã dựng sẵn lúc build, vì cấu hình cũ không gắn kho
cache nào. Đo CPU mỗi lượt (`wrangler tail`, `cpuTime`):

| Tình huống | CPU |
|---|---|
| Không có kho (production trước đó) | 196–1.361 ms |
| Lấy từ kho, isolate ấm | trung vị 12 ms, p90 17 ms |
| Lấy từ kho, isolate vừa khởi động | trung vị 38 ms, p90 62 ms |

Vẫn nhỉnh hơn 10 ms, nhưng trần của Cloudflare chịu được vượt nhẹ: tải đều 3
lượt/giây trong 75 giây, 225/225 trả 200. Thứ sinh 503 là **nhiều lượt nặng dồn
vào nhau**, và khi ấy trang nhẹ cũng bị cắt theo. Từ đó có ba quyết định:

- **Tag hết hạn thì trả bản cũ rồi dựng nền** (`worker/serve-stale.mjs`), không
  dựng ngay lúc người đọc chờ. Tag `articles` nằm trên 583/663 trang; để mặc
  định thì sau một lần sửa bài có 10/80 lượt mở trả 503, sửa xong 0/160. Chỉ gắn
  ở `middleware.override`; gắn cả phía server là nướng lại dữ liệu cũ.
- **Dựng nền từng trang một** (`MAX_REVALIDATE_CONCURRENCY`,
  `NEXT_CACHE_DO_QUEUE_MAX_REVALIDATION` = 1). Tăng lên cho nhanh là 503 quay lại.
- **Dựng hết bài viết và thuật ngữ lúc build**, chỗ duy nhất không có trần CPU.
- **`/articles` và `/tools` không đọc `searchParams`**: số trang và chế độ xem đi qua
  `rewrites()` sang route tĩnh. Chỉ `articles/filter` (bộ lọc × số trang, quá nhiều tổ
  hợp) còn dựng theo yêu cầu, edge đệm.

Đánh đổi: sau khi sửa bài, lượt mở đầu tiên còn thấy bản cũ. Edge vốn đã đệm 30
phút nên độ trễ người đọc thấy gần như không đổi.

**Thời gian build.** Dựng hết trang nghĩa là máy build hỏi CSDL (Seoul) hàng
nghìn lần. Engine mặc định của Prisma tốn 5 vòng mạng mỗi truy vấn qua pooler,
`pg` adapter chỉ 1, nên `next build` cũng đi adapter (`prisma-runtime.ts`). Trước
đó bước dựng trang từng mất 13 phút, cả bản deploy 18 phút. Thêm nhiều trang tĩnh
thì xem lại số này.

**Mạng nghẽn lúc build.** Build của PR #568 (2026-12-28) hỏng vì đường mạng tới
CSDL nghẽn chừng nửa phút, đúng lúc dựng `/sitemap.xml`. `staticGenerationRetryCount`
gọi lại gần như tức thì nên không cứu được. Lúc build, truy vấn đứt kết nối nay tự
thử lại giãn dần (`build-db-retry.ts`), và mỗi trang có 300 giây thay vì 60.

**Vận hành.** `wrangler deploy` tự nhận ra dự án OpenNext, nạp kho rồi mới đẩy
Worker; nạp hỏng thì không deploy, bản cũ chạy tiếp. Mỗi bản ~230 MB, cron hằng
ngày giữ 5 bản mới nhất (`worker/prune-builds.mjs`). Migration Durable Object
`v1` là một chiều: `wrangler rollback` không lùi được về bản trước nó, muốn bỏ
thì revert commit rồi deploy lại, giữ nguyên mục `migrations`.

## Workers Cache — đệm HTML ở edge (2026-12-18, Error 1102)

Trang chủ Cloudflare trả Error 1102 (vượt CPU 10ms/request gói Free)
sáng 2026-12-18: HTML có `s-maxage` nhưng edge không đệm (không có
`cf-cache-status`), mỗi lượt `/vi` Worker render lại, TTFB đo
3,5–5,1s. Cache API `caches.default` không cứu được: tài liệu
Cloudflare ghi thao tác Cache API trên `*.workers.dev` không có tác
dụng. Đường đúng là **Workers Cache** (`"cache": { "enabled": true }`
trong `wrangler.jsonc`, cần Wrangler ≥ 4.69 — repo đang 4.173):
Cloudflare kiểm tra cache trước khi chạy Worker, đi theo Worker nên
chạy cả trên workers.dev, hit thì Worker không chạy và không tốn CPU.

Chính sách ở `worker/edge-cache.mjs` (test `edge-cache.test.mjs`):
trang ISR công khai (`s-maxage`) nhận
`cloudflare-cdn-cache-control: public, max-age=<s-maxage>,
stale-while-revalidate=86400, stale-if-error=86400` — đổi s-maxage
thành max-age vì Workers Cache không phục vụ stale cho phản hồi mang
s-maxage; hết tươi trả bản cũ ngay + làm mới nền, lượt làm mới lỗi
(1102/5xx) vẫn trả bản cũ. Đường `/api/`, admin/profile/bookmarks/
login/search ép `no-store` tầng CDN (các route này vốn đã
`private, no-store`). `cross_version_cache` bật từ 2026-12-21: bản đệm
sống qua deploy, đổi lại nội dung mới không tự áp ngay. Trang công cụ/pháp
lý giữ tươi 6 giờ, nên từ 2026-12-28 workflow `warm-micro-world-cache.yml`
gọi `POST /__deploy/refresh` sau mỗi deploy để đánh dấu cũ mọi trang HTML
(gồm trang nội dung: HTML cũ gọi tệp JS đã xoá thì trang hỏng)
(`worker/deploy-refresh.mjs`; dùng `invalidate`, đừng đổi sang `purge`:
purge làm lạnh mọi colo cùng lúc, tức là 503 của 21/12). Nút Purge trên
dashboard không chạm tới Workers Cache. R2 incremental cache của OpenNext
bật từ 2026-12-25, xem mục trên.

**HTML cũ gọi tệp JS đã mất vẫn xảy ra trong vài phút sau deploy** (2026-12-31,
`/earth-explorer` đứng ở "Đang dựng quả địa cầu…"): lệnh đánh dấu cũ chạy sau deploy
hơn 2 phút, và lượt mở đầu tiên sau đó vẫn nhận bản cũ. Không rút ngắn được bằng purge
(503), nên trang phải tự cứu: `BOOT_GUARD_SCRIPT` (`src/lib/chunk-reload.ts`) nhúng trong
`<head>`, vì tự chữa trong React vô dụng khi chính tệp khởi động React bị mất. Đo bằng cách
chặn từng tệp khởi động: 23/28 tệp làm trang chết hẳn. Kèm theo, 404 của
`/_next/static/*` phải `no-store` (`worker/cache-headers.mjs`): `_headers` gắn `immutable`
cho cả 404, edge nhớ lỗi một năm.

Quota cần theo dõi: khi bật Workers Cache, **mọi** request kể cả
asset tĩnh (vốn miễn phí) tính vào trần 100.000 request/ngày gói
Free; CPU chỉ tính khi miss/bypass. Xem Worker → Metrics trên
dashboard; chạm trần request thì cân nhắc Paid bằng số đo.

Kiểm chứng sau deploy: gọi `/vi` hai lượt, lượt hai phải có
`cf-cache-status: HIT` (hoặc UPDATING/STALE) và TTFB giảm rõ;
`/vi/profile` phải `BYPASS`.

## Giới hạn gói Free cần theo dõi

~100.000 request/ngày, CPU/request thấp, giới hạn kích thước Worker,
~3.000 phút build/tháng. Đo kích thước bundle sau mỗi lần build lớn;
vượt thì cân nhắc Workers Paid ($5/tháng) bằng số đo, không đoán.

## Hyperdrive — đường DB chính thức trên Cloudflare (2026-12-15)

Sau khi đặt đủ secret runtime, `/api/health` vẫn báo DB
`Connection terminated unexpectedly` (~600ms đều đặn) trong khi
`target` cho thấy chuỗi đúng dạng hoàn toàn (host
`*.pooler.supabase.com`, cổng 6543, username `postgres.<ref>`,
mật khẩu có mặt). Đây là lỗi tầng TLS: `pg` + `pg-cloudflare` dùng
`startTls()` của workerd nối Supavisor, phía pooler đóng kết nối sau
handshake mà không trả ErrorResponse (sai mật khẩu sẽ cho lỗi auth rõ
ràng, không phải thông điệp này). Mã đã hỗ trợ **Hyperdrive**: nếu
Worker có binding `HYPERDRIVE`, Prisma nối qua chuỗi của Hyperdrive
(pool + TLS phía Cloudflare giữ, chặng Worker→Hyperdrive không TLS);
chưa có binding thì giữ đường `DATABASE_URL`. `/api/health` báo
`via: "hyperdrive" | "database-url"`.

Đã thực hiện 2026-12-15: chủ tài khoản tạo config `sciencepedia-db`
(caching tắt, origin session pooler cổng 5432), binding `HYPERDRIVE`
khai trong `wrangler.jsonc`. Lượt deploy đầu hỏng ở bước deploy (build
xong): OpenNext gọi `getPlatformProxy()` (giả lập local) và wrangler
ném lỗi `no local hyperdrive connection string` vì binding thiếu cả
`localConnectionString` lẫn `remote: true`. Khắc phục không cần thêm
secret: khai `localConnectionString` giữ chỗ localhost trong
`wrangler.jsonc` (chỉ dùng cho giả lập local lúc deploy/dev; Worker đã
deploy dùng config ID phía Cloudflare). Chạy local nối DB thật thì đặt
env `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` (đè lên
giữ chỗ), không commit chuỗi thật. Các bước gốc dưới đây giữ làm hồ sơ:

1. Cloudflare → Workers & Pages → **Hyperdrive** → Create configuration.
   Origin: host **session pooler** `aws-<n>-<region>.pooler.supabase.com`
   cổng **5432** (IPv4; direct `db.<ref>.supabase.co:5432` là IPv6-only),
   database `postgres`, username `postgres.<ref>`, mật khẩu DB.
   (Lấy đúng các giá trị này từ chuỗi Transaction pooler trong Supabase
   → Connect → ORM, chỉ đổi cổng 6543 → 5432.)
2. Gửi lại **Hyperdrive config ID** (không phải secret) để khai binding
   vào `wrangler.jsonc`:
   `"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<id>" }]`
   — binding đặt tay trên dashboard có thể bị deploy ghi đè, khai trong
   file mới bền.
3. Deploy xong kiểm `/api/health`: `database.ok: true`,
   `via: "hyperdrive"`, rồi `npm run smoke:content` hai host.

`DATABASE_URL` runtime vẫn giữ (build + đường dự phòng), không xoá.
