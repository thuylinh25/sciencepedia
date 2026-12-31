# Kiến trúc

Ghi lại **vì sao** hệ thống được dựng như hiện tại. Cấu trúc code thì đọc code;
file này chỉ giữ những quyết định mà đọc code không suy ra được.

Cập nhật: 2026-09-02

---

## Truy cập dữ liệu

**Prisma, không phải Supabase client.** Supabase chỉ còn là PostgreSQL host;
ảnh ở Cloudflare R2. `@supabase/supabase-js` đã gỡ khỏi dependencies (2026-12-14).

`DATABASE_URL` trỏ Transaction pooler (6543), `DIRECT_URL` trỏ Direct connection
(5432). `prisma migrate deploy` cần `DIRECT_URL` — pooler không chạy migration được.

Khoá ghi R2 (`CLOUDFLARE_R2_SECRET_ACCESS_KEY`) chỉ đọc trong module có `import "server-only"` (`src/lib/storage.ts`).

---

## Rendering

**Static/ISR mặc định. Route nội dung không dùng SSR.** Thân bài, citation,
metadata phải có trong HTML đầu tiên — không fetch nội dung phía client.

**Server Component mặc định.** `'use client'` đặt ở lá, kèm comment lý do.

### Sửa dữ liệu thẳng trên Supabase thì trang không tự đổi

Trang bài đặt `revalidate = 300` và được prerender. Một `UPDATE` chạy tay
trong Supabase không đi qua code, nên Next không biết là đã có gì khác: bản
HTML cũ còn được phục vụ tới năm phút, và vì stale-while-revalidate, lượt truy
cập đầu tiên sau khi hết hạn **vẫn** nhận bản cũ — lượt sau mới thấy bản mới.

Ghi lại vì cái bẫy này đã tốn một lượt chẩn đoán: thêm `sketchfabModelId` vào
một bài, mở trang không thấy model 3D, và kết luận đầu tiên là code hỏng.

Muốn thấy ngay: `npm run revalidate -- --slug <slug>` (gọi `POST /api/revalidate`
với `Authorization: Bearer $CRON_SECRET`, body `{"slugs":[...]}`). Route chỉ nhận
slug rồi tự dựng đường dẫn cho từng locale — nhận `path` thô là để người gọi quyết
định cái gì bị xoá khỏi cache. Dùng chung `CRON_SECRET` vì cùng một loại quyền (bắt
máy chủ làm việc nặng theo yêu cầu); thêm biến môi trường thứ hai chỉ tạo thêm một
thứ để quên đặt.

### Một cơ chế invalidation cho mọi đường ghi bài (2026-10-01)

`revalidateArticles(slugs)` (`src/server/revalidate-articles.ts`) là đường DUY NHẤT:
form quản trị, API bài viết, cron đồng bộ nguồn gọi thẳng; script chạy ngoài Next
(`publish.ts`, `links:fix`, `links:reading`, `covers:mirror`, `images:credit`,
`rename:slug`, `recrop-cover`, `strip-draft-artifacts`) gọi `revalidateSite()`
(`scripts/revalidate-site.ts`) → `/api/revalidate` → cùng hàm đó. Phạm vi: tag
`articles` (trang chủ, `/categories`), `/[locale]`, `/[locale]/articles`, và trang
từng slug ở cả hai ngôn ngữ — không đụng menu, footer, trang tĩnh.

Trang bài phải revalidate bằng **đường dẫn thật** (`/vi/articles/<slug>`). Dạng cũ
`revalidatePath("/[locale]/articles/<slug>", "page")` sinh tag
`_N_T_/[locale]/articles/<slug>/page`, không khớp tag ngầm `_N_T_/vi/articles/<slug>`
của trang nào — sửa bài qua form từng chỉ hiện ra khi hết TTL 300 s. Dạng
`"/[locale]", "page"` thì đúng vì đó là CẢ route pattern, không trộn slug thật.

Script không ném lỗi khi revalidate hỏng hay thiếu `CRON_SECRET` trong `.env`: CSDL
đã ghi xong, chỉ in cảnh báo kèm lệnh chạy lại. Script viết mới mà ghi `Article` thì
gọi `revalidateSite()` ở cuối; script cũ, sửa tay trên Supabase → `npm run revalidate`.

### Build không cần database

Mọi `generateStaticParams` đều bọc `try/catch` trả `[]` khi truy vấn hỏng:

```ts
// src/app/[locale]/articles/[slug]/page.tsx
try {
  const slugs = await getPublishedSlugs();
  return slugs.slice(0, 10).map(({ slug }) => ({ slug }));
} catch (error) {
  console.warn("[build] bỏ qua prerender bài viết:", (error as Error).message);
  return [];
}
```

Hệ quả: `next build` chạy được với `DATABASE_URL` giả, chỉ prerender ít trang hơn.
Đã kiểm chứng 2026-09-02. Đừng "sửa" các khối try/catch này thành throw — chúng
là chủ ý, không phải nuốt lỗi cẩu thả.

### ISR phải tất định — Vercel tính ISR Write cho mọi output đổi (2026-10-01)

Vercel đo ISR Write theo đơn vị 8 KB, và **không tính** lượt tái dựng ra output
y hệt bản cũ. Nên chi phí ISR không nằm ở interval mà ở ba thứ nhân nhau: output
có đổi không, trang nặng bao nhiêu, bao nhiêu lần ghi. Audit 2026-10-01 (ISR Writes
340K/200K) tìm ra cả ba, đã sửa:

- **`now: new Date()` trong `i18n/request.ts`** bị next-intl serialize vào RSC/HTML
  mọi trang (`"now":"$D…"`) → mỗi lượt tái dựng là một write đầy đủ, kể cả /contact.
  Không chỗ nào dùng `now`. Đừng đặt lại; cần thời gian tương đối thì truyền `now`
  tại component. `sitemap.ts` cũng từng điền `new Date()` cho lastmod — nay chỉ in
  mốc thật từ CSDL, thiếu thì bỏ trống.
- **Layout chung dùng `getRootCategories`** (600 s, tag `articles`): dữ liệu cache ở
  layout đặt nhịp cho MỌI trang, nên /contact, /solar-system (khai 21600),
  /human-atlas (3600)… đều thành ISR 10 phút, và lưu một bài là cả site stale.
  Menu/footer nay dùng `getNavigationCategories` (4 trường, tag `categories`, 1 ngày).
  Quy tắc: **thứ gì đưa vào layout chung phải không phụ thuộc bài viết.**
- **Mỗi deploy ghi lại mọi trang dựng sẵn**; 50 bài × 2 ngôn ngữ (~12 unit/bài vì
  messages toàn site nằm trong cả HTML lẫn `.rsc`) là 78% của ~1.500 unit/build, với
  ~10 deploy/ngày. Nay dựng sẵn 10 bài.

- **Lượt đọc in trong HTML trang bài** (số ở đầu bài, số trên thẻ "Bài liên quan",
  thẻ liên quan sắp theo `views`) — và tệ hơn, `incrementViews` dùng
  `prisma.article.update` nên `@updatedAt` bị đóng dấu lại ở MỖI lượt đọc:
  `dateModified`, `article:modified_time`, lastmod sitemap đều đổi theo lượt đọc
  (64/95 bài "sửa" trong 48 giờ, không ai sửa). Nay: `UPDATE … RETURNING` bằng raw
  SQL, số hiển thị lấy từ phản hồi của chính lượt đếm (`ViewCounter`), trang bài
  không in lượt đọc ở đâu cả, liên quan sắp theo `publishedAt, id`. Thẻ bài ở trang
  chủ/danh sách VẪN in lượt đọc — các trang đó vốn tái dựng theo dữ liệu bài.

Trang chủ GIỮ `revalidate` 120 s (từ `getLatestArticles`). Đường ghi chính đã báo
invalidation (mục "Một cơ chế invalidation…"), nhưng chưa CHỨNG MINH được mọi đường:
script chỉ báo được khi `.env` có `CRON_SECRET` (2026-10-01 chưa có), ~30 script
sửa bài một lần (`apply-*`, `fix-*`, `seed`, `import-notion`…) và lệnh SQL tay trên
Supabase không báo. Nâng TTL khi `.env` máy chạy pipeline có `CRON_SECRET` và không
còn đường ghi nào ngoài danh sách đó.

Kiểm tính tất định: so hai lượt tái dựng có CÙNG build ID (`"b":"…"` trong RSC) —
khác build ID là đang so hai deploy, không phải hai lượt tái dựng.

---


### Hero trang chủ: hình vẽ, không phải WebGL

Chốt 2026-09-13, đảo lại quyết định trước đó.

Thiên hà ở hero từng là `GalaxyScene` — chính mô hình three.js của trang
/milky-way. Nay là một SVG tự vẽ (`hero-galaxy-art.tsx`), sinh toạ độ cánh xoắn
từ công thức `r = a·e^(bθ)` và quay bằng CSS.

Ba lý do, xếp theo thứ tự quan trọng:

1. **Vài trăm KB three.js rời khỏi vùng LCP của trang nhiều người mở nhất.** Ba
   lớp phòng vệ cũ (dynamic import, chỉ mount sau hydrate, `lowPower`) là cách
   sống chung với chi phí đó; bỏ hẳn thì không phải sống chung nữa.
2. **Hình có mặt trong HTML đầu tiên**, không còn quãng chờ hydrate mà người
   xem đọc ra là "ảnh chưa tải xong".
3. **Điều khiển được màu và độ sáng** mà không phải sửa cảnh đang dùng ở
   /milky-way — nơi màu là màu KHOA HỌC và không được chỉnh cho đẹp.

Mô hình 3D thật vẫn ở /milky-way, có đường dẫn từ hero và từ lưới "Khám phá
tương tác". Số ngẫu nhiên trong hình đi qua bộ sinh có hạt giống cố định:
`Math.random()` ở đây là một lỗi hydration trên chính khối chiếm phần lớn màn
hình đầu tiên.

---
## Đếm lượt đọc — vì sao đếm từ trình duyệt

Trang bài viết đặt `revalidate = 300` và được prerender sẵn, nên phần lớn lượt
truy cập được phục vụ thẳng từ cache. Server component không chạy lại, `after()`
cũng không chạy theo. Đếm trong server component cho ra **số lần trang được dựng
lại**, không phải lượt đọc — đo thực tế: sáu lượt truy cập liên tiếp, con số đứng
nguyên.

Luồng hiện tại:

```
view-counter.tsx (client, lá — đếm VÀ hiển thị)
  → POST /api/articles/[id]/view
  → incrementViews()  UPDATE … RETURNING "views" (raw SQL, không chạm updatedAt)
  ← { views }
```

Con số không nằm trong HTML ISR (xem "ISR phải tất định"); chốt `sessionStorage`
giữ luôn con số nên F5 hiện lại mà không gọi máy chủ. Không có JS thì không thấy
lượt đọc — chấp nhận, nó không phải nội dung.

Hai lớp chặn lạm dụng: chốt `sessionStorage` phía trình duyệt (F5 không cộng thêm)
và rate limit theo IP trong route. Bộ đếm rate limit nằm trong RAM, không phải
Postgres — thiệt hại tối đa nếu bị lạm dụng chỉ là con số hiển thị bị thổi, không
đáng một lệnh ghi DB mỗi request.

**Trạng thái dữ liệu 2026-09-02:** `views` = 0 trên toàn bộ bài. Không phải cơ chế
hỏng — project Vercel mới tạo ~24 giờ trước, chưa có lưu lượng. Đừng kết luận
"hệ thống không đo" khi thấy cột này rỗng.

**Dữ liệu cũ (2026-10-03):** `scripts/restore-updated-at.ts` hạ `updatedAt` bị lượt
đọc đẩy lên về mốc Revision mới nhất (hoặc `publishedAt`). Lần sửa chỉ đụng bản
tiếng Anh mà không sinh Revision sẽ mang mốc sớm hơn thực tế — nên mọi script ghi
bản dịch phải kèm `revision.create`.

---

## SEO: bản `/en` chưa dịch không phải một trang riêng (2026-10-03)

Bài thiếu `contentEn` vẫn render ở `/en` (nội dung tiếng Việt + thông báo "chưa có
bản dịch") để link không chết. Với máy tìm kiếm đó là bản sao của `/vi` mang nhãn
tiếng Anh, nên: canonical trỏ `/vi`, hreflang chỉ khai `vi` ở CẢ HAI trang (khai báo
phải hai chiều), sitemap bỏ URL `/en`, và `<article lang="vi">`. Một điều kiện duy
nhất — `isFallback()` / `getUntranslatedSlugs()` — dịch xong là bản `/en` tự vào chỉ
mục, không cần sửa gì. Đừng đổi sang `noindex`: canonical còn chuyển tín hiệu về bản
`/vi`, `noindex` thì vứt.

`seoTitle`/`seoDescription`/`seoKeywords` chỉ có tiếng Việt → chỉ dùng ở `/vi`;
`/en` lấy `titleEn`/`summaryEn`. Tiêu đề quá 60 ký tự khi cộng ` · Sciencepedia`
thì bỏ hậu tố (`title.absolute`) thay vì để Google cắt mất phần mang nghĩa.

### JSON-LD và các trang danh sách (2026-10-03)

- **Ban biên tập là `Organization`, không phải `Person`.** Lý do ở
  `docs/content-rules.md`, mục "Byline người duyệt". `reviewedBy` và
  `lastReviewed` gắn vào `WebPage`, vì schema.org chỉ định nghĩa chúng cho
  `WebPage`; gắn vào bài thì trình kiểm tra bỏ qua. `dateReviewed` không có
  trong chuẩn nên đã bỏ.
- **Khai thì phải hiện.** `dateModified` khai cho mọi bài, nên ngày cập nhật
  hiện trên trang (ẩn khi trùng ngày đăng). `lastReviewed` lấy mốc mới hơn
  giữa thẩm định và `lastVerifiedAt`, nên ngày đối chiếu nguồn cũng hiện.
- **`?page=N` tự canonical** và có số trang trong tiêu đề. Canonical về trang
  1 bảo Google rằng trang 2 là bản sao, và những bài chỉ được liệt kê từ trang
  2 trở đi mất đường dẫn nội bộ.
- **Danh mục chưa có bài thì `noindex` và rút khỏi sitemap**, cùng một điều
  kiện (`_count.articles`, có cộng cả bài của danh mục con).
- **`ImageObject.license` chỉ phát khi ghi công trỏ về trang tệp trên
  Commons.** Đoán giấy phép từ tên kho ảnh (vd. "Unsplash thì là Unsplash
  License") sai với ảnh trả phí, mà khai sai giấy phép tệ hơn không khai.

### IndexNow nằm trong `revalidateArticles`, không nằm trong `publish.ts`

"Trang bài này vừa đổi" là một sự kiện duy nhất, và mọi đường ghi bài đã đi qua
`revalidateArticles`: form quản trị, cron, và script qua `/api/revalidate`.
Gắn IndexNow vào `publish.ts` sẽ bỏ sót đường form, mà form lại là đường xuất
bản tay của chủ sản phẩm. Thông báo gửi trong `after()` nên form không phải
chờ một API bên ngoài, và chỉ gửi khi `VERCEL_ENV=production`. Khoá IndexNow
không phải bí mật: giao thức bắt nó nằm công khai ở `public/<khoá>.txt`. Đổi
khoá thì phải đổi cả hằng `INDEXNOW_KEY` lẫn tên tệp. Google không dùng
IndexNow, nên với Google vẫn chỉ có sitemap và Search Console.

### Alt ảnh bìa: cột riêng, tả ẢNH, trống thì `alt=""`

`Article.coverImageAlt`/`coverImageAltEn` (migration
`20261003180000_article_cover_alt`). Thiếu thì render `alt=""`, tức coi là ảnh
trang trí, chứ không lấy tiêu đề bài làm alt: tiêu đề nằm ngay bên dưới, và
trình đọc màn hình sẽ đọc nó hai lần. Bản `/en` không rơi về alt tiếng Việt,
vì như thế trình đọc màn hình đọc sai thứ tiếng. Alt tả đúng cái ảnh cho thấy,
kể cả khi ảnh lệch bài. Chỗ sửa khi đó là thay ảnh, và thay ảnh thì phải xoá
alt cũ.

### Mô tả ảnh bìa tự động (2026-10-08)

Form bài viết tự điền hai ô alt: chọn ảnh (tải lên, hoặc rời ô dán URL) thì gọi
`POST /api/admin/cover-alt`; bấm Lưu thì `fillCoverAlt` làm lại cho ô còn trống.
Gemini NHÌN ảnh (`describeCover`, `src/server/cover-alt.ts`) — không đọc tiêu đề
hay thân bài, vì alt tả ảnh, kể cả ảnh lệch bài.

**Vì sao AI được ghi alt vào CSDL, trong khi giải thích thuật ngữ do AI thì không**
(mục "Thuật ngữ" bên dưới). Giải thích thuật ngữ là nhận định khoa học, sinh lúc
người đọc bấm, không ai đọc trước khi nó lên trang. Alt tả một tấm ảnh — thứ người
biên tập đang nhìn ngay cạnh ô — và hiện trong form chưa lưu, kèm dòng "Mô tả do AI
tạo — kiểm lại trước khi lưu". Prompt cấm nêu nhận định ngoài cái ảnh cho thấy, cấm
đoán tên khi ảnh không tự nói. Riêng lượt điền lúc Lưu thì không ai kịp đọc: nó chỉ
chạy cho ô người biên tập để trống, và đổi lại là một ảnh có alt thay vì `alt=""`.

**Không bao giờ ghi đè chữ người gõ.** Tự động chỉ điền ô trống; ô đang mang đúng alt
của ảnh trước (nạp từ CSDL, hoặc AI vừa điền, chưa ai sửa) thì khi đổi ảnh bị xoá rồi
tạo lại — vì nó tả ảnh cũ. Lúc Lưu cũng vậy: ảnh bìa khác CSDL mà alt gửi lên bằng y
alt cũ trong CSDL thì coi là alt của ảnh cũ (`altFieldsToFill`). Ghi đè có chủ ý chỉ
qua nút "Tạo lại mô tả".

**Hỏng thì vẫn lưu, và trống hơn sai.** Thiếu khoá, 429, ảnh hỏng, đầu ra không qua
Zod → `null`, không ném. Alt cũ của ảnh đã thay mà tạo lại hỏng thì ghi `null`, không
giữ alt sai. Đầu ra quá 250 ký tự bị loại cả cặp chứ không cắt cụt.

---

## Đếm lượt xem theo mô hình — bộ đếm công khai cho các trang công cụ (2026-10-27)

Bảng `ToolViewStat`, một hàng mỗi công cụ, là phía công khai của các trang mô
hình — đối trọng của `Article.views` cho bài viết, và tách khỏi
`ContentActivity` (lịch sử từng người đã đăng nhập, riêng Human Atlas còn
theo từng cấu trúc/góc nhìn nên không cộng thành "mô hình được xem bao nhiêu"
cho toàn bộ khách được).

- **Khoá là id trong registry** (`src/lib/models.ts`), không phải hàng CSDL:
  các mô hình không có bảng riêng, registry trong code là nguồn sự thật. Tên
  và màu cũng lấy từ registry/tiêu đề trang lúc hiển thị — bảng chỉ giữ con số,
  đổi tên công cụ không phải sửa CSDL.
- **Đếm từ trình duyệt** như lượt đọc bài (`ToolViewTracker` →
  `POST /api/tools/[id]/view` → `incrementToolViews`), vì trang công cụ cũng
  prerender/ISR. Cộng bằng một câu `INSERT … ON CONFLICT` (lượt đầu tạo hàng),
  không `prisma.upsert` — cùng lý do đua ghi ở mục "Lịch sử xem".
- **Route chỉ nhận id có trong registry** (`isToolViewId`). Endpoint công
  khai mà nhận id tuỳ ý thì mỗi id bịa là một hàng rác vĩnh viễn; danh sách
  đóng cũng làm công cụ mới thêm vào registry là tự được đếm.
- **Hiển thị duy nhất ở bảng tổng quan admin** ("Lượt xem theo mô hình").
  Trang công cụ không in số lượt xem, nên tracker không cần giữ con số như
  `ViewCounter` — chỉ cần chốt `sessionStorage` chống F5 cộng lại.

## Lịch sử xem — một hàng mỗi (người, nội dung), server quyết lượt xem (2026-10-03)

Bảng `ContentActivity`, tách khỏi `Article.views`: `views` là bộ đếm công khai cho
cả khách; lịch sử xem chỉ có người đã đăng nhập và chỉ ADMIN đọc.

- **Upsert, không log.** UNIQUE (userId, contentType, contentId) + `INSERT … ON
  CONFLICT` trong một câu SQL — hai tab ghi đồng thời không tạo được hai hàng.
  `prisma.upsert` thì có: nó đọc rồi mới ghi, và ném P2002 khi đua.
- **Server quyết có cộng `viewCount` không**: chỉ khi lần xem trước cách >30 phút.
  Nhờ vậy client không phải nhớ gì qua lần tải trang — tải lại, tab thứ hai, mount
  lại đều không cộng. Đừng chuyển chốt này về `sessionStorage`: nó không thấy tab khác.
- **Nhịp gửi**: một "view" khi đủ ngưỡng (bài 5 giây, mô hình Atlas 3 giây, chỉ tính
  lúc tab hiện), rồi một "duration" mỗi lần rời đi (tab ẩn, `pagehide`, đổi nội dung).
  Không gửi theo nhịp giây. `sendBeacon`, không ai chờ — không nằm trên đường render.
- **"Mô hình" của Atlas** = cấu trúc đang mở bảng chi tiết, hoặc góc nhìn đang chọn,
  SAU khi cảnh đã tải (`usable`). Atlas không có bảng trong CSDL, nên `contentId` là
  `structure:<FMA>` / `view:<id>` và tên lưu vào `label` lúc xem.
- **Bảng Users**: một `groupBy` cho cả trang, không N+1. RLS bật không policy để
  PostgREST của Supabase không phơi bảng này.

---

## Knowledge graph

Schema đã có và **đã apply lên prod**: `Entity`, `Relationship`, enum `EntityType` /
`RelationType` (gồm `PREREQUISITE_OF`) / `FactCheckState`. `Article.entityId` nullable.

Query đã viết sẵn trong `src/server/queries.ts`: `getPrerequisites()`,
`getRelatedByGraph()`.

**Nhưng graph đang rỗng.** Đo 2026-09-02 bằng `npm run graph:check`:

```
Entity: 0 · Relationship: 0 · Article: 35 · Article có entity: 0/35
```

Không có seed, không có script nào ghi vào `Entity`. Hệ quả: mọi tính năng dựa vào
graph (learning path, related-by-graph, prerequisite) hiện không có dữ liệu để chạy.
Việc phải làm trước là để `knowledge-architect` gắn 35 bài vào graph — dựng UI trước
sẽ ra trang rỗng.

Kiểm lại bất cứ lúc nào: `npm run graph:check` (chỉ đọc, không có lệnh ghi).

---

## Thuật ngữ `[[...]]` — định nghĩa đi cùng HTML, chi tiết đi theo cú bấm

Bảng `GlossaryTerm` (migration `20260917090000_glossary_term`). Trong bài viết
`[[động lượng góc]]` hoặc `[[khoá|nhãn]]`; khoá là `slugify` vế trái, khớp `slug`
hoặc `aliases` (lưu dạng slug).

- **Định nghĩa ngắn tra trên server lúc render** (`getGlossaryForMarkdown`), đi
  vào trang ISR qua props. Tooltip không fetch — rê chuột tức thì, không request
  nào chạm DB theo lượt đọc. Cùng luật "không fetch nội dung phía client".
- **Chi tiết + bài liên quan fetch khi bấm** (`GET /api/glossary/[slug]`, `s-maxage=300`).
  Được phép vì cùng nội dung có bản server-render ở `/[locale]/glossary/[slug]`
  (`DefinedTerm`, có trong sitemap) — cũng là `href` thật của thuật ngữ, nên
  crawler và người không bật JS không gặp 404.
- **Modal là chunk riêng** (`next/dynamic`), hâm khi tooltip mở. Bài có hàng chục
  thuật ngữ mà không ai mở modal thì không tải Dialog.
- **Trigger là `<a>`, không phải `<button>`**: internal link cho SEO + đường lui
  không-JS. Style nằm ở `globals.css` chứ không bằng utility — typography tô `a`
  ngoài layer (xem mục đệm ô bảng ở đó).
- **Giải thích AI không bao giờ được lưu** (`POST .../explain`). Chữ mô hình sinh
  chưa qua science-editor; lưu rồi phát lại là đưa nội dung chưa thẩm định lên trang
  bằng cửa sau. Client chỉ gửi slug — định nghĩa đọc từ DB và neo vào prompt, để
  endpoint không thành proxy LLM tự do. Rate limit khoá riêng `glossary:*`.
- **Hai đường ghi, một bảng**: `/admin/glossary` (EDITOR; xoá đòi ADMIN) và
  `prisma/seed-data/glossary.json` + `glossary:seed`. File vẫn là bản có NGUỒN,
  nhưng seed KHÔNG còn quyền đè vô điều kiện: mục nào trong CSDL đã khác file
  thì `--write` giữ nguyên và in ra lệch ở trường nào, vì lệch gần như luôn có
  nghĩa là biên tập viên vừa sửa tay — đè lên là xoá công của họ mà không có
  một dòng lỗi nào. File thắng chỉ khi gõ thêm `--force`.
- **Slug và alias không được đụng nhau giữa các mục**: `[[khoá]]` trùng thì bài
  hiện định nghĩa nào là may rủi theo thứ tự truy vấn, nên action chặn lúc lưu
  và chỉ đích danh mục đang giữ khoá đó.
- **Khoá không có mục từ hiện như chữ thường**, không phải tooltip rỗng. Liệt kê
  khoá còn thiếu: `npm run glossary:check` (chỉ đọc).

---

## Bản đồ bầu trời — thư viện ngoài không được đè lên phần còn lại

`/space-map` nhúng Aladin Lite v3 của CDS (Strasbourg). Ba quyết định ở đây
đều xoay quanh một câu hỏi: làm sao một thư viện ~1 MB sống trong site mà
không bắt các route khác trả giá.

### Nạp từ CDN, không qua npm

Gói npm kéo WebAssembly vào bundle của chúng ta — nặng cài đặt, nặng build,
nặng tracing của Vercel, cho một tính năng nằm ở đúng một route. CDN thì byte
chỉ đi qua dây khi có người mở route đó.

Đổi lại: phụ thuộc máy chủ ngoài, và phải tự viết type (`src/types/aladin.ts`).
CDS sập thì khung bản đồ hiện thông báo lỗi kèm nút thử lại, phần chữ của
trang vẫn nguyên vì nó là HTML server-render.

URL ghim được qua `NEXT_PUBLIC_ALADIN_SCRIPT_URL`. Mặc định là kênh `latest`,
nên vài method của Aladin khai `?` trong type — CDS có đổi tên giữa các bản
v3, và optional buộc chỗ gọi phải kiểm tra thay vì ném lỗi làm chết cả khung.

### Hai lớp hoãn, không phải một

`next/dynamic({ ssr: false })` mới chỉ tách chunk; nó vẫn tải chunk ngay khi
component render. Lớp thứ hai nằm ở `AladinViewer`: chunk chỉ được yêu cầu khi
khung cuộn tới gần tầm nhìn (`activation="visible"`, trang bản đồ) hoặc khi
người đọc bấm (`activation="click"`, khối nhúng trong bài viết).

Trong bài viết mặc định là bấm, không phải cuộn: ở đó bản đồ là phần phụ dưới
thân bài, và tiêu 1 MB băng thông của người chỉ muốn đọc chữ là lấy của họ thứ
họ không xin. Ai bật `saveData` thì luôn phải tự bấm, kể cả trên trang bản đồ.

Chỉ có `aladin-canvas.tsx` chạm `window.A`. Import tĩnh file đó ở bất cứ đâu
ngoài lệnh `dynamic()` trong `aladin-viewer.tsx` là phá đúng thứ nó sinh ra để
bảo vệ.

### Route tĩnh hoàn toàn — kể cả deep link

`/space-map` không đọc `searchParams`. Đọc là mất bản tĩnh, trong khi trang
này không có một truy vấn CSDL nào để mà cần dynamic. `?object=` được đọc
trong effect sau khi mount: HTML server và lần render đầu ở client giống hệt
nhau (không hydration mismatch), deep link vẫn tới đúng thiên thể, và kịp
trước cả lúc Aladin nạp xong.

`SkyMap` là Client Component nhưng vẫn SSR: tên, chòm sao, mô tả, toạ độ đều
nằm trong HTML đầu tiên kèm JSON-LD `ItemList`. Thứ duy nhất bị hoãn là khung
WebGL, mà khung đó không chứa chữ nào để index.

### Toạ độ lưu dạng chuỗi

`SkyObject.ra` / `.dec` là TEXT, không phải số. Catalog công bố toạ độ dạng
sexagesimal và biên tập viên chép nguyên chuỗi từ SIMBAD sang, nên cái nằm
trong CSDL đúng bằng cái đọc được ở nguồn — không có bước làm tròn chen vào
giữa, và đối chiếu lại là so chuỗi với chuỗi. Quy đổi sang độ nằm ở
`src/lib/sky-coords.ts`, một chỗ duy nhất.

`SkyObject` là bảng riêng chứ không phải bốn cột trên `Article`: cùng một
thiên thể xuất hiện trong nhiều bài, mà toạ độ thì chỉ có một bộ đúng. Nhân
bản nó ra từng bài là tạo sẵn chỗ cho hai bài nói hai toạ độ khác nhau về cùng
một vật.

Danh mục nằm ở cả hai nơi và điều đó là chủ ý: `sky-data.ts` phục vụ route
tĩnh, bảng `SkyObject` phục vụ khoá ngoại từ bài viết. `catalogId` là chỗ nối,
UNIQUE ở cả hai bên. Đồng bộ một chiều code → CSDL bằng `npm run sky:seed`;
không có chiều ngược lại, nên không có chuyện hai nguồn cùng tự nhận là đúng.

### Giải tên thiên thể

Ba đường, rẻ dần về sau: danh mục cứng (tức thì, biết tên tiếng Việt) → toạ độ
gõ tay (không cần mạng) → Sesame của CDS (mọi thứ còn lại trong SIMBAD).

Sesame gọi thẳng từ trình duyệt, không qua route của chúng ta: CDS trả
`Access-Control-Allow-Origin: *`, và bọc thêm một route handler thì mỗi lượt
tra cứu thành một lần chạy hàm serverless để chuyển tiếp 3 KB text. Nếu CDS
chặn origin hoặc đổi định dạng thì ô tìm kiếm rơi về danh mục cứng — vẫn dùng
được, không vỡ trang.

---

### Hành tinh không lấy ảnh từ survey bầu trời

Câu hỏi tự nhiên khi đã có Aladin: sao không lấy luôn ảnh hành tinh từ đó.
Không được, vì survey trong `SKY_SURVEYS` (DSS, 2MASS, WISE) chụp thiên cầu
theo RA/Dec cố định. Hành tinh chỉ đi ngang qua rồi bỏ đi, nên ảnh survey ở vị
trí hôm nay của Sao Hoả là ảnh đám sao nền phía sau nó. Chỗ nào hành tinh có
lọt vào khung thì nó cháy trắng — kính khảo sát phơi sáng cho vật thể mờ. Và
đường kính biểu kiến vài chục giây cung ở độ phân giải DSS chỉ ra vài chục
pixel.

Cũng vì thế hành tinh không nằm trong `SKY_TARGETS`: ghi một cặp RA/Dec cứng
cho Sao Hoả là ghi một điều sai ngay hôm sau. Vị trí thật đã có ở
`/solar-system`, lấy từ API Horizons của JPL, cache sáu giờ.

Thứ dùng được là HiPS **bề mặt** thiên thể của CDS (`alasky.cds.unistra.fr`,
khác máy chủ phát script) — hệ toạ độ gắn vào chính thiên thể, ảnh ghép từ tàu
thăm dò. Aladin Lite tự chuyển sang chế độ đó khi đọc thấy khoá `hips_body`
trong file properties, nên chỗ khởi tạo phải **thôi** ép `cooFrame: "ICRS"`;
đó là ý nghĩa của cờ `planetary` trên `SkyView`. CDS hiện có bề mặt cho Mặt
Trời, Sao Thuỷ, Sao Kim, Trái Đất, Sao Hoả, Sao Mộc, Sao Hải Vương — chưa có
Sao Thổ và Sao Thiên Vương, và hai thẻ đó chỉ có ảnh tĩnh.

### Ảnh tĩnh là lớp thứ nhất, không phải chỗ giữ chỗ

Thư viện ảnh Hệ Mặt Trời trên `/space-map` là Server Component thuần: ảnh chụp
thật từ NASA/ESA qua `next/image`, nằm trong HTML đầu tiên, không cần WebGL,
không cần JavaScript. Aladin chỉ chạy khi có người bấm — `activation="click"`
chứ không `"visible"`, vì lưới có chín thẻ và để chúng tự nạp khi cuộn tới thì
một lần cuộn hết trang là chín instance WebGL cùng sống.

Ảnh nào không phải ánh sáng nhìn thấy thì chú thích phải nói ra. Ảnh Mặt Trời
là cực tím, bề mặt Sao Kim là radar, bề mặt Sao Thuỷ là màu tăng cường — bày
chúng như màu mắt thấy là sai về khoa học, và người đọc không có cách nào tự
nhận ra. Đó là lý do `BodyPhoto`/`BodySurface` có trường `captionVi`/`captionEn`
bắt buộc chứ không để tuỳ chọn.

Ảnh bìa và bản đồ bề mặt của cùng một thiên thể phải là CÙNG bước sóng. Mặt
Trời từng vi phạm: bìa là một dải, bản đồ là 304 Å, nên bấm mở là mất hết
quầng sáng thấy trong ảnh và người xem tưởng bản đồ hỏng. Với Mặt Trời còn
thêm một điều phải nói trong chú thích mà hành tinh không cần: nó đổi bộ mặt
từng ngày, nên ảnh và bản đồ chụp khác ngày thì khác nhau là đúng.


### Toàn màn hình nuốt mất trang, nên bảng thông tin phải chở theo điều hướng

Ở toàn màn hình, khung Aladin là một lớp `position: fixed` phủ kín cửa sổ. Mọi
thứ nằm DƯỚI khung trên trang — tên thiên thể, toạ độ, bộ chọn khảo sát, chú
giải, danh sách thiên thể — biến mất đúng lúc người xem có nhiều chỗ nhất để
dùng chúng. Prop `fullscreenInfo` vì thế không phải chú thích: nó chở cả phần
điều hướng của trang.

**Đổi khảo sát KHÔNG được đi qua `goTo`.** `goTo` gọi kèm `setFoV` tính từ
`view.fovDeg` — mức phóng mặc định của mục tiêu, không phải mức người xem đang
dùng. Mà việc người ta làm với bộ chọn khảo sát là so sánh cùng một vùng trời
qua nhiều bước sóng: phóng sâu rồi bấm lần lượt DSS2 · 2MASS · AllWISE. Kéo về
khung rộng ban đầu mỗi lần bấm là giết chính phép so sánh đó. Khi chỉ có survey
đổi, `aladin-canvas` gọi thẳng `setSurvey`.

### Ba cái bẫy của nút toàn màn hình Aladin

CSS của Aladin đặt `.aladin-fullscreen` thành `position: fixed` phủ kín cửa sổ
nhưng **không đặt `z-index`**. Ba hệ quả, cả ba đều chỉ lộ ra khi khung bản đồ
nhỏ hơn màn hình — tức là ở lưới thẻ hành tinh, không phải ở trang bản đồ:

1. **Bị thẻ khác đè.** Không z-index thì lớp toàn màn hình xếp theo thứ tự DOM.
   `overflow: hidden` cũng không cứu được vì nó không cắt phần tử `fixed`.
   Khắc phục bằng một quy tắc `z-index` trong `globals.css` — và khung
   `AladinViewer` **không được** có `isolate`, vì stacking context riêng sẽ
   nhốt z-index đó lại bên trong thẻ.
2. **Đĩa hành tinh cụt hai cực.** `fov` của Aladin là bề RỘNG và bị chặn ở
   180° trong phép chiếu cầu. Khung 2:1 thì bề cao chỉ còn ~86°, trong khi đĩa
   rộng ~90°. Không con số fov nào cứu được, nên CSS ép khung toàn màn hình
   của bề mặt thiên thể về vuông (`.aladin-body-view`).
3. **Không có đường ra.** Aladin chỉ có nút thoát toàn màn hình, không có nút
   đóng bản đồ. Khung mở bằng một cú bấm thì phải đóng lại được bằng một cú
   bấm, nếu không thẻ đó giữ một instance WebGL sống mãi. Trạng thái toàn màn
   hình đọc bằng `MutationObserver` trên thuộc tính `class` của container —
   Aladin không phát sự kiện nào ra ngoài.

### Không có nền sao quanh quả cầu, và sẽ không có

Câu hỏi lặp lại: sao không rắc sao lên nền đen cho đẹp. Vì bản đồ bề mặt dùng
hệ toạ độ gắn vào chính thiên thể — kinh độ vĩ độ xoay theo quả cầu — còn sao
đứng yên trong hệ thiên cầu. Vẽ chồng hai hệ đó lên nhau là dán đám sao vào bề
mặt Trái Đất và bắt chúng quay cùng.

Nền đen là thứ duy nhất không nói dối, và cũng là thứ NASA dùng cho ảnh hành
tinh. Chốt 2026-09-10.


### Trang pháp lý phải công khai với máy

`/privacy` và `/terms` nằm ngoài mọi lớp bảo vệ, và điều đó là bắt buộc chứ
không tình cờ: Facebook App Review và màn hình chấp thuận OAuth của Google tự
truy cập hai URL này bằng máy, không mang theo phiên đăng nhập nào. `middleware`
chỉ làm định tuyến ngôn ngữ, nên đừng thêm bất kỳ điều kiện đăng nhập nào vào đó
mà không kiểm lại hai route này.

Chính sách bảo mật phải mô tả ĐÚNG hệ thống đang chạy, không mô tả hệ thống mong
muốn. Hiện chưa có nút tự xoá tài khoản, nên trang ghi đường xoá bằng email và
cam kết 30 ngày — đó cũng chính là "data deletion instructions" mà Facebook đòi.
Khi có nút tự xoá thì sửa lại trang; một chính sách hứa thứ sản phẩm không làm
được thì tệ hơn là không hứa.

Ngày cập nhật là hằng số viết tay, không sinh từ `new Date()`: dòng "cập nhật
lần cuối" nói rằng NỘI DUNG đã được xem lại vào ngày đó, chứ không phải rằng
trang vừa được deploy.

---

## Mô phỏng bầu trời — engine ngoài tự host, bọc sau interface của mình

`/night-sky` là planetarium theo người quan sát (nơi + lúc → bầu trời trên
đầu), bổ sung cho `/space-map` (ảnh khảo sát theo RA/Dec cố định). Ba quyết
định, cùng một câu hỏi như mọi trang công cụ: thư viện ngoài sống thế nào mà
không đè lên phần còn lại.

### Tự host thay vì CDN hay iframe

Engine là VirtualSky (Stuart Lowe / Las Cumbres Observatory), bản sao trong
`public/night-sky/` kèm `NOTICE.md` ghi nguồn và giấy phép (miễn phí cho
giáo dục và phi lợi nhuận). Khác Aladin ở trên — nạp từ CDN vì gói npm kéo
WASM — VirtualSky là JS thuần ~280 KB cả dữ liệu sao, và nó *tự suy thư mục
dữ liệu từ `src` của thẻ script `virtualsky.js`*: phục vụ từ `/night-sky/`
là `stars.json`, `lines_latin.json`, `virtualsky-planets.js`, `lang/*.json`
đi theo cùng origin — không một request nào ra ngoài, và trang không gãy
nếu máy chủ của bên thứ ba sập. Không vendor thư mục `geo/` (~8,4 MB tra cứu địa danh
tích sẵn): danh mục nơi quan sát là của mình, trong
`src/lib/night-sky/locations.ts`.

### Chỉ `sky-canvas.tsx` được chạm vào engine

Phần còn lại của trang nói chuyện qua một handle hẹp (`setObserver`,
`setTime`, `resize`, `destroy`). Lý do là lộ trình đã chốt: Phase 3 thay
VirtualSky bằng renderer tự viết trên `astronomy-engine` — thay ruột engine
thì chỉ một tệp đổi. Tên chòm sao và hành tinh tiếng Việt nằm trong
`public/night-sky/lang/vi.json` do Sciencepedia dịch (engine nạp
`lang/<mã>.json` theo locale của trang, thiếu thì tự rơi về tiếng Anh).

### Hai cái bẫy khi nhúng

- Phím tắt của engine bắt ở cấp `document`: gõ "c" trong ô chọn giờ cũng
  bật/tắt đường chòm sao. Instance luôn tạo với `keyboard: false`.
- `createSky` gán thẳng `window.onresize`; `destroy()` phải nhả nó ra và
  làm rỗng container (mọi lớp phủ của engine đều nằm trong container).

Route tĩnh hoàn toàn như `/space-map`: trạng thái nơi/giờ nằm ở client,
server chỉ dựng hero, khối giải thích và JSON-LD. Phase 1 chưa đồng bộ
trạng thái lên URL — chia sẻ liên kết theo khung cảnh là việc của Phase 2,
cùng danh sách "Đang nhìn thấy" tính bằng `astronomy-engine`.

### Phase 2: engine tính thứ hai, và giờ theo nơi đang xem

Trang có HAI engine độc lập: VirtualSky **vẽ**, `astronomy-engine`
**tính** (vị trí, giờ mọc/lặn, pha trăng cho panel). Đừng gộp vai của
chúng: engine vẽ giữ dữ liệu sao của riêng nó, còn mọi con số người đọc
thấy trong panel đều phải truy về được một lời gọi astronomy-engine —
không lấy toạ độ từ engine vẽ ra hiển thị như số đo.

`astronomy-engine` **2.1.19** (MIT) được vendor nguyên bản dựng trình
duyệt vào `public/night-sky/astronomy.browser.js` kèm
`astronomy-engine.LICENSE.txt`, **không qua npm**: thêm nó vào
`package.json` sẽ kéo cả cây phụ thuộc của gói vào `node_modules` cho
một tệp duy nhất mà trang nạp bằng thẻ script — và bản vendor đóng băng
đúng phiên bản đã kiểm chứng chữ ký (mọi lời gọi đi qua lớp bọc có kiểu
`src/lib/night-sky/astro.ts`, kiểm chứng hình dạng biến toàn cục trước
khi tin). Nâng cấp engine = thay tệp, đọc lại `NOTICE.md`, chạy kiểm thử
`astro.test.ts` (kiểm thử nạp chính tệp vendor này, không mock).

Ba quyết định ngữ nghĩa, ghi lại kẻo lần sau bị "sửa cho tiện":

- **Giờ tường của nơi đang xem là giờ duy nhất người đọc thấy.** Mỗi địa
  điểm danh mục mang `tz` IANA (`locations.ts`); ô nhập giờ, dòng trạng
  thái và mọi giờ mọc/lặn đều theo múi đó, đổi qua `Intl` trong
  `timezone.ts`. Nơi tự định vị dùng múi giờ của trình duyệt. Engine chỉ
  nhận `Date` tuyệt đối — để lẫn hai hệ giờ là bầu trời sai theo cả giờ
  lẫn ngày.
- **URL chỉ mang `?loc=` (id danh mục) và `?t=` (thời điểm ISO)**, đọc
  một lần lúc mount, ghi bằng `history.replaceState` — trang vẫn tĩnh,
  không thành route động. Toạ độ định vị không bao giờ lên URL: liên kết
  chia sẻ mang nơi danh mục, không mang vị trí cá nhân.
- **Hộp thông tin tích sẵn của VirtualSky bị vô hiệu hoá** bằng một dòng
  `return` chốt ở đầu `toggleInfoBox` (sửa đổi engine duy nhất, ghi trong
  `NOTICE.md`): thông tin thiên thể là việc của panel Sciencepedia, và
  hộp mặc định của engine là bề mặt ngoài hệ thiết kế có thể kéo theo
  tra cứu ra ngoài. Bấm vào canvas từ Phase 2 không làm gì cả — có chủ ý,
  đường vào panel là danh sách và ô tìm kiếm.

### Phase 3: sân khấu, dòng thời gian, máy thời gian, tour và AI diễn giải

Phase 3 không thêm engine nào và không đổi ngữ nghĩa giờ của Phase 2;
nó biến trang từ "một khung trời + panel" thành một sân khấu có dòng
thời gian, và mọi tính năng mới đều ăn theo cùng một trạng thái
(`locationId`, `time`) nên URL/Chia sẻ/Chụp ảnh bám theo miễn phí.

- **Sàn điều khiển nằm TRONG khung** (`components/night-sky/sky-deck.tsx`)
  nên nó sống sót qua toàn màn hình — phần tử được fullscreen là chính
  khung. Thanh trượt đo bằng **phút giờ tường**: cửa sổ [12:00 địa phương
  của ngày đang xem → 12:00 hôm sau], 0–1440, để một vòng trượt luôn là
  đúng một ngày địa phương kể cả ngày có DST. Nút chạy đẩy giờ bằng
  `setInterval` 100 ms × tốc độ (×60/×300/×900 giây bầu trời mỗi giây
  thật), dừng ở cuối cửa sổ; mọi thao tác đặt giờ thủ công đều dừng chạy.
  Hai kỷ luật hiệu năng kèm theo: cập nhật `time` cho engine được gộp
  theo `requestAnimationFrame` trong `sky-canvas.tsx`, và báo cáo panel
  tính theo `time` **cắt xuống phút** — chạy 10 nhịp/giây không có nghĩa
  là tính lại bầu trời 10 lần/giây. URL cũng chỉ ghi tối đa một lần/phút.
- **HUD đọc phương vị từ chính engine vẽ.** Thể hiện VirtualSky giữ
  trường `az_off` (mọi đường kéo chuột và `changeAzimuth` đều dồn vào
  đó; phương vị tâm khung = `az_off + 180`), nên `sky-canvas` đọc thẳng
  trường này qua một vòng thăm dò 250 ms thay vì tự theo dõi — biến theo
  dõi riêng không thấy được cú kéo của người đọc. HUD (la bàn góc trái,
  đồng hồ góc phải dưới) tự mờ còn 40% sau 3 giây không di chuột trên
  khung. Nền sân khấu nhuộm theo trạng thái Mặt Trời của báo cáo
  (ngày/chạng vạng/đêm) với chuyển tiếp 1 giây.
- **Panel dưới breakpoint `lg` là bottom sheet** dính đáy viewport, ba
  nấc (5,25rem / 52dvh / 88dvh), kéo bằng tay cầm (pointer events, ngưỡng
  48px) hoặc chạm để luân phiên; chọn thiên thể nâng sheet lên ít nhất
  nấc giữa. Sheet nằm ngoài phần tử toàn màn hình nên tự biến mất khi
  fullscreen — lúc đó sàn điều khiển là bề mặt điều khiển duy nhất, đúng
  ý đồ.
- **Máy thời gian** (`lib/night-sky/moments.ts`): năm khoảnh khắc có
  thật (Apollo 11, nhật thực toàn phần 24/10/1995 ở Phan Thiết, sao chổi
  Halley 1986/2061, tối 2/9/1945) + "ngày bạn sinh" (21:00 giờ địa phương
  tại nơi đang chọn). Quy tắc biên tập như mọi nội dung của trang: chỉ
  sự kiện và mốc giờ kiểm chứng được mới vào lời dẫn — không bịa phút
  toàn phần, không bịa chi tiết hiện trường; thẻ khoảnh khắc luôn kèm
  dòng lưu ý vị trí hành tinh xa hiện tại chỉ gần đúng trong khung dựng
  hình (số trong panel vẫn do astronomy-engine tính). Hai địa điểm mới
  vào danh mục vì khoảnh khắc cần: Houston và Phan Thiết.
- **Tour + trắc nghiệm sinh từ chính báo cáo đang xem**
  (`lib/night-sky/tour.ts`, thuần, có kiểm thử): điểm dừng = mở đầu →
  Mặt Trăng trước nếu đang trên trời → các hành tinh theo độ cao giảm
  dần (tối đa 4) → 3 câu trắc nghiệm sinh từ cùng ảnh chụp đó (cao nhất
  / pha trăng / hành tinh mọc tiếp theo, hết dữ kiện mọc thì đổi sang
  câu hỏi hướng). Dưới 2 thiên thể trên chân trời thì tour từ chối chạy
  và đề nghị nhảy tới hoàng hôn. Lời dẫn mỗi điểm dừng là trường
  `factVi/factEn` một câu trong `catalog.ts` — rút từ mô tả sẵn có,
  không thêm số liệu mới.
- **AI giải thích đi qua hạ tầng trợ lý sẵn có, không có đường riêng.**
  `POST /api/night-sky/explain` nhận CHỈ các dữ kiện đã tính bằng
  astronomy-engine (nơi, lúc, trạng thái Mặt Trời, pha trăng, thiên thể
  trên chân trời kèm độ cao/hướng), gọi `streamAnswer` của `lib/ai.ts`
  (Gemini → OpenRouter, cùng giới hạn tần suất dùng chung với
  `/api/ai/chat`) với chỉ dẫn hệ thống cấm dùng bất cứ thứ gì ngoài dữ
  kiện được cấp, rồi trả `{text}`. AI ở đây là lớp diễn giải trên số đã
  đo — không bao giờ là một nguồn số thứ hai.

---

## Bản đồ cơ thể người — Human Atlas thành module, không thành app

`/[locale]/human-atlas` port từ Human Atlas (github.com/ashemag/human-atlas, MIT) —
không iframe, không deploy riêng. Dữ liệu là BodyParts3D 4.0 (CC BY 4.0); giấy phép và
ghi công chép nguyên văn ở `sciencepedia/licenses/human-atlas/`.

### three.js thuần, không viết lại bằng R3F

Repo có React Three Fiber, nhưng thứ làm atlas chạy nổi là cách vẽ của bản gốc: 2.234
mảnh gộp thành một lượt vẽ mỗi hệ mỗi khối, còn dịch/ẩn/tô sáng từng mảnh đi qua hai
texture trạng thái đọc trong vertex shader. Viết lại theo lối khai báo là đổi đúng phần
đã tối ưu lấy phần không cần. `anatomy-scene.tsx` giữ nguyên pipeline; chỉ đổi URL dữ
liệu, mã lỗi (chữ do giao diện dịch), nền theo theme và thêm `focus`.

### Dữ liệu trên R2, prefix có dấu vân — và bucket PHẢI có CORS

~44 MB nén cho cả cơ thể (mỗi lượt xem chỉ tải phần đang vẽ — mục dưới): phát từ Vercel là tính băng thông, R2 thì không. Khoá là
`human-atlas/<phiên bản>-<sha256>/…`, đệm `immutable` một năm; dữ liệu đổi thì chạy lại
`scripts/upload-human-atlas.ts` rồi sửa `HUMAN_ATLAS_DATA_VERSION` — tệp trước, hằng số sau.

Viewer đọc bằng `fetch()`, không phải `<img>`, nên cần CORS — thứ mà mọi ảnh của site chưa
từng cần. Luật GET/HEAD mọi origin được đặt trên bucket ngày 2026-09-28. Gỡ nó thì atlas
báo "Không thể tải mô hình 3D" trong khi ảnh vẫn hiện bình thường: kiểm header
`Access-Control-Allow-Origin` trước khi đọc code.

### Hình học tải theo thứ đang VẼ, không tải cả cơ thể (2026-10-01)

Trước: mở trang là tải cả 18 khối (45 MB, ~9 s) và chỉ bấm được khi xong hết. Nhưng khung
mặc định là da đục, và vòng vẽ đã bỏ mọi lớp nằm dưới da (`underSkin`) — thứ người đọc
thấy chỉ cần da + tai + mắt: khối 0, 10, 11 và da chia nhỏ, ~10 MB. Nay tập khối cần
tải suy từ CHÍNH `isShown` của vòng vẽ (`demand()` trong `anatomy-scene.tsx`), không từ
một danh sách riêng: kéo "Tách các lớp", bật hệ, mở góc nhìn, `?structure=`, chọn từ ô
tìm — khối của mảnh vừa hiện lên đầu hàng đợi; lưới góc nhìn mở thì tải nốt cho ảnh thu
nhỏ. Đo headless: 45,3 MB/66 request → 11,7 MB/51; `?structure=heart` chỉ 2 khối.

Cái giá có chủ ý: lần đầu kéo "Tách các lớp" mới tải ~34 MB còn lại (viên "Đang tải
thêm lớp…" thay cho bảng che giữa màn). Đừng "sửa" bằng tải nền toàn bộ ngay sau khi
dùng được — đó lại là 45 MB cho người chỉ xoay và tra một cấu trúc. Muốn ít khối hơn
cho khung mặc định thì phải chia khối lại (da/tóc/môi đang nằm chung khối 10, 11 với
cơ, mạch) — đổi dữ liệu trên R2, không phải đổi loader.

Server không đụng dữ liệu atlas: route là ISR, bản cache phục vụ mọi lượt xem. CPU
Vercel đo được ở route này là lượt tái dựng (xem "ISR phải tất định" — layout từng
kéo route xuống 10 phút; đã gỡ 2026-10-01).

### Tên tiếng Việt: bảng duyệt tay trước, bảng ghép thuật ngữ sau

Mã FMA là định danh chung của khái niệm lẫn từng mảnh; mã nội bộ không bao giờ thay bằng
chữ. Hai lớp: `VI_NAMES` (`names-vi.ts`, ~100 mục duyệt tay, luôn thắng) rồi
`translateAnatomy()` (`terms-vi.ts`) — dịch ~1.400 cụm gốc một lần rồi ghép theo khuôn
"X of Y", left/right, số thứ tự, phủ đủ 3.432 tên. Ghép chứ không dịch từng tên: sửa một
cụm là đúng ở mọi tên chứa nó, và cụm nào thiếu thì trả tên gốc chứ không ghép dở.
Bảng ghép do AI dịch, CHƯA duyệt chuyên môn — cái giá là UI luôn hiện tên tiếng Anh ngay
dưới tên Việt, và phần ghi công nói rõ. Đừng bỏ dòng tên gốc "cho gọn".

### Camera khung theo hộp bao hệ đang bật, trong vùng không bị bảng che

Khoảng cách cố định (4 m) làm hệ nhỏ (tiêu hoá, tim) còn một góc khung. `fit()` lấy
Box3 các hệ đang bật, chiếu lên trục màn hình của camera, giải khoảng cách từ FOV sao
cho hộp vừa khung (tỉ lệ ở mục "Khung mặc định" bên dưới) — vùng trống đo từ DOM các bảng `data-atlas-avoid`, lệch
tâm thì bù bằng view offset. Chỉ khung lại khi tập hệ đổi, đặt lại, đổi góc nhìn,
resize — không khung lại khi chọn mảnh (lúc đó người đọc vừa tự zoom).

### Sửa phân loại hệ lúc nạp, không sửa tệp trên R2

`atlas.json` xếp 5 khoang não thất vào hệ Tim (khớp chữ "ventricle"). `correctSystems()`
(`anatomy.ts`) trả chúng về hệ thần kinh theo mã FMA. Không dựng lại dữ liệu trên R2:
tệp có dấu phiên bản, dựng lại là 33 MB tải lại cho mọi người.

Cùng hàm đó, `PART_ALIASES` (2026-10-27) khử ba cặp mạch bị BodyParts3D chép thành
hai mảnh cho cùng một mạch thật ở hai khái niệm FMA khác tên (thân tạng, tĩnh mạch cửa,
động mạch bờ đại tràng — riêng thân tạng có ba bản). Giữ mảnh mang tên FMA chuẩn, bỏ
mảnh song sinh, trỏ mọi phần tử khái niệm sang mảnh giữ: cả hai khái niệm đều còn sống
(tên, tìm kiếm, `?structure=`), chỉ còn một lưới — hết vẽ trùng và z-fighting. Phép khử
bản sao hình học có sẵn chỉ bắt CÙNG khái niệm; khác khái niệm phải xét từng ca và ghi
vào bảng này, không khử tự động theo hình học.

### CTA "Đọc thêm" chỉ hiện khi bài còn PUBLISHED

`structure-links.ts` ghi FMA → slug; trang lọc qua CSDL lúc render (ISR). Slug nháp hay
đã đổi chỉ làm CTA biến mất, không dẫn vào 404. Không có bài thì không ghi, không viết bài
để lấp.

### Deep link đọc ở client, mở sẵn chế độ "xem riêng"

`?structure=` (slug tiếng Anh, slug tiếng Việt hoặc mã FMA) không đọc trong page —
`searchParams` ép route thành dynamic (cùng lý do `/solar-system`). Mở từ link thì cấu trúc
được tách riêng luôn: phần lớn cơ quan nằm sau lớp cơ, tô sáng mà không tách là tô sáng thứ
không ai thấy.

### Ba bố cục loại trừ nhau: `atlas-phone` / `atlas-short` / `atlas-wide`

Bảng nổi quanh mô hình cần biết cả bề ngang lẫn chiều cao: điện thoại xoay ngang rộng như
tablet nhưng thấp hơn điện thoại dựng. Ghép `md:` với biến thể chiều cao thì hai luật cùng
khớp và thứ tự sinh CSS quyết định bên thắng; ba biến thể không chồng nhau (`globals.css`)
thì không có câu hỏi đó. Thanh dưới trên điện thoại chừa 5rem bên phải cho nút trợ lý AI.

### Slider = bóc lớp rồi mới tách; da là lớp ngoài cùng, mặc định bật

BodyParts3D CÓ da: `FJ2810 Skin` (FMA7163) là một mesh liền toàn thân (~44.700 tam giác —
thô ở mặt và ngón tay, giới hạn của asset), kèm tóc, lông mày, môi, lông mu. Bản gốc tắt nó
và vẽ như kính 10%, nên slider 0% "Nguyên khối" lại cho thấy thẳng cơ. Nay `LAYERS` +
`SYSTEM_LAYER` + `layerOpacity()` (anatomy.ts): 0–20% da mờ dần, 20–45% cơ, 45–65% cơ mờ,
65–100% mới tách không gian (`peelToExplode`). Độ đậm đặt trên vật liệu của từng HỆ (đã có
sẵn một vật liệu mỗi hệ) — không nhân bản vật liệu. Chọn cấu trúc sâu thì lớp ngoài mờ 18%.
Mọi ngưỡng cũ của giao diện (khoá góc nhìn, tắt tự xoay) đọc qua `peelToExplode`, đừng đọc
thẳng `state.explode`.

### Audit phân loại hệ theo FMA, không theo tên (2026-09-29)

`SYSTEM_CORRECTIONS` (anatomy.ts) sửa lúc nạp, có lý do từng dòng. Căn cứ: chuỗi is-a FMA
trong cache OLS. Đã sửa: 8 "Hepatovenous segment" (nhu mô gan, trong chính khái niệm Gan) từ
tĩnh mạch sang tiêu hoá — chúng là "khối xanh" ở bụng trên; 3 mạc treo (phúc mạc) sang mô
liên kết — mạc treo ruột non 45k đỉnh phủ kín ~55 quai ruột non có sẵn.
Thêm 2026-09-29: 14 cơ (chày trước/sau, ba cơ mác, dưới vai, nâng vai) từ hệ xương sang hệ cơ;
dải chậu chày sang mô liên kết — nó là mạc (phần dày của mạc đùi), không phải cơ.

**Giới hạn của BodyParts3D 4.0, đừng tìm lỗi phân loại ở đây:**
- Thần kinh: 144/144 mảnh ở đầu — não + 20 dây thần kinh vùng ổ mắt. Không có thân tuỷ sống
  (chỉ 3,5 cm ống trung tâm ở nền sọ), dây thần kinh sống, đám rối, dây thần kinh chi.
- Tĩnh mạch: không có tĩnh mạch nội sọ/mặt; cao nhất là tĩnh mạch cảnh trong (1,46 m).
  Động mạch đầu thì có (151 mảnh).
- Bạch huyết: đúng 3 mảnh (lách + 2 thuỳ tuyến ức); không hạch, mạch, ống ngực nào.
- Tiêu hoá: không có đại tràng sigma riêng, ống hậu môn, niêm mạc hầu; manh tràng chỉ có
  "Ileocecal junction". Răng và lợi nằm trong hệ xương (đã ghi trong mô tả hệ).
Muốn đầy đủ hơn phải thêm asset hợp pháp khác, đăng ký cùng hệ toạ độ — không vẽ bù.

**Audit 2026-09-29 (`scripts/anatomy-audit.ts` — bảng mọi mảnh + tổ tiên FMA, chỉ đọc).**
So với các atlas thương mại, ba hệ trông "thiếu" là do DỮ LIỆU, không phải phân loại hay
rendering — đừng sửa camera/màu để bù:
- Bạch huyết: đúng 3 mảnh trong cả 2.234 (lách FJ2561, hai thuỳ tuyến ức FJ3150/FJ3151). Không
  mạch bạch huyết, hạch, ống ngực, bể dưỡng chấp, amiđan — tìm cả theo tên lẫn tổ tiên FMA.
- Thần kinh: 146 mảnh, mọi mảnh ở đầu (thấp nhất y = 1,54 m). Tuỷ sống chỉ có ống trung tâm
  3,5 cm; không rễ/dây thần kinh sống, đám rối, dây thần kinh chi. Dây sọ chỉ nhóm ổ mắt (II,
  III, IV, V1). Sửa được: hai đám rối mạch mạc từ "giác quan" về thần kinh.
- Tĩnh mạch: 395 (atlas.json gốc 404 — 9 "Hepatovenous segment" là nhu mô gan). Cao nhất là
  tĩnh mạch cảnh trong (1,46 m): không tĩnh mạch nội sọ, mặt, da đầu, xoang tĩnh mạch màng cứng.
  Mảnh lớn ở ngực là "Set of anterior intercostal veins" (FMA70839) — đúng là tĩnh mạch.

**Mạng bạch huyết UMCG (đã nhập 2026-09-29, CC BY-NC-SA 4.0 — Sciencepedia phi thương mại).**
`scripts/import-umcg-lymphatic.ts`: FBX (tải từ Sketchfab, cần đăng nhập; để trong `.cache`, không
commit) → chỉ giữ khối bạch huyết → căn toạ độ bằng ICP bộ xương UMCG ↔ bộ xương BodyParts3D (trung
vị 1,95 mm; kiểm chéo khí quản 0,93 mm, động mạch chủ 2,94 mm) → 19 nhóm theo loại (hạch/mạch, suy
từ hình dạng thành phần liên thông) × vùng → một khối trên R2 (`human-atlas/supplements/…`, có
LICENSE.txt) + manifest `supplements/umcg-lymphatic.json`. `withSupplements()` nối vào CÙNG danh mục
sau `correctSystems`, nên tìm/chọn/ẩn/góc nhìn chạy như mảnh gốc. Tệp gốc KHÔNG có tên hạch: tên là
tên vùng, mã FMA là khái niệm chung (FMA5034, FMA30315). Bỏ 235 mảnh vụn < 12 đỉnh (cạnh trung vị
2 mm — dư sculpt). Nguồn hình trong bảng chi tiết theo đúng mảnh đang chọn.

**Z-Anatomy (đã nhập 2026-09-29, CC BY-SA 4.0; thêm 2026-09-30: nhu mô 5 thuỳ phổi, tuyến giáp, 4 tuyến
cận giáp — không lấy màng phổi, khối 56k đỉnh bọc kín phổi).** Dây thần kinh ngoại biên, tuỷ sống, tĩnh mạch
đầu–cổ + những tĩnh mạch BodyParts3D không có, 158 hạch bạch huyết CÓ TÊN. Quy trình: `bpy` (Blender
trên PyPI — blender.org bị chặn 403 từ mạng này) chạy `scripts/blender/z-anatomy-dump.py` → curve thành mesh
(tiết diện 8 cạnh; mặc định của tệp gấp 5 lần đỉnh) → `scripts/import-z-anatomy.ts`. Căn: trục
(x, z, −y), dời (−0,5; 7,2; −1,6) mm; lệch còn lại trung vị ~4,7 mm vì Z-Anatomy dựng lại lưới xương
(căn theo vùng không đỡ hơn) — chấp nhận. **Ngoại lệ vùng đầu (2026-10-19):** đo trên mảnh CỨNG cùng hình
dạng ở hai bộ (thể thuỷ tinh, giác mạc, mống mắt, đồi thị) thì đầu Z-Anatomy lệch nhất quán (0,5; 2,4; 10,5)
mm — trung vị toàn thân che mất vì thân/chi lệch không cùng hướng. Với xương con (~5 mm) và nhân thân não,
1 cm là nằm ngoài xương/ngoài thân não. Trừ (0; 2,4; 10,5) mm nhân trọng số tuyến tính theo độ cao (0 ở
y = 1,40 m → đủ ở 1,55 m, khớp lệch đo được ở xương móng/sụn phễu/sườn 2) — trơn nên dây qua cổ không đứt;
còn lệch trung vị 1,6 mm ở 157 mảnh vùng đầu. Đừng gỡ khi "thống nhất phép căn": phép dời một khối đã bỏ
sót đúng chỗ này. Mạch/dây thần kinh Z-Anatomy là đường cong VẼ LẠI, không
trùng BodyParts3D: không lấy động mạch, não; ứng viên bị loại nếu > 50% điểm nằm trong 7 mm hình học
gốc CÙNG loại (dây thần kinh so dây thần kinh, không so thân não — so thân não là loại nhầm dây VI).
Hạch không tên của UMCG bị bỏ khi có hạch Z-Anatomy; mạch bạch huyết UMCG giữ. Khái niệm mang mã
`ZA-…` (không phải FMA) → bảng chi tiết ẩn link FMA.
**Thêm 2026-10-27: cơ vuông thắt lưng, cơ ngang bụng (hệ cơ) và hạnh nhân khẩu cái (hệ bạch huyết,
nhóm mới `lymphatic.tonsil`) — 605 → 611 mảnh, 354 → 357 khái niệm.** Đợt này KHÔNG tạo lại toàn bộ:
manifest hiện hành không tái lập được bằng import script hiện tại (dump đầy đủ + pick hiện hành cho
600 mảnh — thiếu lacunar/sacral nodes, thừa prepericardial/splenic nodes), nên nối thêm giữ nguyên
từng byte cũ: `scripts/blender/za-extract.py` trích 6 đối tượng KÈM CHUỖI CHA (đánh giá thiếu cha
đặt sai vị trí — toạ độ cục bộ quanh gốc, vị trí thật ở empties ".g"; đo lệch tới ~3,3 m trên
temporal plane/falx) → `scripts/extend-z-anatomy.ts` nối vào cuối chunk, tự kiểm giải mã lại từ
blob cuối. `pick()` của import script đã mở cho ba cấu trúc này để lần tạo lại tương lai khớp tập mảnh.
**Vá pháp tuyến 2026-10-27:** kiểm toán tài sản (`scripts/atlas-asset-audit.ts`) phát hiện chunk Z-Anatomy
đang chạy có 2.551/18.104 pháp tuyến đỉnh bằng 0 ở `ZA-spinal-dura` (+4 đỉnh mồ côi không mặt nào dùng ở
`ZA-falx-cerebri`) — di sản của đường dump Blender đợt nhập đầu; pipeline hiện hành không tái hiện lỗi
(`import-z-anatomy.ts` đã `computeVertexNormals()`). `scripts/patch-z-anatomy-normals.ts` vá tại chỗ:
chỉ thay pháp tuyến hỏng bằng pháp tuyến mượt tính trên topo đã hàn (kiểm chéo với pháp tuyến tốt còn
lại: lệch trung vị 0,20° ở màng cứng tuỷ), mọi byte khác giữ nguyên, tiền tố chunk mới theo băm nội dung.
**Bó tuỷ (đợt 2, 2026-10-19):** lưới "White matter of spinal cord" là khối ĐẶC (đo `inside()`: chứa trọn sừng
và chất trung gian), không phải phần còn lại sau khi trừ bó — mặt ngoài các bó trùng mặt chất trắng, nên góc
nhìn bó chỉ làm mờ chất xám. Đừng "cho đủ bối cảnh" bằng cách thêm chất trắng: hai mặt trùng nhau nhấp nháy.
Không nhập "Intermediolateral nucleus": lưới chạy suốt tuỷ, thật chỉ có ở T1–L2.
**Tiểu não THAY bằng tiểu thuỳ Z-Anatomy (đợt 3, 2026-10-19).** Lần đầu bỏ mảnh BodyParts3D bằng mảnh mã KHÁC:
manifest có `replaces` (FJ1781, FJ1830 — hai nửa FMA67944), `withSupplements` loại chúng khỏi danh mục. Chỉ
thay khi đo thấy phủ kín: mặt tiểu não BP3D cách tiểu thuỳ ZA trung vị 1,3 mm. Thuỳ chẩm và hồi đai CHƯA
thay vì lệch tới 14–27 mm (lộ đường nối với vỏ BP3D còn lại). Hai hệ quả phải giữ:
(1) `import-mni-atlases.ts --export-bp3d` gọi `withSupplements(…, { keepReplaced: true })` và dừng nếu thiếu
"Cerebellum" — phép căn Allen fit theo vỏ tiểu não BP3D; mất vỏ thì lần chạy lại `allen-hra.py` hỏng lặng lẽ.
(2) Khái niệm `ZA-…` không có trong FMA nên mất nội dung Level 2 kế thừa → khái niệm mang `partOf` (mã FMA cha),
`resolveContent` lùi về đó: bấm một tiểu thuỳ hiện mô tả "Tiểu não" kèm dòng "về Tiểu não".
Tiểu thuỳ ZA là KHỐI ĐẶC (lấp 81% lòng tiểu não, 15% chồng nhau), không chất trắng riêng — nhân sâu Allen
nằm "trong" tiểu thuỳ là đúng cách dựng, không phải lòi.
**Ống trung tâm THAY (2026-10-20, `replaces` thêm FJ1737).** Ngoại lệ có lý do của luật "chỉ thay khi trung vị
≲2 mm": ở đây chính mảnh BodyParts3D sai — đáy ống BP3D nằm sau tâm tuỷ ZA ~9 mm, lòi ra ngoài mặt sau chất
trắng (đo theo lát 5 mm); ống nằm trong nên thay không lộ đường nối. ZA có HAI mảnh cùng tên "Central canal":
lưới suốt tuỷ và đường cong `Central canal'` lên trong hành não — `SPLIT_ID` (import-z-anatomy.ts) cho đường
cong mã riêng `ZA-central-canal-medulla`, nếu không nó bị loại như bản sao ẩn.

**Allen Human Reference Atlas – 3D 2020 (nhập 2026-10-19, CC BY 4.0, khối RIÊNG vì giấy phép riêng).**
Nhân sâu BodyParts3D không có: 11 nhân đồi thị, chất đen, nhân dưới đồi thị, nhân sâu tiểu
não. Quy trình: `scripts/import-mni-atlases.ts --export-bp3d` (lưới mốc) → `scripts/allen-hra.py` (thể tích →
lưới, fit, kiểm) → `import-mni-atlases.ts --source allen-hra --write --upload`. Khái niệm mã `AHRA-…`, đặt tên như Z-Anatomy.
Đây là căn **giữa hai hệ khác nhau** (não mẫu trung bình MNI ↔ một người), không phải "chuẩn hoá" nên
không thuộc quy tắc "một phép biến đổi mỗi nguồn chỉ thêm sai": không căn thì không dùng được. Ba điều đã
đo, đừng làm lại theo cách khác: (1) Allen CHỈ vẽ bán cầu trái — mẫu ICBM 2009b đối xứng nên lật gương
là hợp lệ; không lật thì affine dẹt trục x (hệ số 0,37). (2) Affine toàn não từ tâm bề mặt các cặp cấu trúc
(nhân sâu + hồi + cầu não + tiểu não, sai số mốc giữ ngoài ~5,8 mm) KHÔNG đủ cho nhân nhỏ: 37% đỉnh nhân
đồi thị lòi ra ngoài đồi thị → thêm ICP đồng dạng theo vùng chứa (đồi thị+thể gối / trung não / tiểu não)
đưa xuống ~1%, lòi tối đa 2,3 mm. Script thoát lỗi khi ma trận có dấu lật gương, tỉ lệ ngoài 0,75–1,15 hoặc
lệch trục > 25° (lệch ~18° là tư thế đầu MNI theo AC–PC). (3) Không xuất nhân đường giữa (nằm ở khe giữa
hai đồi thị, lọt vào não thất ba), hành khứu (vùng ngoại suy, lệch 8,5 mm so với nét khứu giác Z-Anatomy) và
vùng bất định (kẹp giữa đồi thị và trung não, không có vỏ chứa: phép trung não/đồi thị/trung bình đều để
67–78% đỉnh lọt vào đồi thị). Nhân dưới đồi thị chọn phép theo cùng tiêu chí (≤ 5% trong đồi thị) → phép trung não.
Nhân đồi thị nằm TRONG mảnh đồi thị đục → chỉ hiện ở góc nhìn riêng với đồi thị mờ; mỗi nhóm nhân một màu.
Ma trận + mốc + số đo: `data/anatomy/registration-allen-hra.json`.

**CIT168 + Neudorfer (nhập 2026-10-19, cùng CC BY 4.0, khối riêng mỗi nguồn vì ghi công riêng).** Chất đen tách
phần đặc/phần lưới (CIT168 thay khối chất đen một mảnh của Allen) và 13 nhân vùng dưới đồi (Neudorfer).
`scripts/mni-subcortical.py` KHÔNG fit lại — dùng lại phép căn Allen (phần dùng chung ở `scripts/mni_atlas.py`):
hai atlas này chỉ có vài cấu trúc sâu, fit riêng là ngoại suy. Điều kiện để dùng lại được ĐO, script dừng nếu
hỏng: tâm chất đen/nhân đỏ/nhân dưới đồi thị ở ba atlas (ba bản mẫu MNI 2009 khác nhau) lệch nhau 0,4–2,4 mm
trong không gian MNI, nhỏ hơn sai số căn ~6 mm. Nhân vùng dưới đồi dùng phép tinh chỉnh vùng dưới đồi mới
(fit bằng CẢ vùng dưới đồi của Allen, không bằng tập nhân thưa → phóng to giả). Phép này CO 0,8 vì mảnh vùng
dưới đồi BodyParts3D hẹp hơn atlas (rộng 17 so với ~27 mm) — nhìn lạ nhưng đã so: chỉ affine 37% đỉnh ngoài vỏ,
lòi 7,5 mm; phép trung não 56%/7,9 mm; phép đồi thị 65%/6,0 mm; phép vùng dưới đồi 17%/2,7 mm (nhân cung,
nhân củ – vú nằm sát bề mặt nên lộ nhiều nhất, lòi ≤ 1,4 mm). Hai phần chất đen xen nhau ngoài đời; mỗi voxel
gán về phần xác suất cao hơn để hai lưới không đâm xuyên — đoạn nguồn nói rõ đây là đơn giản hoá. Phần đặc
xem từ trên xuống: từ trước bị phần lưới mờ che. Số đo: `data/anatomy/registration-mni-subcortical.json`.
Khối 0,25 mm của Neudorfer lưu float64 (4,4 GB): đổi uint8 + cắt hộp từng nhãn một lần, nếu không script chạy
hơn 25 phút; làm trơn Taubin bằng ma trận thưa (vòng lặp Python từng đỉnh mất hàng phút).

**Da chia nhỏ.** `scripts/smooth-skin.py` (Catmull-Clark một bậc, 44.744 → 268.464 tam giác) +
`scripts/import-smooth-skin.ts`. Mảnh mang cùng mã FJ2810: `withSupplements()` thấy trùng mã thì THAY
mảnh gốc. Da dùng MeshPhysicalMaterial có sheen (lớp ánh mềm ở mép) — không có ảnh bề mặt da hợp
pháp để dùng, nên không có lỗ chân lông/đốm như atlas thương mại.

**Nhập asset ngoài khác (hợp đồng).** Asset bổ sung phải
đi vào CÙNG đường dữ liệu với BodyParts3D, không thành một khối riêng: mỗi cấu trúc một mảnh
có mã riêng + mã FMA + hệ, để tìm kiếm, chọn, ẩn/xem riêng, góc nhìn đều dùng lại được. Không
gộp cả mạng lưới thành một mesh. Trước khi nhận: đăng ký hệ toạ độ bằng mốc giải phẫu đo
được trên cả hai bộ (đỉnh đầu, mỏm cùng vai, ụ nhô, gai chậu trước trên, mắt cá) — sai số
ghi lại; không đặt bằng mắt, không biến đổi viết tay cho khớp ảnh nhìn thẳng. Giấy phép ghi
vào `provenance.ts` như BodyParts3D.

**Nhóm cơ quan → màu:** `scripts/anatomy-groups.ts` suy nhóm (gan, tuỵ, ruột non…; não, thân
não, dây thần kinh…) từ tên + tổ tiên is-a FMA, ghi `part-groups.generated.json`; viewer tạo
một vật liệu mỗi nhóm (`GROUP_COLORS`). Chạy lại script khi đổi phân loại.

### Rê chuột ở nguyên khối; test click phải bấm vào CƠ THỂ, không vào giữa canvas

Mảnh dưới con trỏ sáng viền (kênh B của texture chọn) và hiện tên. pointermove chỉ ghi toạ
độ; raycast tối đa một lần mỗi khung trong vòng vẽ, lọc hộp bao trước. Mesh raycast dùng vật
liệu DoubleSide như vật liệu vẽ.

**Tâm ngang = giữa canvas, không giữa vùng trống (đổi 2026-09-29).** Bản trước canh cơ thể
vào giữa vùng quan sát (giữa bảng hệ bên trái và cột camera) nên lệch phải ~100 px so với thanh
"Tách các lớp" và dòng chú thích — chủ sản phẩm báo "mô hình lệch phải". Nay `centerOffsetX` chỉ
dời ngang khi mô hình THẬT SỰ chạm bảng (cách mép 16 px); không né nổi mới về giữa vùng trống.
Chiều dọc vẫn canh theo vùng trống.

**Bẫy khi test tự động:** camera vẫn có view offset khi mô hình to hoặc bảng rộng, nên cơ thể
không chắc nằm giữa canvas. Bấm vào tâm canvas là bấm vào khoảng
trống — từng kết luận nhầm "click không chọn được". Lấy toạ độ từ ảnh chụp (điểm ảnh màu xương).

### Góc nhìn theo vùng (2026-09-29)

Lưới "Góc nhìn theo vùng" (nút "Góc nhìn" cạnh ô tìm), theo lối Regional Views của các atlas
giải phẫu. Chọn một góc nhìn = hiện MỌI hệ trừ da (chủ sản phẩm chốt), camera nhìn theo hướng
của góc nhìn và tự khung theo hộp bao của tập `focus`; `hide` ẩn thêm thứ che mất vùng cần xem
(cơ phủ lồng ngực; vòm sọ + não che nền sọ). Bản đầu có trạng thái "làm mờ" (dither) nhưng bị
bỏ khi chuyển sang hiện mọi hệ — ở góc nhìn THEO VÙNG, đừng thêm lại. (Góc nhìn theo hệ có
bối cảnh làm mờ — mục dưới.)

**Mã mảnh không viết tay.** Quy tắc tên nằm trong `views.ts`; `scripts/atlas-views.ts` đối chiếu
với `atlas.json` thật, ghi `view-parts.generated.json`, và báo lỗi khi một quy tắc không khớp mảnh
nào. Sửa quy tắc là phải chạy lại script với `--write`. "Răng và mạch máu" đổi tên thành "Răng và
hàm" (id giữ `teeth-vessels`): BodyParts3D 4.0 không có động mạch hàm trên / huyệt răng dưới / mặt,
đừng đặt lại tên hứa "mạch máu". "Mặt cắt vùng chậu" dùng `clip` (mặt phẳng cắt theo vật liệu,
`renderer.localClippingEnabled`); gắn/gỡ `clippingPlanes` đổi shader nên chỉ đụng vật liệu khi trạng
thái THỰC SỰ đổi, và raycast phải tự bỏ điểm trúng ở nửa đã cắt. Mặt cắt để hở (mảnh là bề mặt).

Lưới gắn vào `<body>` (portal) từ mép trên khung xem, cao theo nội dung — KHÔNG làm vùng cuộn
riêng: trên điện thoại khung xem chiếm cả màn, vùng cuộn riêng nuốt mọi cú vuốt và thanh cuộn
của trang biến mất.

**Ảnh thu nhỏ chụp từ chính mô hình**, không phải ảnh tĩnh: sau khi tải xong, mỗi khung vẽ MỘT
góc nhìn vào góc canvas (scissor), chép sang canvas 2D ngay trong cùng tác vụ (bộ đệm WebGL còn
nguyên tới lúc ghép khung), rồi vẽ đè cảnh thật. Mượn camera chính vì đèn gắn vào nó. Trên
SwiftShader (test headless) mỗi khung như vậy mất ~7 s — chờ ~100 s trước khi mở lưới trong test.

**Ảnh thu nhỏ chụp SẴN trên R2, chụp ở client chỉ là lưới hứng** (2026-10-21): chụp ở client cần tải gần
đủ hình học rồi vẽ ~180 ảnh, ~1 ảnh/s trên GPU tích hợp — lần đầu mở lưới là hàng phút "Đang dựng ảnh…";
đệm IndexedDB chỉ giúp lần sau. `npm run atlas:thumbs` mở trang bằng Chrome headless GPU thật với
`?thumbs=capture`, đọc `{id, key, url}` cảnh ghi vào IndexedDB, đẩy `human-atlas/thumbs/<sha>.webp`
lên R2 rồi ghi `thumbnails.generated.json`. Khoá do CHÍNH trang tính (dữ liệu + danh mục khối + định
nghĩa góc nhìn + mã mảnh + `THUMB_STYLE`), nên ảnh chụp sẵn không bao giờ sai: góc nhìn đổi mà chưa
chụp lại thì thẻ ấy tự về chụp ở client. Vì vậy sửa góc nhìn/dữ liệu/cách vẽ → deploy → chạy lại
`atlas:thumbs --base <bản live> --write` → commit bản kê. Không cần cờ theo giao diện sáng/tối: ảnh nền
trong suốt và vật liệu không đổi theo theme.

`?view=<id>`: chọn góc nhìn (lưới, ô tìm) ghi bằng **pushState** để Back/Forward đi qua từng góc
nhìn (Next đồng bộ `useSearchParams` với pushState gốc); Back ra khỏi mọi góc nhìn trả về tập hệ
của URL ấy. Rời góc nhìn vì đụng tới hệ (bật/tắt, preset, thẻ hệ,
"Đặt lại", chip ×) là rời góc nhìn. Đổi hướng bằng Trước/Bên/Sau trong góc nhìn thắng hướng của
góc nhìn.

### Góc nhìn theo hệ (2026-09-29, pilot: hệ hô hấp)

Tab "Theo hệ" của cùng lưới: mỗi hệ có ba cấp Tổng quan → Nhóm/vùng → Cấu trúc. **Cùng một
registry** với góc nhìn theo vùng (`ATLAS_VIEWS` = `REGIONAL_VIEWS` + `SYSTEM_VIEWS`), phân biệt
bằng `kind`; lưới, deep link, ảnh thu nhỏ và ô tìm đều đọc từ đó — thêm hệ là thêm một mảng
preset (`views-<hệ>.ts`), không thêm JSX. Một "mô hình riêng" chỉ là tập mảnh sẵn có: không GLB
mới, không dời mảnh; cảnh ẩn mọi mảnh ngoài `focus` + `context` rồi khung theo hộp bao `focus`.

**Danh sách cấu trúc rút từ dữ liệu, không từ atlas thương mại.** Quy tắc viết bằng mã FMA
(`fma` trong `PartRule`), không bằng tên; script báo lỗi từng mã không khớp mảnh nào, và
`--audit respiratory` in mảnh của hệ chưa thuộc cấu trúc nào (hiện 119/119 đã thuộc). Thuỳ phổi
lấy theo `regional_part_of` của FMA; thanh quản lấy sụn/cơ/dây chằng từ hệ xương/cơ/mô liên kết
theo is-a FMA ("Laryngeal cartilage", "Intrinsic muscle of larynx"). Nhu mô 5 thuỳ phổi,
tuyến giáp, tuyến cận giáp KHÔNG có trong BodyParts3D — nhập từ Z-Anatomy (mục "Z-Anatomy" ở trên), mã `ZA-…`
nên preset khớp chúng bằng tên. Vẫn không có màng phổi, niêm mạc mũi; lưới có dòng nói rõ.

**Thẻ hệ và `?system=` mở "Tổng quan" của hệ nếu hệ có** (`overviewFor`). Lý do: chủ sản phẩm so
với ảnh Human Anatomy Atlas (chỉ tham chiếu, không lấy hình) — tim của BodyParts3D là 18 mảnh
thành/van; tim "như atlas" là tim + mạch vành + mạch lớn + cây mạch phổi, nằm ở hệ động/tĩnh mạch.
Tổng quan tim loại "Right anterior segmental artery" (FMA8620): FMA gọi là động mạch phổi nhưng
2 mảnh nằm ngang thận — lỗi vị trí dữ liệu, để lại là một đoạn mạch lơ lửng dưới tim.

**Màu theo cơ quan cho hô hấp/tiết niệu/nội tiết** (`anatomy-groups.ts` + `GROUP_COLORS`): cả hệ
một màu thì thận lẫn niệu quản, khí quản lẫn phổi. Sụn khí–phế quản trắng ngà, phổi hồng tím,
thận đỏ nâu, niệu quản vàng nhạt, giáp đỏ sẫm, thượng thận vàng — theo ảnh tham chiếu. Bề mặt mô theo lối atlas (`SURFACES` trong anatomy-scene.tsx, 2026-09-30): phổi lốm đốm + bóng ướt, xương xám be có hạt/lỗ xốp, sụn xanh xám bóng nhẹ, dây chằng trắng bạc có thớ. Một màu trơn trông như nhựa; mesh không có UV nên vân là nhiễu 3D theo toạ độ mô TRƯỚC khi tách (`position`) — dính vào mô khi kéo slider. Chỉ màu + độ nhám, không bump/texture. Mỗi bề mặt cần `customProgramCacheKey` riêng: three.js mặc định gom shader theo mã nguồn `onBeforeCompile` (giống nhau ở mọi vật liệu), nên xương từng dùng lại shader trơn — vân không hiện mà không báo lỗi.

**Nhóm được mượn mảnh hệ khác làm NỔI BẬT** (2026-10-15, hệ thần kinh xếp theo "Nervous System
Views" của atlas): "Cấp máu cho não" nổi bật động mạch não, não mờ phía sau; "Dây phế vị", "Thần
kinh tự chủ" lấy quy tắc `VAGUS` xuất từ `views-respiratory.ts`. Điều kiện: tập nổi bật phải đúng
bằng hợp các cấu trúc sẵn có (import quy tắc, đừng gõ lại regex) — test "phủ đủ, không chồng" của
atlas-model chặn phần dư. Đừng "dọn" thành chỉ mảnh cùng hệ: góc nhìn kiểu atlas là thần kinh
trong bối cảnh mạch/tạng. Mắt, tai, lưỡi, da của atlas ở hệ giác quan/tiêu hoá/da — không nhân bản.
Hệ viền tách thành cấu trúc con lồng trong vỏ/chất trắng/gian não; một cấu trúc "hệ viền" chung sẽ
chồng một phần lên ba cấu trúc kia ở góc nhìn Não và vỡ test.

**Hệ cơ nhóm theo ĐỘNG TÁC, không theo vùng** (2026-10-15, theo "Muscular System Views" của atlas):
nghiêng/xoay/duỗi/gập đầu cổ, hạ hàm, rồi vai/khuỷu/cổ tay/lưng/hông/gối/cổ chân. Một cơ ở nhiều
động tác nên có cấu trúc từng cơ, mỗi cái lồng trong một khu cơ cũ. science-editor chốt: nhóm chỉ
gồm cơ làm động tác đó — quạ cánh tay không ở Khuỷu, cánh tay quay không ở Cổ tay, khoeo không ở Cổ
chân, cơ dưới móng là bối cảnh của Hạ hàm. Đừng "gom lại cho gọn" bằng khu cơ cả khối.

**Hệ xương theo "Skeletal System Views" của atlas** (2026-10-20): 12 ô — toàn bộ, sọ, hố sọ (cắt ngang
y = 1,645 m), răng, lồng ngực, khoang ngực, đai chậu, mặt cắt chậu, cột sống nhìn bên, cột sống và cơ,
đai vai, nách. Một nhóm mang tên vùng phải có ĐỦ thứ ở vùng đó mà dữ liệu có: "Khoang ngực" gồm cả
trung thất (khí quản, thực quản, mạch lớn), không chỉ tim và phổi (science-editor). Ô "Teeth Blood
Supply" không có mạch trong dữ liệu → "Răng và lợi", không hứa mạch. Mặt cắt chậu: tạng phải NỔI BẬT —
làm bối cảnh mờ thì lát cắt gần như không thấy. Cơ răng sau là lớp giữa, không vào "cơ lưng sâu".

**Hệ tiêu hoá theo "Digestive System Views" của atlas** (2026-10-21): tổng quan + 12 ô — miệng và hầu
(mặt cắt dọc giữa), tạng ổ bụng và chậu hông, tuyến nước bọt, răng, hầu thanh quản (lát `band` từ bờ
trên nắp thanh môn tới dưới sụn nhẫn), ống tiêu hoá, mạch dạ dày, cơ thắt (`missing` — không có cơ thắt
thực quản dưới/môn vị/hậu môn trong), gan–đường mật–tuỵ, mạch tạng tiêu hoá, ruột, ruột già. ĐM tá tuỵ
DƯỚI thuộc mạc treo tràng trên, không thuộc thân tạng (science-editor) — vì vậy "Động mạch tá tuỵ" của
hệ tim mạch tách trên/dưới, gộp lại thì vắt ngang hai cấu trúc cha. Lát `band` không lọc danh sách
nổi bật: mảnh nằm trọn ngoài lát (cơ khít hầu trên, cơ vòi hầu) phải ra bối cảnh, nên `pharynx` có hai
con phủ kín. Dữ liệu không có ống mật chủ — mọi góc nhìn đường mật ghi thiếu, đừng thêm từ khoá "ống mật chủ".

**Hệ tiết niệu theo "Urinary System Views (Male)" của atlas** (2026-10-23): tổng quan + 12 ô. "Mặt cắt
thận" `missing` — thận là khối đặc, cắt ra chỉ là vỏ rỗng, dạy sai hơn để trống; "Cơ thắt niệu đạo" `missing`.
Mặt cắt bàng quang và niệu đạo dùng `clip` dọc giữa như mặt cắt chậu, tạng NỔI BẬT. Ô "Bàng quang" đặt tên
"Bàng quang và tạng lân cận" để không trùng nhãn cấu trúc `urinary-bladder`. Ô vùng chậu không lấy đại tràng
ngang làm bối cảnh (không thuộc chậu).

**`camera.frame` dời tâm, `fill` chỉ lùi xa** (2026-10-23): ảnh vùng chậu "lệch lên" — bàng quang + niệu đạo
nam thõng xuống nằm thấp hơn xương chậu, khung theo tập nổi bật thì xương chậu (bối cảnh) bị cắt 7–12 cm ở
trên còn đáy thẻ trống. Hạ `fill` (bản cũ 0,25–0,5) chỉ lùi quanh cùng một tâm, không chữa được. `frame` cộng
thêm mảnh bối cảnh vào hộp khung (phải nằm trong `context` — `atlas-views.ts` chặn), góc nhìn dùng nó thì bỏ
`fill` riêng. Đo trước khi chọn: chiếu hộp từng nhóm bối cảnh lên trục "lên" của hướng nhìn, xem bị cắt bao nhiêu.

**Hệ sinh dục theo "Reproductive System Views (Male)" của atlas** (2026-10-23): tổng quan + 12 ô. "Mặt cắt
tinh hoàn" `missing` — tinh hoàn chỉ là một bề mặt kín đơn giản (science-editor: KHÔNG gọi "khối đặc", cắt ra
là rỗng); "Mạc dương vật" `missing`. Trong/ngoài theo Terminologia Anatomica (tinh hoàn là cơ quan sinh dục
TRONG). Góc nhìn theo hệ không hiện da nên bìu ghi "không hiện", không ghi "không có" — da toàn thân có thể gồm
vùng đó. Không đặt từ khoá "thừng tinh": dữ liệu không có lớp bọc, tìm ra ống dẫn tinh là dạy sai. Nhìn sau-bên
(túi tinh) không lấy xương chậu làm bối cảnh: nó nằm sát camera, che mặt sau bàng quang.

**Bề mặt cơ thể KHÔNG có góc nhìn** (chủ sản phẩm bỏ, 2026-10-15): tab "Theo hệ" không còn chip này;
da vẫn là lớp ngoài của mô hình và vẫn bật/tắt ở bảng hệ. Bản duyệt mô tả nhóm (môi, tóc) giữ trong tệp
dữ liệu, `--emit-client` bỏ mục không còn góc nhìn.

**Góc nhìn theo hệ lấp 74% chiều cao VÙNG TRỐNG**, không của cả khung như theo vùng: cơ quan cao
như khí quản lấp theo cả khung là ~93% vùng trống, đè chip và thanh trượt.

**Mô tả hệ kiểm trên danh mục CÓ phần bổ sung** (`anatomy-enrich.ts` → `buildSystems`). Trước đó
kiểm trên BodyParts3D trơn nên câu kiểm kê lỗi thời vẫn qua: "không có hạch/mạch bạch huyết" sau khi
nhập UMCG, "không có thần kinh toạ" sau Z-Anatomy, "có lông mu" sau khi bỏ lông mu. Mục bị lỗi kiểm
thì RỚT khỏi bản phát hành khi `--write` — sửa nguồn + science-editor duyệt lại TRƯỚC khi ghi. Khớp
`absent` theo nguyên từ ("cochlea" không khớp "cochlear nerve").

**Tập hệ đang bật của góc nhìn theo hệ = các hệ có mảnh trong nó**, không phải `[systemId]`: thiếu
hệ cơ là `effectivePeel` coi cơ như đã bóc, cơ thanh quản biến mất ở 0%.

**Bối cảnh = lượt vẽ bóng mờ thứ hai** (đổi 2026-09-30): lượt chính bỏ mảnh bối cảnh (kênh A
của texture chọn); lượt hai vẽ lại cảnh với `scene.overrideMaterial`, mặt trước, không
ghi depth, không xoá bộ đệm — cấu trúc chính vẫn che bối cảnh nằm sau. Bản đầu dùng ô cờ để khỏi
đụng thứ tự vẽ: trên màn DPR 1 thành lưới sọc, thu nhỏ thì moiré — chủ sản phẩm chê. KHÔNG bật
`transparent` trên vật liệu thường (mảnh bối cảnh chung vật liệu/lượt vẽ với mảnh nổi bật). Có bối
cảnh ở Xuyên thấu thì không AO (AO tô tối cả mảng mờ).
**Bối cảnh mang màu mô thật của từng mảnh** (2026-10-02): một vật liệu ghi đè thì mất màu riêng, nên
màu nhóm/hệ (cùng bảng với vật liệu thường) nằm trong texture `partTint` tra theo `partIndex`. Bản xám
xanh 20% đọc thành mảng đen trong thẻ góc nhìn — chủ sản phẩm muốn giống atlas tham chiếu (xương ngà,
phổi hồng quanh cấu trúc chính), "không để màu đen". Độ đục nâng lên ~0,4 lõi / ~0,65 viền: màu thật ở
0,2 trên nền tối vẫn tối. Đừng quay về một màu xám chung để "đỡ rối" — đó chính là thứ bị chê.

**"Hiện giải phẫu xung quanh" = cả cơ thể làm bối cảnh mờ** (2026-10-05): trước đây nút này chỉ tắt
"xem riêng" — camera bay về toàn thân, đốt sống vừa chọn lẫn vào cơ và tạng đục. Chủ sản phẩm muốn
như atlas tham chiếu: vùng chọn đục, quanh nó là lớp cơ/xương/mạch mờ để biết nó nằm ở đâu. Dùng lại
lượt bóng mờ, mọi mảnh đang hiện trừ vùng chọn là bối cảnh; KHÔNG vẽ da (một lớp vỏ mờ phủ cả người làm
nhoè mọi thứ bên trong). Độ đục lượt bóng hạ còn 0,3 (`ghostFade`) — hàng chục lớp chồng nhau ở mức của
góc nhìn cộng lại gần đục, che mất vùng chọn. Camera vẫn khung vùng chọn nhưng nới tối thiểu 0,4 m
(một đốt sống 3–4 cm, khung sát thì bóng mờ chỉ là một mảng cơ). Bóng mờ không bấm được: chạm phải
trúng đốt sống sau lớp cơ mờ. Chế độ gắn với ĐÚNG mảng `selected` lúc bấm (so tham chiếu) — mọi lối đổi
vùng chọn tự rời chế độ, không phải nhớ tắt ở từng lối.

**Mảnh chọn nổi lên nhờ xung quanh lùi tối, không nhờ đổi màu** (2026-10-26): chọn ruột thừa ở "Hiện giải
phẫu xung quanh" (kiểu atlas: bối cảnh vẽ ĐẶC, đủ màu) thì ruột già hồng y như ruột thừa — viền cyan 0,65 ×
rim^2,5 quá mảnh cho ống nhỏ. Ám màu chọn đã bị loại (thận sẫm thành tím, review 2026-10-23); tự sáng mạnh
cũng không được: tone mapping nén vùng sáng, +60% chỉ hơn đoạn kề +13/255 và trông bạc màu. Nên: viền dày hơn,
tự sáng 20% theo chính màu nó, và mảnh KHÔNG chọn tối đi 40% (`SELECT_DIM`) — bối cảnh chỉ tối ở chế độ xung
quanh (bối cảnh của góc nhìn theo hệ đã có màu riêng). Xem riêng không tối gì: không còn gì để lùi.
**Bối cảnh tự sáng theo viền, không theo đèn** (2026-09-30): bản chiếu sáng như mô thật ở độ đục 0,2 cho
mặt quay khỏi key light gần đen — 20% của gần-đen trên nền tối là mảng xám đen (thẻ Mũi, Cây phế quản, Thần
kinh hệ hô hấp "chìm"). Nay fresnel: tự phát sáng thêm ở viền, đục hơn ở viền. Kèm fill gián tiếp nâng vừa (môi trường 0,36, mặt đất đèn bán cầu
0x363a42 thay 0x14161a); key giữ nguyên để phổi/xương không cháy. Không có texture/GLB trong đường vẽ này
(mesh nhị phân: vị trí, pháp tuyến, chỉ số — không UV), nên không có lỗi colorSpace texture để sửa. Ảnh thu
nhỏ vẽ 2× rồi thu nhỏ: dây thần kinh 1–2 mm hẹp hơn một điểm ảnh ở 240 px, khử răng cưa trộn nó thành xám.

**Kiểu atlas là mặc định; bóng X-quang thành nút "Xuyên thấu"** (chủ sản phẩm, 2026-10-23). Bối cảnh mờ
kiểu X-quang (ba đoạn trên) làm mất định hướng: xem thận mà cột sống, xương chậu trong suốt thì không còn
biết thận nằm ở đâu. Nay bối cảnh vẽ ĐẶC bằng chính vật liệu thật (vân xương, có AO), và chỉ chỗ nó CHE cấu
trúc chính mới mờ — ba lượt có stencil (`drawScene`): cấu trúc chính ghi stencil = 2; bối cảnh đặc ở chỗ
stencil = 0; bối cảnh trước cấu trúc chính vẽ mờ theo lớp, mỗi lớp trừ stencil 1 — tối đa HAI lớp chồng
(thận ở toàn thân nằm sau 5–6 lớp; 10–25% mỗi lớp mà chồng hết thì thành mảng trắng đục). Đừng vẽ bối cảnh đặc trọn
vẹn cho gọn: bối cảnh hay BAO cấu trúc chính (phổi quanh phế quản, đốt sống quanh tuỷ) và nuốt mất nó.
**Mờ theo loại mô, không mờ đều** (`FADE_BY_LAYER`): xương 45%, cơ 25%, mô mềm 10% — số của chủ sản phẩm.
Xương không xuống 10%: mất xương là mất mốc. Cùng thang dùng khi chọn một cấu trúc sâu (lớp ngoài mờ, thay
0,18 đều cũ), lớp đang mờ chỉ vẽ mặt trước (hai mặt ở 45% cộng mặt trong thành lại bóng X-quang). Chọn một
cơ quan thì cơ quan KHÁC cũng mờ 10%: cùng lớp nội tạng nên luật lớp ngoài không chạm tới, mà ruột non che kín
thận.
**Khung AO = khung thường × AO** (2026-10-23). Bản đầu vẽ khung đứng yên qua EffectComposer vào bộ đệm
HalfFloat tuyến tính rồi mới tone-map: lớp mờ trộn trong không gian tuyến tính, nên dừng tay là xương 45%
trông như 70% và cả khung "nhảy". Nay khung đứng yên gọi đúng `drawScene` ra canvas như khung đang xoay,
GTAO chỉ tính bộ đệm AO, một quad nhân AO^(1/2,2) lên canvas (canvas đã sRGB; nhân AO tuyến tính thẳng thì
hốc tối hơn trước). Đo: khung thường trước/sau trùng pixel; khung AO lệch độ sáng trung bình < 1%. Đừng
đưa composer trở lại cho "gọn": pass hậu kỳ trên bộ đệm tuyến tính lại tách khung đứng yên khỏi khung xoay.
**Loại mảnh ở đỉnh, không ở điểm ảnh**: mảnh ẩn và mảnh không thuộc lượt đang vẽ bị đẩy ra ngoài clip
space trong vertex shader (một mảnh = một `partIndex`, cả tam giác rơi), và mỗi lượt chỉ đưa vào mesh có
mảnh cần vẽ ở lượt ấy (`showOnly`). Bản cũ `discard` ở fragment: vẫn tô mọi điểm ảnh của 2 triệu tam giác
dưới da rồi mới bỏ, và `discard` trong shader tắt early-z. Đã kiểm: khung thường trước/sau trùng pixel.
Tốc độ trên Intel UHD 730 (Chrome D3D11) KHÔNG tách được khỏi nhiễu: cùng một bản code chạy hai lần lệch
~2 ms/khung. Lợi ích chờ đợi nằm ở GPU giới hạn fill-rate (điện thoại) — chưa đo. Đo tốc độ: kiểm canvas có
đổi giữa hai lần chụp. "Tự xoay" không chạy khi đang chọn cấu trúc, nên đo ở đó là đo trang đứng yên
(từng ra 31 ms giả).
Xuyên thấu giữ nguyên đường cũ, kể cả 0,18 đều. Ảnh thu nhỏ luôn kiểu atlas (dùng chung cho mọi người đọc).
**"Cách vẽ" có ba kiểu** (`SceneState.look`, 2026-10-23): Đặc (mặc định), **Bán trong suốt**, Xuyên thấu.
Bán trong suốt = cùng luật "chỉ lớp che mới mờ", mờ 40–60% (`FADE_SEMI`: xương 60%, cơ 50%, mô mềm
40–50%, mô liên kết 30%) và chỉ MỘT lớp cửa sổ — hai lớp 50% chồng nhau đã 75%, đọc như đặc. Bộ chọn nằm
trong bảng bên trái (hệ / cấu trúc), không chỉ ở cột nút phải: cột ấy ẩn nút ở màn cao < 600 px vì chạm nút
trợ lý AI, còn bảng mở được ở mọi khổ. Nút Xuyên thấu ở cột phải giữ làm lối tắt.
Không có shadow map, không `transmission` (thêm một lượt cả cảnh ~2,3 triệu tam giác), không `aoMap` (mesh
không UV) — chiều sâu đến từ GTAO + ba đèn theo camera.

**Xương kiểu minh hoạ atlas, đo bằng số** (ảnh mẫu chủ sản phẩm, 2026-10-23). Xương cũ đo ra bão hoà
0,10 và tương phản p90/p10 1,4 — trắng sữa, phẳng; mẫu là vàng nâu bão hoà ~0,37, tương phản 2,0–3,2.
Nay (`BONE`): màu `#d8b07e`; lỗ xốp bằng nhiễu TẾ BÀO (lỗ tròn, thưa — ngưỡng trên nhiễu giá trị cho vệt
gạch chữ nhật màu gỉ), tắt dần khi nhỏ hơn ~2 điểm ảnh; vân dọc theo trục dài của hộp bao mảnh, chỉ ở xương
thon dài; hốc tối/mép sáng từ độ cong tính trên màn hình (đạo hàm pháp tuyến theo vị trí, không cần nướng dữ
liệu). Ngưỡng hốc để cao (30–170 /m): thấp hơn thì nếp gãy giữa tam giác của mesh thành vệt như VẾT NỨT trên
thân đốt sống. Tương phản đến từ hạ ánh sáng gián tiếp RIÊNG cho xương (×0,38) — hạ chung thì cơ, sụn thành
mảng đen trên thẻ. Đo lại: bão hoà 0,37–0,46, tương phản 1,3–2,15. Khoảng cách còn lại là hình học (mesh
BodyParts3D mượt, ít mốc) và texture vẽ tay — shader không bù được.
**Cơ quan, cơ, chiều sâu** (review 2026-10-23: tạng phẳng như nhựa, cơ 3/10). Cơ quan (thận, gan, tim,
dạ dày, ruột, bàng quang, tuỵ, lách): bao ướt bóng (clearcoat), loang khẽ, hốc tối theo cùng độ cong như
xương (rốn thận, kẽ quai ruột). Cơ: thớ theo trục dài hộp bao, CHỈ ở cơ thon dài (~2,6× bề ngang) — cơ hình
quạt có trục hộp bao không phải hướng thớ, không vẽ còn hơn vẽ sai. **Không vẽ gân ở hai đầu cơ**: dữ liệu có
4 mảnh gân; đoán gân theo đầu hộp bao là tô gân lên chỗ bám thịt — khẳng định giải phẫu sai. Chỉ nhiễu giá
trị (không nhiễu tế bào 27 lần thử như lỗ xương): cơ và tạng phủ phần lớn màn hình.
**Cơ theo ảnh HAA đùi trước (2026-10-26):** trục thớ = trục chính PCA của đỉnh, tính khi khối về —
hộp bao song song trục toạ độ nên cơ may, cơ khép dài có thớ đứng như cơ thẳng đùi. Thớ là nhiễu 2D
(dọc × MỘT hướng ngang), không 3D: cơ thon dần làm mặt cơ cắt qua ô nhiễu theo chiều thứ ba, thớ đứt
thành vệt ngắn. Hướng ngang trộn bề rộng/bề dày theo hướng nào trải rộng trên màn (như triplanar) — chỉ
bề rộng thì mặt bên ra vân vòng thớ gỗ. Kẽ thớ và bóng tối phải ĐỎ THẪM, không xám: trung vị đã khớp mẫu
từ đầu, lệch nằm ở hai đuôi (p10 bão hoà 0,58 so 0,79) → kẽ thớ nhân màu bớt lục/lam, ánh sáng gián tiếp
của cơ nhân `vec3` ngả đỏ. Đo giữa đùi, cùng cỡ: tương phản p90/p10 1,68 → 2,0 (mẫu 2,1), vân mảnh 6,1 →
13,5 (mẫu 11,7). Không bù được: mảng gân/cân trắng kem ở đầu cơ và bao cơ thẳng bụng (không có dữ liệu).
**Chiều sâu = phía sau
tối dần** tới −30% ở 0,12 × khoảng cách camera sau tâm nhìn, không shadow map: thêm một lượt depth cả cảnh mỗi
khung xoay, còn chỉ vẽ khi đứng yên thì "nhảy" như AO cũ. Bóng tiếp xúc = GTAO. Đo UHD 730 (p50, tự xoay):
không đổi trong biên nhiễu (cơ 5,0 → 3,7 ms, tiêu hoá 5,9 → 5,8 ms). Điện thoại CHƯA đo. Đo màu: xương giữ
nguyên (tương phản 1,81 → 1,87), gan 2,11 → 2,44; không có ảnh mẫu cơ quan để đặt đích bằng số.
**Chọn = chỉ viền.** Ám cyan 12% + phát sáng nền trên mô sẫm (thận) cộng thành tím nhạt, như cơ quan khác.
**"Cơ quan khác mờ 10%" không chạm cấu trúc chính của góc nhìn** (bàng quang 10% thành khối nâu đen), và khi
chọn một cơ quan thì mạch và thần kinh ngoài vùng chọn còn 40% — đục 100% thì chúng phủ kín bụng.
**Một lượt vẽ mờ không tự chồng lên chính nó** (`limitHook`): mỗi nhóm vật liệu gộp nhiều mảnh vào một
lượt vẽ, nên 20 quai ruột non ở 10% cộng thành ~88% đục. Lượt mờ thứ k (đếm trong `onBeforeRender`, tức
đúng thứ tự three.js vẽ) thử "k > stencil" rồi ghi k: mô khác nhau vẫn chồng, một mô chỉ một lớp. Cấu trúc
chính ghi 255 nên lớp mờ không đè lên nó. **Mô liên kết mờ 12%**, không theo 25% của lớp cơ: cân cơ thành
bụng là tấm mỏng trắng bạc phủ cả bụng, ở 25% thành màn trắng che thận.

**Ảnh thu nhỏ chụp mọi lớp ĐỤC**, không theo độ đậm đang có ở khung xem: độ đậm theo lớp bóc tính từ tập hệ đang bật, nên chụp khi đang ở "Phổi" (không hệ cơ) thì cơ opacity 0 — ảnh bìa "Cơ hít vào" chỉ còn bóng xương sườn. Mở góc nhìn luôn về nguyên khối, ảnh bìa phải khớp thế.

**Ảnh thu nhỏ theo lối atlas:** chỉ cấu trúc của thẻ (không bối cảnh), khung trong 6–94% chiều cao
vùng vẽ, lấp 86%. Nhãn nằm DƯỚI vùng vẽ, không phủ lên ảnh (2026-09-30) — bản trước chừa 20% đáy cho dải nhãn gradient. Sàn khoảng cách camera hạ từ 0,12 m xuống `controls.minDistance`
cho góc nhìn theo hệ — nắp thanh môn ~3,5 cm ở sàn cũ chỉ chiếm nửa khung. Trên SwiftShader, trang
crash sau ~40 ảnh (bộ nhớ tiến trình GPU, heap JS đứng yên ~200 MB) — chưa thấy trên GPU thật.

**Lưới Góc nhìn không nền gần đen** (2026-09-30): token `--gallery-*` trong `.atlas-gallery` (globals.css),
navy #090c14 đồng bộ header, thẻ #121620. Ảnh thu nhỏ nền trong suốt nên mô hình tối và bối cảnh mờ
chìm vào nền đen của cảnh; tương phản lấy từ quầng `--gallery-stage` sau mô hình, KHÔNG từ đổi vật
liệu/đèn — cảnh 3D chính vẫn #05070a (lý do ở `SCENE_BACKGROUND`).

**Mở rộng ra tim, nội tiết, tiêu hoá, tiết niệu, sinh dục (2026-09-30)** — `views-<hệ>.ts`, cùng quy trình hô hấp
(audit → mã FMA → `atlas-views.ts` → science-editor). Test "cấu trúc phủ đủ tập nổi bật" nay chạy cho MỌI hệ.
Đánh đổi dễ bị "sửa lại cho đẹp":
- Sinh dục: dữ liệu là MỘT người nam → tên "Hệ sinh dục nam". Không ghi "thiếu bìu/da dương vật": da là một
  mesh toàn thân, có thể đã gồm vùng đó — chỉ ghi thứ đếm được là thiếu (tuyến hành niệu đạo, ống phóng tinh).
- "Mạch máu lớn của tim": TM chủ dưới là bối cảnh mờ, không nổi bật — một mảnh dài tới chậu, nổi bật thì khung
  kéo xuống bụng (lý do như tổng quan tim).
- Mạch thận: `renal artery$` cũng khớp "…suprarenal artery" — phải `exclude: /suprarenal/`.
- Tiêu hoá: không có manh tràng, đại tràng sigma, ống hậu môn, tuyến mang tai (đã grep bảng mảnh gộp). Hầu nằm ở
  hệ hô hấp của dữ liệu → bối cảnh mờ ở tổng quan tiêu hoá. Tên nhóm mạch theo đúng tập mảnh ("Thân tạng và
  động mạch mạc treo tràng"), không "động mạch nuôi ống tiêu hoá" — tập có cả ĐM gan/lách, thiếu ĐM thực quản.
- Tim: khoang nhĩ là cấu trúc riêng — "Các buồng tim" chỉ hiện khoang, "Tâm nhĩ" (thành + khoang) không nằm
  trọn trong đó nên bảng sẽ có "Phần còn lại".
- Giác quan, bạch huyết, thần kinh (cùng ngày): lớp nhãn cầu lấy MẮT PHẢI (góc nhìn một mắt), hai mắt ở tổng quan
  là "Nhãn cầu phải/trái". Bạch huyết không một hàng mỗi nhóm hạch (~110): gom theo vùng (nông/sâu, thành/tạng).
  Tên hạch là đuôi của từ khác ("submandibular" ⊃ "mandibular", "epigastric" ⊃ "gastric") → regex phải `\b`
  + liệt kê tiền tố (supra/sub/retro-pyloric…). Phế vị và gian sườn dùng lại cấu trúc của hô hấp — khai báo
  trùng tập mảnh là hai hàng chồng nhau. Không ghi "thiếu ống ngực": lưới mạch ngực có thể đã chứa nó.
- Xương, cơ (2026-10-01): xương lệ, xoăn mũi dưới, cơ căng mạc đùi nằm hệ khác của dữ liệu → lấy theo mã/tên
  vào nhóm đúng. Hệ cơ chia theo KHU (khu trước cẳng tay…), không một hàng mỗi cơ. "Superficial perineal muscle"
  (FMA19728) là bản chép hình học của nửa phải cơ thắt ngoài hậu môn → bỏ qua `DROPPED_CONCEPTS`; trước đó comment
  để ngỏ "câu hỏi giải phẫu" — đã xét: cùng 240 đỉnh, trùng khít hộp bao, nằm sau ống hậu môn.
- Động mạch: "Right anterior segmental artery" (FMA8620) nằm ngang thận → loại khỏi tổng quan và mọi nhóm; "Set of
  dorsal digital arteries" cùng tên cho tay và chân → cấu trúc riêng ngoài nhóm chi. Khớp đuôi tên dễ lẫn:
  "epigastric" ⊃ "gastric" (từng làm cấu trúc thân tạng của tiêu hoá nhận ĐM thượng vị), "thalamoperforating" ⊃
  "perforating". Regex mạch vành ở tổng quan tim phải đồng bộ `CORONARY_ARTERIES` của views-cardiac.ts.
- Tĩnh mạch, mô liên kết, bề mặt cơ thể: nay MỌI hệ có góc nhìn theo hệ (test đòi mỗi hệ có tổng quan dùng được).
  Câu báo thiếu chỉ ghi thứ đếm được là không có, và không phủ định thứ có ở hệ khác (màng cứng tuỷ + lều tiểu não
  ở hệ thần kinh; tóc, lông mày là phần phụ của da). "Tĩnh mạch tim" đồng bộ ở tim và tổng quan tim như mạch vành.

**Chọn nhiều cấu trúc từ ô tìm** (2026-09-30): ＋ / Shift+Enter thêm-bỏ mà không đóng ô tìm; bấm tên vẫn thay cả
vùng chọn. Nhiều cấu trúc thì `chosen` = null — bảng chi tiết nói về MỘT cấu trúc, gộp là sai — mô hình xem riêng
hợp mảnh, link `?structure=a,b` (slug/mã FMA không chứa dấu phẩy). Tập chọn tự hết khi vùng chọn bị xoá ở lối khác.

**"Hệ tim mạch" là một hàng trong bảng hệ** (2026-10-01): tim, động mạch, tĩnh mạch gộp lại (`SYSTEM_GROUP`),
hàng con mở ra để bật riêng. Lý do: chủ sản phẩm so Human Anatomy Atlas — bật "Tim" riêng (18 mảnh) chỉ ra một quả
tim nhỏ giữa khung; người đọc muốn "hệ tim mạch" là tim + cây mạch. Thứ tự `SYSTEM_ORDER` và `?system=` không đổi.

### Hệ → Góc nhìn giải phẫu → Cấu trúc (2026-09-30)

Tab "Theo hệ" bản đầu bày ba cấp thẻ ngang hàng (Tổng quan / Nhóm / 20 thẻ cấu trúc) — chủ sản
phẩm chê giống thư viện mô hình hơn atlas để học. Nay lưới chỉ có **Tổng quan (một thẻ lớn) + góc
nhìn giải phẫu** (`kind: "group"`, đánh số); cấu trúc là lớp dưới, nằm trong **bảng "Cấu trúc"** của
trình xem sau khi mở một góc nhìn.

**Không đổi dữ liệu, chỉ thêm lớp đọc** (`atlas-model.ts`): `kind` cũ giữ nguyên nên mọi `?view=`
đã phát hành (kể cả `?view=trachea`) vẫn mở được; cấu trúc vẫn tìm được qua ô tìm.

**Cấu trúc của góc nhìn rút từ tập mảnh, không khai báo tay:** mọi `kind: "structure"` có mảnh nằm
trọn trong tập nổi bật, giữ cái lớn nhất (phổi phải thắng ba thuỳ). Nhờ vậy "Cơ hoành" hiện ở cả "Vị
trí của phổi" lẫn "Cơ hít vào" mà không chép danh sách. Mảnh không thuộc cấu trúc nào gom vào "Phần
còn lại" — test đòi mọi góc nhìn hô hấp không có hàng đó (sụn cánh mũi, đường đan hầu nằm hệ khác
nên phải thêm thẳng vào tổng quan). Góc nhìn không cấu trúc nào khớp (tổng quan tim, nội tiết) thì
không có bảng — chưa có preset cấu trúc cho chúng.

**Bảng thay chỗ danh sách hệ**, không đứng cạnh: trong góc nhìn theo hệ, bật/tắt hệ là rời góc nhìn,
nên danh sách hệ không còn việc. Chỉ ba thao tác cảnh làm được thật: chọn (tô sáng + bay tới), ẩn/hiện
(`hiddenIn`), xem riêng (`isolate` sẵn có). `hiddenIn` mang `viewId`: rời/đổi góc nhìn là tự hết hiệu
lực, không phải nhớ xoá ở từng lối ra; mở lại góc nhìn thì xoá. Mảnh đã ẩn không tính vào "Vừa khung".

**Cấp cấu trúc không có ảnh thu nhỏ** (`hasCard`): bớt ~25 lượt vẽ (~7 s/ảnh trên SwiftShader) và
giữ hàng đợi dưới ngưỡng ~40 ảnh làm tab headless crash.

**Ba trạng thái, không dựng bù** (`viewStatus`): `missing` → unavailable, không có thẻ, chỉ một dòng
dưới lưới nói thiếu gì (điện thoại không hover được để đọc `title`); `partial` → có thẻ, nhãn "Đang hoàn thiện", bảng Cấu trúc nhắc lại phần thiếu. `partial` khi phần có được TỰ NÓ đúng và hữu ích:
"Cơ thở ra" có gian sườn trong/trong cùng, ngang ngực, chéo bụng ngoài (thiếu cơ thẳng bụng, chéo bụng
trong, ngang bụng); "Thần kinh hệ hô hấp" có phế vị, thần kinh gian sườn, thân giao cảm của Z-Anatomy
(thiếu thần kinh hoành). Hai góc nhìn này từng là `missing` vì audit đầu chỉ tìm trong BodyParts3D.
"Khoang mũi" KHÔNG đặt: không có niêm mạc/khoang, thẻ vẫn tên "Mũi". "Rốn phổi" chỉ dựng phổi phải
(camera nhìn mặt trung thất từ +x; vẽ cả hai phổi thì phổi trái che). `quality` là đánh giá nội bộ,
không hiện cho người đọc.

### Chất lượng hình: audit trước, chỉnh cảnh sau (2026-09-30)

`scripts/atlas-asset-audit.ts` đo từng mảnh (tam giác, pháp tuyến, tam giác suy biến, số mảnh rời,
bản trùng) trên đúng các khối viewer tải. Kết quả chốt những việc KHÔNG làm:

- **Không chuẩn hoá scale/hướng:** BodyParts3D, Z-Anatomy, UMCG chung một hệ toạ độ (cây phế quản nằm
  trọn trong phổi Z-Anatomy, khí quản nối đúng). Một lớp biến đổi mỗi nguồn chỉ thêm chỗ sai.
  Ngoại lệ duy nhất: dời vùng đầu của Z-Anatomy (mục "Z-Anatomy" ở trên) — đo được 1 cm trên mảnh cứng,
  không phải chuẩn hoá scale/hướng.
- **Không texture/GLB mới:** dữ liệu không có UV; "bớt nhựa" là việc của vật liệu (metalness 0, độ
  nhám theo mô) và đèn theo camera — đã có, xem "Ánh sáng & vật liệu" trong `anatomy-scene.tsx`.
- **Pháp tuyến:** 0 hỏng trên mọi mảnh đo — không tính lại.

Những việc ĐÃ làm, kèm lý do:

- **Bỏ bản trùng cùng khái niệm** (`correctSystems`, khoá = khái niệm + số đỉnh + số chỉ số + hộp bao):
  4 cặp giống nhau từng byte (sụn nhẫn, xương móng, ĐM thân tạng, 2 nhánh ĐM gan phải) vẽ chồng →
  z-fighting và hai hàng trùng khi tìm. Cùng hình KHÁC khái niệm (cơ đáy chậu nông / cơ thắt hậu môn
  ngoài) giữ nguyên: đó là lỗi nguồn cần báo, không phải bản sao.
- **Sụn một màu** (`*.cartilage`): trước đây sụn thanh quản đỏ như cơ, sụn mũi hồng như da, sụn sườn
  trắng như xương — cùng một mô ba màu, và sụn thanh quản lẫn vào cơ quanh nó. Nhóm xếp theo tên FMA
  trong `anatomy-groups.ts`; xoăn mũi dưới là XƯƠNG nên về màu xương.
- **Ảnh thu nhỏ có bối cảnh:** bản trước bỏ bối cảnh vì ô cờ thu nhỏ thành moiré; bối cảnh nay là lượt
  trong suốt nên ảnh thẻ cho thấy cấu trúc nằm ở đâu (cây phế quản trong phổi, mạch phổi quanh tim).
  `camera.thumbnailFill` hạ riêng cho góc nhìn có bối cảnh rộng hơn tập nổi bật (khí quản trong phổi).
- **Góc nhìn mở đầu tải trước:** khối chứa mảnh của góc nhìn theo hệ đi đầu hàng; đủ nhóm đó là bấm
  được. Không tải lười hẳn từng góc nhìn: 18 khối dùng chung cho mọi góc nhìn, ảnh thu nhỏ/tìm kiếm/
  "Tách các lớp" cần cả cơ thể, nên phần còn lại vẫn tải ở nền.

### Da đục thì không vẽ lớp trong

Mạch và cơ nông của BodyParts3D lòi qua da vài mm (vệt đỏ/xanh ở cổ, cẳng chân). Khi da còn đục
hoàn toàn (slider 0, không chọn cấu trúc sâu, không góc nhìn) thì mọi hệ trừ bề mặt và giác quan
(mắt sau khe mi) không vẽ — hết vệt và bớt ~2 triệu tam giác. Năm mảnh bề mặt có nhóm màu riêng:
da / tóc–lông / môi (trước đây cùng một màu, tóc trông như da đầu).

### Khung mặc định và thanh cuộn dọc

Chiều cao hộp trên màn = min(FILL × khung xem, 88% vùng quan sát); FILL 74% desktop, 70%
tablet, 68% điện thoại. Đo thật (chỉ bật xương, nhìn thẳng — góc mặc định): 71% / 69% / 64%
khung xem. FILL tính trên CẢ khung xem: lấy 70% của vùng ĐÃ trừ thanh "Tách các lớp" là phần
trăm của phần trăm — bộ xương ~50% màn hình, bị báo hai lần. Vế 88% giữ bàn chân khỏi chui sau
thanh trượt. Tiêu đề và ô tìm là mẩu ở góc: KHÔNG trừ như dải ngang. Hệ cục bộ (não 17 cm, tim)
không phóng quá 3,5 lần cỡ toàn thân (`MAX_MAGNIFY`). Hộp bao các hệ đã rà: không mảnh lạc chỗ
nào kéo khung nhỏ lại (xương 0,01–1,71 m), nên không có bước lọc outlier.

Đang tách thì khung theo hộp bao THẬT của mảnh đang hiện (đã cộng độ dời) — đừng nội suy về
"khung lưới" giả định: ở 91% slider mảnh mới đi 40% đường tới ô lưới, tâm nội suy lệch và
"Vừa khung" đẩy mô hình lên mất nửa trên. Đổi hệ đưa slider về 0 (nguyên khối). "Đặt lại"
giữ các hệ đang bật và GIỮ bộ đếm zoom — đưa bộ đếm về 0 là cảnh đọc thành một lượt thu nhỏ,
tween đó đè mất tween về khung vừa.

Căn ngang: tâm vùng quan sát (giữa mép phải danh sách hệ và mép trái cột camera) bằng view
offset — đo 2026-09-29 lệch ≤ 0,5 px ở 1909/1440/1024/800 px. Bảng đổi cỡ mà canvas không đổi
(ResizeObserver trên các `data-atlas-avoid`) chỉ dời view offset, không đụng camera.

Khi phóng to vượt khung, thanh
cuộn dọc dời target + camera theo Y trong giới hạn hộp bao các hệ đang bật (có đệm: đỉnh đầu
và bàn chân không bị cắt ở hai đầu thanh). Vừa khung thì target được kéo dần về giữa — không
nhảy. Zoom quanh tâm (`zoomToCursor` TẮT — theo con trỏ thì phóng to lệch trái, thu nhỏ lệch phải); vừa khung thì tâm tự kéo về giữa theo cả hai trục.

### Provenance: một sổ (`provenance.ts`), bốn vai, kiểm bằng tệp thật

Bảng "Nguồn dữ liệu giải phẫu" đọc URL/giấy phép từ `ATLAS_PROVENANCE`, không viết cứng
trong JSX. Kiểm 2026-09-28 bằng chính tệp: `isa_BP3D_4.0_obj_99.zip` tải từ archive chính
thức có đúng 2.234 OBJ, trùng 2.234/2.234 mã mảnh của `atlas.json` — dù dữ liệu đến qua
repo Human Atlas chứ không tải thẳng. Hai điều bản cũ nói sai, đừng viết lại:

- **Tên tiếng Anh hiển thị là của BodyParts3D** (header OBJ, bảng concept), không phải
  FMA. FMA 5.1.0 chỉ cho Latin, đồng nghĩa, cha, TA98. BodyParts3D dựng trên FMA 3.0.
- **Chuyển đổi hình học (đổi trục, đơn giản hoá, đóng gói) và cách gom 15 hệ là của Human
  Atlas**, không phải Sciencepedia. Sciencepedia: tên Việt, dịch mô tả hệ, mô tả Level 2,
  sửa 5 cấu trúc não thất.
- Chú thích trong OBJ còn ghi CC BY-SA 2.1 JP; trang giấy phép chính thức (cập nhật
  2025-02-27) ghi CC BY 4.0 — trang của bên cấp phép là căn cứ.

### Dữ liệu cấu trúc: FMA làm giàu ngoại tuyến, viewer chỉ đọc bản đã kiểm

`scripts/anatomy-enrich.ts`: `atlas.json` → mã FMA duy nhất (3.432 khái niệm, không phải
2.234 mảnh — một khái niệm gom nhiều mảnh) → FMA 5.1.0 qua EBI OLS → tên Latin, đồng nghĩa,
cha is-a/part-of, TA98 → Zod → `data/anatomy/fma-structures.json` (nguồn thật, commit, diff
được) → `--upload` đẩy bản gọn + `.gz` lên R2 có dấu vân → sửa `ANATOMY_DATA_FILE`. Viewer
tải lười SAU danh mục, không chặn gì; không có lượt gọi API y sinh nào khi người đọc bấm.

- **Khoá là mã FMA**, kể cả `EXPLAINED` (trước đó khoá theo tên Anh viết thường). Tên đổi
  khi bộ dữ liệu dựng lại; mã thì không.
- **OLS chứ không `fma.owl`**: tệp OWL 198 MB; OLS phục vụ đúng bản 5.1.0 dưới dạng JSON kèm
  nhãn mọi lớp được trỏ tới, một lượt gọi mỗi khái niệm là đủ. Script dừng nếu OLS đổi
  phiên bản — bản mới phải kiểm lại giấy phép trước.
- **Giấy phép kiểm ở tệp `LICENSE` của bản phát hành** (CC BY 4.0), không ở registry: OBO
  Foundry và OLS ghi "CUSTOM" kèm link chết. Ghi công ở `licenses/human-atlas/FMA-ATTRIBUTION.md`
  và bảng "Nguồn & ghi công".
- **Latin chỉ nhận giá trị FMA gắn `language: Latin`**: danh sách non-English equivalent trộn
  Pháp/Đức/Tây Ban Nha; đoán theo mặt chữ ("Cor" hay "Coeur") là bịa. Phải dùng API v2 của
  OLS — v1 làm phẳng mất nhãn ngôn ngữ.
- **`TA_ID` của FMA là TA98, không phải TA2.** Lưu `ta98`; `ta2` để `null` cho tới khi có
  nguồn ánh xạ thật. Đừng "nâng cấp" TA98 thành TA2 — hai bảng mã khác nhau.
- **9 mã BodyParts3D không còn trong FMA 5.1.0** (dựng trên FMA cũ hơn) nằm ở `unresolved`,
  không đoán mã thay thế theo tên.
- **"Thuộc" chọn cha có mặt trong atlas** (`primaryPartOf`): FMA cho tim tám cha part-of
  (hệ tim mạch nam, nữ, chung, trung thất…); lấy mục đầu là lấy ngẫu nhiên. Cha is-a không
  hiện — nó là lớp ontology ("Organ with cavitated organ parts"), đúng mà vô nghĩa với người đọc.
- **Cache thô `.cache/anatomy/` gitignored** và giữ cả cấp máu, thần kinh chi phối… (Level 3)
  — lượt sau đọc lại cache chứ không tải lại.

### Level 2: viết tay có bằng chứng, máy kiểm hình thức, science-editor kiểm nghĩa

`data/anatomy/content-l2.json`: tóm tắt / vị trí / chức năng song ngữ, mỗi trường kèm câu trích
NGUYÊN VĂN từ nguồn (52 mục đầu: OpenStax A&P 2e; từ 2026-10-03: Wikipedia tiếng Anh — lý do ở
gạch đầu dòng "Nguồn mới" bên dưới). `scripts/anatomy-content.ts` (gọi từ `anatomy-enrich.ts`) loại
mục nếu: câu trích không có nguyên văn trong mục sách đã tải, một con số trong câu không có
trong câu trích chống lưng, trường không có bằng chứng, hoặc câu rào đón khi nguồn không rào
đón. Chỉ mục có `review` (science-editor) vào bản phát hành; câu trích ở lại repo, không lên R2.
Bộ kiểm còn chặn tiếng Anh trùng ≥10 từ liên tiếp với câu trích (giấy phép) và cảnh báo khi rơi
từ hạn định của nguồn. Lượt đầu nó bắt ngay một câu trích bị tự điền nốt phần cuối — đó là lý do nó so nguyên
văn chứ không tin người viết.

- **OpenStax A&P 2e là CC BY-NC-SA 4.0**, không phải CC BY. Chỉ dùng làm nguồn dữ kiện, câu
  chữ tự viết; chép hay phỏng sát câu thì trang kế thừa phi thương mại + share-alike.
- **Nguồn mới cho Level 2 là Wikipedia tiếng Anh (`wikipedia-en`), không phải OpenStax.** Trang
  sách OpenStax ghi sách "may not be used in the training of large language models or otherwise
  be ingested into large language models or generative AI offerings without OpenStax's prior
  written permission" — mà mục Level 2 do AI soạn từ chính văn bản nguồn. Chủ sản phẩm chốt
  2026-10-03: dùng Wikipedia (CC BY-SA 4.0) cho mục mới; 52 mục OpenStax cũ giữ nguyên chờ quyết
  định riêng. Đừng "tiện tay" thêm câu trích OpenStax vào mục mới. `section` của Wikipedia là tên
  bài; `sectionText()` cắt `#mw-content-text` và bỏ số chú thích `[n]` để câu trích không phải mang
  chúng. Chọn khái niệm để viết theo mức phủ đo trên dữ liệu (lớp ontology trừu tượng như "Organ
  component" bị loại), và kiểm khái niệm ấy rơi vào những mảnh nào: "Muscle of face" của FMA thực
  ra phủ cơ lưỡi, vòm miệng, vận nhãn; "Long bone" phủ cả xương sườn, mà bài Wikipedia "Rib" tự
  mâu thuẫn (mở đầu: xương dài cong; đoạn sau: xương dẹt) — nên viết mục riêng cho khái niệm con
  thay vì một đoạn chung sai cho nửa số mảnh. Phân loại xương theo FMA (cái panel hiện), không
  theo câu ví dụ của bài: science-editor gỡ xương lệ, lá mía, sườn khỏi ví dụ "xương dẹt" vì FMA
  xếp chúng vào xương không đều/xương dài.
- **Viết cho khái niệm chung, cấu trúc con kế thừa** (`resolveContent`): "Xương đùi trái" is-a
  "Xương đùi"; mảnh không có is-a mang nội dung thì thử cha part-of. Khoá nội dung được là mã
  không có mảnh (Phổi FMA7195, Nhãn cầu FMA12513, Cơ ngực lớn FMA9627). Kế thừa luôn hiện
  trong khung "Về <cha>" — không bao giờ như mô tả của chính mảnh đang chọn.
- **Nội dung có nguồn thắng `EXPLAINED`** (lời giải thích port từ bản gốc, không nguồn).

### Mô tả Wikipedia: cấu trúc chính, rồi nhóm (2026-10-01)

Thứ tự lùi trong bảng chi tiết: nội dung L2 (riêng → kế thừa) → `EXPLAINED` → gloss Wikipedia
của chính cấu trúc → **mô tả nhóm** → mô tả hệ. Hai tầng sau luôn nằm trong khung "Về …".

- **Nguyên văn tiếng Việt chỉ lấy câu đầu.** Câu thứ hai của bài vi hay là câu so sánh dịch vụng
  ("…vốn có kích thước…" ở Xương quay); 12/108 câu đầu cũng bị science-editor bỏ (sai khoa học,
  hỏng chữ). Mục bị bỏ ghi `dropped` — chạy lại script không được tra lại đúng câu vừa loại.
- **Tên trần một từ dễ trùng bài ngoài giải phẫu**: "Radius" → bài hình học "Bán kính", "Trapezoid"
  → "Hình thang", "Lens" → thấu kính quang học. Ép tiêu đề trong `FAMILY`/`TITLES`, đừng tin heuristic.
- **Mô tả nhóm** (`scripts/atlas-group-descriptions.ts`): ~2.000 mảnh (nhánh mạch, từng hạch, hồi
  não) không có bài riêng và sẽ không bao giờ có; nhóm cấu trúc chứa chúng (góc nhìn kind
  `structure`) thường có. Câu phải ĐÚNG CHO CẢ NHÓM: bài của một thành viên ("Radial artery" cho
  "Động mạch quay, trụ, gian cốt") bị bỏ, kể cả khi câu tự nó đúng — người đọc bấm động mạch trụ
  sẽ đọc nó như mô tả của động mạch trụ. Vì rủi ro ghép bài cao hơn tên cơ quan, CHỈ mục đã qua
  science-editor ra client; 61 nhóm bỏ trống là có chủ ý (thà về mô tả hệ còn hơn tả sai nhóm).
- **Gloss và mô tả nhóm có bản en riêng, không bao giờ rơi về câu tiếng Việt** (2026-10-03). Hai
  lớp này ra đời trước Level 2 và chỉ lưu bản Việt, nên bản tiếng Anh của site từng hiện câu tiếng
  Việt cho ~340 mảnh. Bản en là câu NGUYÊN VĂN bài Wikipedia tiếng Anh (`--merge-en` kiểm đoạn con
  nguyên văn), qua science-editor cùng chuẩn "đúng cho cả nhóm". Nhóm/gloss thiếu bản en thì bản
  tiếng Anh lùi về mô tả hệ (luôn song ngữ) — đừng "tiện" hiện bản Việt kèm nhãn.

---

### Mặt cắt theo cao độ: lát `band` neo vào đĩa gian đốt (2026-10-20)

Đoạn tuỷ (cổ / ngực / thắt lưng / cùng) không có lưới riêng: tuỷ Z-Anatomy là MỘT khối. Mỗi đoạn là
một góc nhìn `band` — lát ngang giữa hai cao độ của cùng khối ấy. Những điều đã chốt:

- **Cao độ sinh từ dữ liệu, không gõ tay.** `band` khai mốc giải phẫu ("0,48 quãng từ tâm đĩa C6–C7
  tới tâm đĩa C7–T1"); `atlas-views.ts` phân giải thành số vào `view-parts.generated.json`, dừng nếu
  một mốc khớp ≠ 1 mảnh. Nhập lại asset thì lát đổi theo. Mốc là TÂM ĐĨA, không phải hộp đốt sống: mỏm
  gai chúc xuống làm hộp T9 và T10 chồng nhau ~3 cm.
- **Ranh giới là trung bình người lớn từ tài liệu** (Frostell 2016, khớp Canbay 2014; cách tính ở
  `views-nervous.ts`). KHÔNG suy từ rễ Z-Anatomy: 21 rễ là sơ đồ, nằm ngang ngay ở lỗ gian đốt, tức là
  theo đốt sống — đúng thứ mà đoạn tuỷ lệch khỏi. Vì thế lát cũng không hiện rễ. Hệ số chỉ nằm trong
  code; câu `partial` nói đây là trung bình, lệch một đốt hoặc hơn ở từng người, và lưới là sơ đồ (không
  phình cổ, dày hơn thật, nón tới L3).
- **Bối cảnh không bị cắt** (khác `clip`): đốt sống mờ trọn vẹn cạnh lát mới thấy đoạn tuỷ nằm cao hơn
  đốt cùng số. Raycast cũng không lọc bối cảnh theo lát. `clip` (mặt cắt chậu, tim) vẫn cắt cả bối cảnh.
- **Đổi SỐ mặt cắt là đổi shader** (`NUM_CLIPPING_PLANES`): `applyClip` so chữ ký (số mặt, bối cảnh có
  cắt) rồi mới `needsUpdate`; giá trị mặt là uniform. Đã kiểm chuyển thẳng 1 mặt (chậu) → 2 mặt (cổ).
- **Khung camera kẹp theo lát** (`clampToBand`, cả ảnh thu nhỏ): không thì 10 cm tuỷ cổ khung theo cả
  49 cm tuỷ. Lát ngắn (thắt lưng, cùng ~5 cm) hạ `fill` để thấy vài đốt quanh nó.
- **Lát dày (đoạn tuỷ) để hở mặt cắt.** Vật liệu DoubleSide nên nhìn vào lát thấy mặt trong; nhìn từ
  bên thì không cần nắp.

### Lát mỏng `section`: mặt cắt lấp kín (2026-10-20)

Chụp thử lát 3 mm ngang C5 nhìn từ trên khi để hở: mỗi bó chỉ còn viền 1 px, như vòng rỗng — KHÔNG đọc
được. Nên lát `band.section` (bó tuỷ) lấp mặt trên. Những điều đã chốt:

- **Nắp tính trên CPU từ chính lưới** (`section.ts`): giao lưới với mặt y = đỉnh lát → vòng kín → tam giác
  hoá, vòng trong vòng là lỗ. Không dùng stencil: stencil cho một màu cho cả mesh gộp, còn nắp phải mang màu
  TỪNG bó. Nắp là mesh gộp theo nhóm, dùng chính vật liệu nhóm + `partIndex` — ẩn/chọn/rê chuột/bối cảnh
  mờ đi theo mảnh không cần đường riêng; raycast có `capPickers` (thân bó bị cắt, nhìn từ trên không còn gì
  để trúng).
- **Tam giác nắp phải quay +y.** Lượt bối cảnh (`ghostMaterial`) là FrontSide: nắp quay xuống thì chất xám
  bối cảnh chỉ còn viền. ShapeUtils trả CCW trên (x, z) = pháp tuyến −y → đảo thứ tự; test khoá.
- **Chất trắng KHÔNG lấp.** Lưới chất trắng ZA không đa tạp (cạnh chữ T): bỏ vòng không khép. Đã thử đi
  tiếp nhánh chưa dùng và khép khe nhỏ → vòng 16/154 điểm, nắp sai hình — tệ hơn không có nắp. Vùng chất
  trắng ngoài các bó vì thế để tối; câu `partial` nói rõ. Đừng "cho đủ" bằng thân chất trắng: mặt ngoài
  trùng bó, nhấp nháy (xem mục Z-Anatomy đợt 2).
- **Khung theo hộp NẮP, không theo hộp mảnh kẹp y.** Kẹp y chưa đủ: x/z của hộp vẫn trải theo cả tuỷ cong
  (z lệch ~5 cm), lát hiện nhỏ và lệch. `capKey` nằm trong khoá cache `currentBox` — thiếu nó, `updateScroll`
  kéo tâm về hộp cũ, đích lệch 1,7 cm, lát rơi khỏi khung. Nắp có sau khi khối về → khung lại qua đúng
  đường "đổi góc nhìn" của vòng trạng thái (`capsRefit`); gọi `fit` thẳng từ `loadChunk` thì không ăn.
  Sàn zoom 3 cm cho lát này (`minDistanceFor`), tính theo định nghĩa góc nhìn chứ không đọc
  `controls.minDistance` — ảnh thu nhỏ khung góc nhìn khác với góc nhìn đang mở.
- **Mốc `between`**: lát đặt theo phân số TRONG dải đoạn tuỷ (Frostell), không theo đĩa gian đốt.
- **Mặt cắt ZA là MỘT khuôn phóng to/nhỏ dọc tuỷ** (đo 7 cao độ: tỉ lệ sừng/bó không đổi, cỡ ±20%) — hình
  chất xám không đổi theo tầng như thật. Vì thế chỉ có lát cổ; lát ngực/thắt lưng/cùng sẽ cho hình sai.

## Triển khai

Vercel, project `sciencepedia`, region `icn1` (Seoul — gần Supabase `ap-northeast-2`;
đổi region Supabase thì sửa `vercel.json`).

Build command trong `vercel.json`:

```
prisma migrate deploy && prisma generate && next build
```

**Migration tự chạy mỗi lần deploy.** Không phải chạy tay, và cũng có nghĩa là một
deploy sẽ đẩy schema prod đi theo code — cân nhắc điều đó khi deploy một nhánh có
migration đi trước `main`.

Production deploy từ `main`. Xem `docs/process/` cho quy trình phát hành.

---

## Ảnh — ba kho, ba lý do

| Kho | Chứa gì | Vì sao ở đó |
|---|---|---|
| **Cloudflare R2** | Toàn bộ ảnh tĩnh: hero, bìa thiên thể, ô "khám phá", và bìa tự vẽ của bài khái niệm | 50 tệp, ~5,4 MB, gần như không đổi. Để trong `public/` thì mỗi deploy đóng gói lại toàn bộ và mọi lượt tải tính vào băng thông Vercel. R2 **không tính phí egress**. |
| **Supabase Storage** | Không còn ảnh mới nào. Bucket cũ giữ lại vì `npm run covers:mirror` đã sao hết sang R2, nhưng chưa xoá | Xoá bucket là thao tác một chiều; để đó tới khi chắc chắn không còn URL nào trỏ vào. `scripts/setup-storage.ts` đã xoá 2026-12-14 (audit P2-5) cùng `@supabase/supabase-js`. |
| **`public/`** | Chỉ còn `icon.svg` | Favicon phải nằm cùng gốc với trang. |

Hai script dựng ảnh — `npm run covers:build` (bìa tự vẽ) và `npm run covers:bodies`
(bìa thiên thể) — ghi ra `assets/` chứ không `public/`. `assets/` bị gitignore: đó là
thư mục dàn, dựng lại được bất cứ lúc nào. Đẩy lên bucket bằng
`npm run assets:upload -- --write` (chạy khô là mặc định); nó giữ nguyên đường dẫn
tương đối thành tiền tố khoá (`covers/…`, `sky/…`) và kiểm lại bằng chính URL công
khai sau mỗi tệp.

Với `covers:build --apply`, thứ tự bắt buộc là **tải lên trước, ghi CSDL sau** —
ghi trước thì bài hiện ô đen cho tới khi tệp có mặt.

`assets:upload` ký SigV4 bằng `node:crypto` (`scripts/r2-client.ts`) thay vì kéo
`@aws-sdk/client-s3` vào: vài chục gói cho hai thao tác chạy tay dăm lần một năm là
cái giá sai.

**Đệm bao lâu tuỳ tên tệp.** Biến thể do `images:variants` dựng mang 8 ký tự hash của
ảnh gốc cộng công thức dựng (`sky/m31.0a1d4b8b-640.webp`) và được đệm
`public, max-age=31536000, immutable`. Mọi tệp khác — bìa gốc `covers/<slug>.webp`,
`article/<slug>.jpg` — giữ `max-age=86400`.

Vì sao phải có hash mới dám đệm một năm: tên theo CHỖ (`sky/m31-640.webp`) bị ghi đè
khi thay ảnh, và trình duyệt đã từng xem giữ bản cũ suốt `max-age` mà không có cách nào
gọi về. Trước 2026-09-17 các biến thể mang tên theo chỗ nên chỉ dám đệm một ngày — tức
khách quay lại sau một ngày tải lại toàn bộ ảnh, và mỗi lượt ấy tính vào giới hạn tốc độ
không công bố của `r2.dev`. Có hash thì ảnh đổi → tên đổi → bản kê đổi, tệp cũ không bao
giờ bị ghi đè.

Hai cái bẫy nếu sửa chỗ này:

- **Đổi tham số `sharp` (chất lượng, định dạng) mà không tăng `RECIPE`** trong
  `scripts/build-image-variants.ts` → byte mới dưới tên cũ đang đệm một năm. Hash chỉ
  từ ảnh gốc là không đủ, nên công thức góp vào hash.
- **Đẩy bản kê lên production trước khi đẩy tệp lên R2** → trang trỏ vào tên chưa tồn
  tại. Thứ tự: `images:variants --write` → `assets:upload --write` → commit bản kê.

Biến thể tên cũ (không hash) vẫn nằm trong bucket sau lượt đổi này; bản deploy cũ còn
trỏ vào chúng cho tới khi bản mới lên. Không có gì trỏ vào chúng nữa sau đó, xoá được.

---

## Ảnh tĩnh KHÔNG đi qua `/_next/image`

Ngày 2026-09-16, production trả **HTTP 402 `OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED`**
cho mọi biến thể ảnh chưa nằm sẵn trong cache: hạn mức Image Optimization của tài khoản
Vercel đã cạn.

Triệu chứng độc ở chỗ nó **không hỏng đều**. Biến thể đã cache vẫn hiện, biến thể mới
thì chết — nên ảnh hỏng theo bề rộng màn hình của từng khách chứ không theo trang, và
mở máy mình ra xem thì thấy bình thường.

```
/_next/image?url=/images/hero-galaxy.jpg&w=828  -> 402
                                         &w=3840 -> 200   (cache cũ)
wikimedia … &w=256      -> 200   (cache cũ)
wikimedia … &w=3840&q=40 -> 402
```

**Đổi kho ảnh không chữa được.** Ảnh Wikimedia cũng chết y hệt, mà Wikimedia đâu phải
Vercel hay R2 — nút thắt nằm ở bộ tối ưu, không ở nơi chứa ảnh. Ai định "chuyển ảnh về
chỗ khác cho nhẹ" lần sau nên đọc lại đoạn này trước.

Cách chữa: dựng SẴN các bề rộng (`npm run images:variants`) và cho trình duyệt tải
thẳng từ R2 qua `<AssetImage>` (`src/components/ui/asset-image.tsx`). Egress R2 miễn
phí, và không cú nào chạm hạn mức Vercel nữa. Hero đo được:

| | Byte |
|---|---|
| JPEG gốc | 285 KB |
| 640w WebP (điện thoại thật sự tải) | 6 KB |
| bản `/_next/image` cũ ở 3840w | 51 KB |

**Quy tắc:** ảnh trên R2 dùng `<AssetImage>`, không dùng `next/image`. Thêm ảnh mới thì
tải lên R2, chạy `images:variants -- --write`, rồi `assets:upload -- --write`; bản kê
`src/lib/image-variants.json` được commit vì component cần nó lúc render.

Bìa trong CSDL (`Article.coverImage`, `Category.coverImage`) đã được sao hết về R2 bằng
`npm run covers:mirror`. Script tải đúng tệp đang hiển thị và đặt lại ở R2 — **không**
đổi ảnh, không cắt, không nén — nên `coverImageCredit` vẫn đúng và điều kiện ghi công
của giấy phép Wikimedia/Unsplash vẫn được giữ. Bài mới do pipeline sinh ra có thể lại
mang URL ngoài; chạy `covers:mirror` lần nữa là xong, nó bỏ qua những gì đã ở trên R2.

`<CoverImage>` giữ nhánh `next/image` cho đúng khoảng thời gian ấy — nhánh đó vẫn dính
402, nhưng `onError` lui về dải màu thay vì để lại ô đen.

Danh sách host hợp lệ của biểu mẫu quản trị (`isAllowedImageUrl` trong `src/lib/utils.ts`)
đọc host R2 từ cùng biến môi trường. Quên chỗ này thì biên tập viên bị từ chối đúng
những URL mà trang đang hiển thị bình thường.

Vì sao là `<img srcset>` chứ không `next/image` kèm `unoptimized`: `unoptimized` bỏ luôn
`srcset`, tức điện thoại tải đúng tệp gốc 285 KB cho một ô rộng 360 px. Thứ đáng giữ
lại của `next/image` là `srcset`, không phải phần biến đổi ảnh lúc chạy.

Vì sao WebP mà không AVIF: `<img srcset>` chỉ trỏ được một định dạng; muốn cả hai phải
`<picture>` hai nguồn, gấp đôi số tệp. WebP chạy trên mọi trình duyệt còn được hỗ trợ.

### Đường tải lên cũng dựng sẵn các cỡ

`/api/upload` ghi thẳng vào R2 (`src/lib/storage.ts`), chuyển ảnh sang WebP và dựng đủ
các nấc **ngay tại lượt tải lên**, rồi trả về URL của nấc lớn nhất.

Cách rẻ hơn là để `images:variants` chạy sau. Nhưng khi đó ảnh vừa tải trông hoàn hảo
trong trang quản trị rồi hỏng ngoài trang công khai, và chỉ hỏng ở vài bề rộng màn
hình — kiểu lỗi phát hiện muộn nhất có thể. Vài giây ở lượt tải lên đổi lấy việc không
ai phải nhớ chạy ba lệnh.

**Quy ước tên tệp thay cho bản kê.** `image-variants.json` sinh lúc dựng nên không thể
biết ảnh tải lên sau đó. Vì vậy đường tải lên tự ràng buộc: dựng đủ các nấc `LADDER`
không vượt bề rộng gốc, và URL trong CSDL trỏ nấc LỚN NHẤT. Con số trong tên tệp
(`…-1400.webp`) nói luôn "có tới đây", và `assetSrcSet()` suy ngược cả bộ. Bản kê vẫn
đứng trước vì ảnh dựng lúc build có bề rộng gốc lẻ (800, 1760, 3200…) mà chỉ nó biết.

**Xoá ảnh thì HỎI R2, đừng đoán theo `LADDER`.** Lượt đầu viết `deleteImage` đoán — và
phép thử cho thấy nó để sót đúng bản to nhất, vì nấc lớn nhất bằng bề rộng gốc nên gần
như luôn là con số lẻ ngoài `LADDER`. Xoá mà để lại bản to nhất thì tệ hơn không xoá:
người ta tin là đã xoá.

`sharp` phải nằm trong `dependencies` (không phải `devDependencies`) và trong
`serverExternalPackages` — nó là thư viện native, gói vào bundle server thì bản nhị
phân đúng nền tảng bị bỏ lại.

### Dán URL ảnh ngoài cũng tự về R2

Ô "Hoặc dán URL ảnh có sẵn" chỉ lưu một chuỗi, nên trước đây dán URL Wikimedia rồi
bấm Lưu sẽ để lại một bìa trỏ ra ngoài: không có các cỡ dựng sẵn, rơi về `next/image`,
dính 402. Chữa được bằng `images:credit` rồi `covers:mirror` — tức một bước phải nhớ
bằng đầu, và bước bị quên thì hỏng âm thầm.

`intakeCover()` (`src/lib/cover-intake.ts`) chạy ngay trong lượt lưu bài và lưu lĩnh
vực: lấy ghi công từ Commons, kéo ảnh về, dựng các cỡ trên R2, trả lại URL R2.

**Thứ tự trong hàm là bắt buộc: ghi công TRƯỚC, sao ảnh SAU.** Ghi công suy ra từ tên
tệp Commons nằm trong URL; sao ảnh xong thì URL không còn dấu vết ấy.

**Hỏng thì vẫn lưu.** Hàm không bao giờ ném lỗi — Wikimedia chậm hay R2 trục trặc là
chuyện của bên thứ ba, chặn lượt lưu vì thế là đổi một phiền toái nhỏ (bìa còn trỏ ra
ngoài, `covers:mirror` dọn sau) lấy một phiền toái lớn (biên tập viên mất bài đang
viết).

Lúc SỬA lĩnh vực chỉ ghi ghi công khi thật sự suy ra được (`coverWrite` trong
`taxonomy.ts`). Ghi thẳng cả ba trường thì mỗi lượt sửa sẽ đặt `coverImageCredit = null`
và xoá mất thứ `images:credit` đã điền.

Phần suy ghi công nằm ở `src/lib/commons-credit.ts`, dùng chung với
`scripts/backfill-image-credit.ts` — một cách suy, hai nơi gọi.

#### Unsplash: phải dán URL TRANG ảnh

URL trên CDN có dạng `images.unsplash.com/photo-1454789548928-9efd52dc4031`. Chuỗi
`photo-…` ấy **không phải** id ảnh của Unsplash. Đo ngày 2026-09-16:

```
unsplash.com/photos/<id CDN>       → 401 (tường chặn bot)
api.unsplash.com/photos/<id CDN>   → 401
EXIF / IPTC / XMP của tệp ảnh      → rỗng sạch
```

Nghĩa là từ một URL CDN thì **không có đường nào** suy ra tác giả, kể cả khi có khoá
API. Muốn ghi công đúng thì phải dán URL trang ảnh (`unsplash.com/photos/…`) — nơi
duy nhất chứa id tra cứu được. `src/lib/unsplash.ts` tra API lấy tác giả và bản gốc,
`intakeCover` dùng kết quả đó rồi mới sao về R2.

Khoá: `UNSPLASH_ACCESS_KEY` (đăng ký miễn phí ở unsplash.com/developers). Bỏ trống thì
dán URL trang ảnh sẽ bị bỏ bìa — nhánh này KHÔNG được phép hụt mà vẫn lưu, vì đầu vào
là một trang HTML.

Hai nghĩa vụ theo điều khoản API, cả hai đã cài sẵn: gọi `download_location` mỗi lần
dùng ảnh (đếm lượt về cho tác giả), và link ghi công mang `utm_source`/`utm_medium`.

Id ảnh dài đúng 11 ký tự base64url, tức **chứa được dấu `-`**. Tách id bằng cách cắt
theo dấu gạch cuối cùng là sai và sai lác đác (chỉ với id có gạch) — cắt theo độ dài.

---

Kết quả sau lượt chuyển 2026-09-16: mọi trang nội dung render **0** URL `/_next/image`.
Còn lại đi qua bộ tối ưu chỉ có ảnh người dùng tải lên (avatar) và ảnh EPIC của NASA —
ảnh EPIC vốn đã `unoptimized` vì nó đổi từng giờ.

URL R2 dựng bằng `assetUrl()` trong `src/lib/asset.ts`, **không viết cứng trong
component**. Gốc URL đọc từ `NEXT_PUBLIC_ASSET_BASE_URL`; `next.config.ts` đọc cùng
biến ấy để mở `images.remotePatterns` — một nguồn sự thật, nên không có cảnh đổi
host rồi ngồi đoán vì sao `next/image` trả 400.

**Host là tên miền riêng `assets.sciencepedia.vn` (từ 2026-12-31).** `pub-….r2.dev` bị
Cloudflare giới hạn tốc độ và không có bộ đệm biên. URL cũ còn nằm trong CSDL nên
`assetKey()` nhận cả hai host rồi phát lại qua host mới, và Public Development URL phải
để bật: ảnh trong thân bài cũ vẫn trỏ thẳng vào đó.

Đánh đổi đã chốt: bộ ảnh này **không còn trong git**. Thay một tấm là tải trực tiếp
lên bucket — R2 là bản duy nhất, không có bản trong repo để đối chiếu. Đổi lại,
`git clone` nhẹ đi 4,5 MB và deploy không phát lại thứ chưa từng đổi.

---

## Tìm kiếm

Postgres FTS (chủ sản phẩm chốt 2026-10-09: **không dùng Meilisearch**; code Meilisearch còn để dành, chỉ bật khi đặt `MEILISEARCH_HOST` — hiện không đặt ở đâu). Bài đổi status là tự vào/ra kết quả, không có bước reindex. HTML highlight từ search **phải** đi qua
`highlightToSafeHtml()` — không đưa thẳng vào `dangerouslySetInnerHTML`.

---

## Song ngữ

next-intl, hai locale `vi`/`en`. Mọi chuỗi mới phải có mặt ở **cả** `messages/vi.json`
và `messages/en.json`. Nội dung song ngữ trong DB dùng `pick()` / `pickName()` từ
`@/lib/i18n-content`, không hardcode.

Cấm fallback hiển thị tiếng Việt trong trang tiếng Anh, cấm dịch máy tại runtime.

## Xuất bản tự động — gate ở đâu và vì sao ở đó

Thêm 2026-09-05.

Pipeline 11 bước chạy được không cần người ngồi cạnh, qua `npm run pipeline`
(`scripts/pipeline.ts`, dùng `@anthropic-ai/claude-agent-sdk`). Ba quyết định
đáng ghi lại, vì lần sau đều dễ bị "sửa cho gọn".

**Không viết lại hệ agent bằng TypeScript.** Agent SDK chính là Claude Code
đóng gói thành thư viện, nên nó nạp thẳng `.claude/agents/` và `.claude/skills/`.
Viết một bản triển khai thứ hai cho máy chủ là tạo ra hai bản sẽ trôi khỏi nhau,
và lần lệch đầu tiên phát hiện được sẽ là qua một bài sai đã lên production.

**Chạy trên GitHub Actions, không phải Vercel.** Hai lý do độc lập, mỗi lý do
đủ để một mình quyết định: hàm Vercel cắt ở 60 giây trong khi một bài mất hàng
chục phút; và `CLAUDE_CODE_OAUTH_TOKEN` (gói đăng ký, không cần API key) chỉ
được Claude Code / Agent SDK đọc — `@anthropic-ai/sdk` không đọc nó, nên đường
cũ qua `src/lib/rewrite.ts` vẫn cần API key riêng.

**Gate nằm trong đường ghi, không nằm trong prompt.** Dặn agent "nhớ kiểm tra
trước khi publish" là lời khuyên; nó hỏng đúng vào ngày không ai ngồi xem. Thay
vào đó:

| Lớp | Ở đâu | Chặn được gì |
|---|---|---|
| Khoá | `scripts/publish.ts` | Không qua `check-publish` thì không đổi state, kể cả người gọi là con người |
| Hàng rào | hook `PreToolUse` trong `pipeline.ts` | Lệnh đổi lược đồ, ghi CSDL bằng lệnh một dòng, `git push` |
| Hạ tầng | không đặt `DIRECT_URL` trong CI | `prisma migrate` không chạy được dù hai lớp trên thủng |

Hàng rào **không kín** — agent viết được một file rồi chạy file đó. Nó tồn tại
để chặn lối đi thẳng và nâng chi phí đường vòng; thứ thật sự giữ là lớp khoá.

### Mọi đường vào PUBLISHED đều qua cổng — P0-1 (đảo quyết định 2026-09-25)

Lịch sử: chốt 2026-09-25 từng giữ form `/admin` là đường xuất bản tay không
qua khoá, sau khi phát hiện 25 bài tạo qua form lên trang với `factCheck =
PENDING`, không người duyệt, 17 bài 0 nguồn và 0 link. Kiểm toán kiến trúc
2026-12-14 (P0-1) chỉ ra hệ quả: hai làn publish, hai lớp chất lượng trong
cùng kho PUBLISHED — và `feed-sync`/`vaca-sync` cũng tạo thẳng PUBLISHED với
1 nguồn, không entity/reviewer. Chủ sản phẩm chốt đóng đường bypass
2026-12-14:

- **Form quản trị** nay có đủ trường entity, người duyệt, fact-check và
  nguồn tham khảo. Mọi lượt *chuyển* sang PUBLISHED (tạo mới thẳng
  PUBLISHED, sửa từ DRAFT/REVIEW/ARCHIVED lên, nút bật nhanh) phải qua
  `src/lib/publish-gate.ts` — cùng luật CHẶN với `scripts/check-publish.ts`
  (factCheck PASSED, reviewer, ≥3 nguồn bậc 1–2 không bị rút, entity, ≥3
  link nội bộ resolve, ≥1 link vào, ảnh bìa, không dấu trích dẫn AI, không
  ghi công/danh sách nguồn chép tay). Lưu DRAFT/REVIEW không bị chặn.
- **Ngoại lệ duy nhất:** sửa một bài *đã* PUBLISHED và giữ nguyên PUBLISHED
  thì không gate lại — bài đã ở trên trang (trước P0-1 hoặc đã qua cổng lúc
  chuyển trạng thái), và gate lại sẽ bắt gỡ bài đang sống xuống mới sửa
  được lỗi chính tả. Bài cũ chưa đạt chuẩn vẫn hiện CHẶN trong
  `npm run publish:check`; đó là trạng thái thật, đừng nới gate cho xanh —
  form nay đủ trường để đưa chúng về chuẩn dần.
- **Thân bài đổi thì form tự gỡ dấu duyệt** (chủ sản phẩm chốt 2026-12-30): đổi `content` hoặc `contentEn`
  là `reviewedById`/`reviewedAt` về trống và PASSED về PENDING — `src/lib/review-stamp.ts`, cưỡng chế ở
  `updateArticle` nên API cũng theo. Lý do: bài Sarcopenia bị lưu nhầm bản mất cảnh báo cho người bệnh
  thận mà vẫn mang byline gần ba tháng. Bài PUBLISHED **vẫn ở trên trang** (ngoại lệ trên còn nguyên),
  chỉ mất byline và rời `/api/feed/verified`. Kể cả sửa một dấu phẩy cũng phải ký lại: máy không phân biệt
  được sửa chính tả với đổi con số, đừng nới bằng ngưỡng "sửa ít". Ký lại cùng người thì cần một lượt
  lưu riêng, vì form luôn gửi lại người duyệt cũ. Script đính chính không đi qua đây — dùng `clearReview`.
- **Nhập tự động** (`feed-sync`, `vaca-sync`, route cron `sync-sources` —
  hiện không còn lịch trong `vercel.json`) chỉ tạo **DRAFT** chờ thẩm định,
  Claude viết được hay không. Xuất bản bài nhập về đi qua form + cổng như
  mọi bài khác.

### Nhịp chạy: liên tục tới khi hết hạn mức

Sửa 2026-09-05, đảo quyết định của chính ngày hôm đó.

Bản đầu đặt `--count 1` và trần chi phí $5, cố ý chừa hạn mức cho phiên làm
việc tương tác của người. Thực tế chạy cho thấy trần chi phí không canh gác mà
**tạo hình** công việc: agent đọc được ngân sách còn lại rồi tự cắt việc khi
thấy gần cạn — ba lượt liên tiếp đều dừng ngay dưới trần, một lượt nói thẳng
"ngân sách phiên gần cạn nên dừng ở đây". Nâng trần chỉ dời chỗ nó dừng.

Nên bỏ hẳn trần. Hạn mức tài khoản là giới hạn thật và duy nhất; hàng rào chống
vòng lặp chuyển sang `timeout-minutes` của workflow, thứ đo thời gian thật thay
vì đoán qua tiền. Đánh đổi đi kèm, đã chấp nhận: lượt chạy tự động không nhường
quota nữa và sẽ giành hạn mức với phiên tương tác của người.

Kéo theo hai thứ bắt buộc phải có, nếu không thì cách chạy này tự phá:

**Nhặt lại việc dở.** Chạy tới khi hết hạn mức nghĩa là *chắc chắn* sẽ bị cắt
giữa chừng. Lượt bị cắt để lại một bài DRAFT, mà hàng đợi thì bỏ qua dòng nào
đã có bài — nên bản nháp đó sẽ không lượt nào nhặt lại và thành bài mồ côi vĩnh
viễn. Đã xảy ra thật với `ba-dinh-luat-newton`. Vì vậy prompt có bước 0: chạy
`publish:check --draft` và làm nốt bài DRAFT trước khi lấy chủ đề mới. Trạng
thái nằm trong CSDL chứ không trong tiến trình, nên nó sống sót qua mọi lần
runner chết.

**Hết hạn mức không phải lỗi.** `pipeline.ts` thoát mã 75 (`EX_TEMPFAIL`) cho
trường hợp này, tách khỏi mã 1; workflow đọc 75 thành `::notice::` và báo xanh.
Gộp hai thứ làm một thì mỗi lần hết quota đều đỏ như một sự cố, và báo đỏ
thường xuyên thì đúng lúc hỏng thật sẽ không ai nhận ra.

Cron mỗi 2 giờ không nhằm chạy 12 lượt một ngày, mà để bắt được lúc hạn mức vừa
hồi. Lượt gặp quota còn cạn chết trong vài giây; repo public nên phút Actions
không tính tiền.

`scripts/check-publish.ts` là chỗ duy nhất định nghĩa điều kiện xuất bản, và nó
**chỉ đọc** — một cái gate tự sửa dữ liệu để làm chính mình xanh là gate vô
dụng. Hai mức CHẶN / CẢNH tách nhau vì gộp lại thì hoặc quá chặt (chặn bài hợp
lệ, rồi người ta học cách bỏ qua nó) hoặc quá lỏng.

**`settingSources: ["project"]`, cố ý bỏ "local" và "user".**
`.claude/settings.local.json` nằm trong `.gitignore` nên **không có trong
checkout của CI** — mọi lệnh cấm phải khai lại trong hook, không được trông vào
file đó. Cấu hình chạy được trên máy dev mà biến mất trên máy chủ là dạng cấu
hình tệ nhất.

**Người viết và người duyệt khác model.** `pipeline.ts` ghi đè
`science-editor` sang Opus. Cùng một model chấm bài của chính nó thì cái nó bỏ
sót lúc viết nó cũng bỏ sót lúc chấm — sai sót tương quan, và "đã duyệt" thành
một con dấu rỗng. Đây là gate yếu hơn người duyệt thật; đừng đọc nó như tương
đương.

### Agent được commit, không được push

Chốt 2026-09-05, sau khi lượt chạy pipeline đầu tiên tự commit bài vừa publish.

Ranh giới đúng nằm ở `push`, không ở `commit`. Commit là cục bộ và lùi được
bằng `git reset`; push là hành động hướng ra ngoài. Trong quy trình của dự án
này người đẩy code bằng GitHub Desktop, nên **bước push chính là bước người xem
lại** — nó đã là một cái gate sẵn có, không cần dựng thêm cái thứ hai.

Cấm commit không thêm an toàn nào: agent vẫn sửa được file, chỉ là để lại thay
đổi lơ lửng trong working tree, khó đọc hơn một commit có lời giải thích.

### Vì sao `entityId` là điều kiện CHẶN khi xuất bản

Chốt 2026-09-05, sau khi cân nhắc hạ xuống mức cảnh báo.

Trạng thái thật của knowledge graph, nói cho đúng:

| Thứ phụ thuộc entity | Tình trạng |
|---|---|
| JSON-LD `about` + `sameAs` → Wikidata | Đang chạy. Không entity thì mất hẳn |
| "Bài liên quan" | Đang chạy, **có fallback** về tag/category — kém hơn, không mất |
| `getPrerequisites` | Hàm đã viết, **không component nào gọi** |
| Learning path | **Chưa có route nào** |

Một nửa giá trị vẫn là tiềm năng, nên chặn cả kho vì nó là nặng tay. Vẫn chặn,
vì lý do nằm ở chiều thời gian chứ không ở giá trị hiện tại: hạ xuống cảnh báo
thì bài mới publish mà không vào graph, và gắn entity **sau** đắt hơn hẳn gắn
lúc viết — lúc đó phải đọc lại bài để biết nó trình bày khái niệm nào, trong
khi lúc viết thì người viết đã biết.

Đây là ranh giới giữa "nợ đo được" và "nợ phải đào lại". 41 bài cũ đã ở phía
sau ranh giới đó rồi; việc cần làm là đừng đẩy thêm bài nào sang.

---

## Tác động cột sống — chỉ mục đốt sống ↔ bài sinh lúc build, không ở CSDL

**Đã gỡ 2026-10-28:** toàn bộ mảng Tác động cột sống đã bị xóa (bài + danh mục khỏi
CSDL; pipeline `src/lib/spine/`, `scripts/spine-*`, `content/tac-dong-cot-song/` và
tích hợp chỉ mục này trong trang Human Atlas khỏi repo) theo quyết định của chủ sản
phẩm. Mục này giữ lại như hồ sơ thiết kế của một tính năng đã thôi tồn tại.

Chốt 2026-10-05. Bài "Tác động cột sống" nằm trong bảng `Article` như mọi bài; quan hệ
đốt sống ↔ bài thì KHÔNG. Nó là `src/lib/spine/index.generated.json` (mã FMA → slug + vai),
do `npm run spine:build` sinh từ `sciencepedia/content/tac-dong-cot-song/topics/*.json`.

**Vì sao không thêm bảng.** Mỗi mapping phải truy được về một dòng của bản chép trang và
một quyết định D-n của người (`source/decisions.json`). Một bảng sửa được từ form quản trị
là chỗ mapping lặng lẽ trôi khỏi tài liệu gốc. Chỉ mục chỉ đổi khi topic đổi, và topic chỉ
đổi qua build — build từ chối đoạn trích lệch nguyên văn, mã chưa chắc khi đã "passed", thể
có mapping mà biên tập bỏ quên. Khi cần form quản trị cho liên kết giải phẫu thì đó là một
quyết định mới, kèm migration.

**Vì sao khoá là mã FMA, không phải "L5".** `/human-atlas` đã gắn bài theo FMA
(`structure-links.ts`); dùng chung khoá thì trang gộp hai nguồn mà không biết gì về đốt
sống, và S1–S5 tự gộp về một khái niệm xương cùng (mô hình không tách năm đốt cùng).

**Tiêu đề và trạng thái vẫn đọc từ CSDL lúc render**, qua cùng bộ lọc PUBLISHED: bài nháp có
trong chỉ mục không bao giờ hiện, không bao giờ dẫn vào 404. Vì thế `revalidateArticles()`
giờ làm mới cả `/[locale]/human-atlas` — trang ISR 3600 s, không làm mới thì bài vừa xuất
bản chờ tới một giờ mới hiện trong bảng chi tiết.

**Trang bài không thêm component, không thêm JS.** Mã đốt sống trong thân bài là link
Markdown `/human-atlas?structure=…` do build sinh sẵn; `localizeHref` thêm tiền tố ngôn ngữ.
Atlas KHÔNG tải sẵn trong bài: nó là ~3.500 dòng client và ~10 MB hình học. Nút
"Xem trên Bản đồ" (link `#atlas-embed`) bấm mới mở khung, là một iframe tới chính trang
`/human-atlas?embed=1&structure=…` (sửa 2026-10-05 theo yêu cầu chủ sản phẩm "hiển thị
mô hình ngay trong bài"). Iframe chứ không dựng component thẳng vào bài: bố cục atlas
đáp ứng theo media query của VIEWPORT, nên trong khung 640 px trên màn rộng nó bày đủ
giao diện desktop và che mô hình — đã thử. Iframe cho atlas viewport riêng bằng cỡ khung,
và `?structure=` đổi trong iframe không chạm URL bài. Chế độ embed ẩn khung site bằng
class do script gắn (trang vẫn ISR, không đọc `searchParams`), chỉ khi thật sự nằm
trong iframe. Mỗi lúc một khung: mỗi khung là một WebGL context.

## Nhóm con của Sức khoẻ — thẻ trên trang lĩnh vực, không phải mục menu

Chốt 2026-10-05 (chủ sản phẩm). Tác động cột sống, Bấm huyệt, Y học cổ truyền (cùng Cơ thể
người) là danh mục CON của `suc-khoe` trong bảng `Category` — `npm run taxonomy:health`.

**Đã thay thế 2026-10-28:** cả ba nhóm truyền thống bị xóa khỏi production theo quyết
định của chủ sản phẩm — danh mục lẫn 14 bài Tác động cột sống, bằng
`scripts/remove-traditional-categories.ts` (có sao lưu, sửa link chết ở bài còn lại,
xóa trong một transaction). Ánh xạ khung `traditional` trong `category-notices.ts` đã
gỡ (loại khung vẫn giữ cho quyết định biên tập tương lai); `seed-health-groups.ts` chỉ
còn sở hữu Cơ thể người. Mục dưới đây ghi lại quyết định 2026-10-05 khi các nhóm còn
tồn tại.

**Vì sao không lên menu.** Menu Khám phá đọc `getNavigationCategories` (chỉ `parentId: null`).
Lên gốc là menu dài thêm và đặt phương pháp truyền thống ngang hàng Vật lý, Hoá học — ngầm
nói chúng là một ngành khoa học. Submenu bay sang phải bị loại vì làm menu phức tạp. Đường vào
nhóm con là trang `/categories/[slug]` của lĩnh vực cha: danh mục con hiện thành thẻ
(`CategoryCard`) thay cho hàng chip cũ — áp dụng cho MỌI lĩnh vực có con, vì thẻ đọc thẳng
`category.children`. Thêm "Sơ cứu", "Bệnh học" là thêm một hàng; không sửa menu, không sửa trang.

**Vì sao lời lưu ý nằm trong code, không trong CSDL.** `src/lib/category-notices.ts` gắn loại
lưu ý (`health` | `traditional`) theo slug; câu chữ ở `messages/*.json` (`category.notice`). Mỗi
câu là phán quyết biên tập có bản vi/en — một ô sửa được trong form quản trị là chỗ câu chữ trôi
khỏi lần duyệt (cùng lý do dấu duyệt mục từ chỉ đến từ `glossary.json`). Danh mục con kế thừa
lưu ý của cha khi không có lưu ý riêng, nên nhóm sức khoẻ mới tự mang khung "không thay thế
tư vấn y tế". Nhóm truyền thống mang khung riêng: công dụng được MÔ TẢ theo trường phái, không
phải hiệu quả đã chứng minh; không hướng dẫn tự làm.

**Khung chỉ ở trang danh mục, không chèn vào trang bài.** Bài Tác động cột sống đã có nhãn
"Tư liệu lưu trữ" và khung cảnh báo riêng từng bệnh (docs/content-rules.md); chủ sản phẩm đã
nhiều lần gỡ nhãn thừa khỏi các bài ấy. Thêm khung chung trên trang bài là quyết định riêng.

## HTML thô trong bài — cho qua tập con đã lọc, không bật tự do

Chốt 2026-10-09. Trước đó react-markdown chặn hẳn HTML thô (an toàn mặc định), nên khối `<div style="text-align:center">…` biên tập viên dán vào form /admin hiện ra thành chữ có cả thẻ. Chủ sản phẩm muốn nó hiển thị.

Nội dung bài là dữ liệu người nhập qua form, và trang bài được cache ISR cho mọi người đọc — một thẻ `<script>` lọt qua là XSS trên toàn bộ lượt xem. Nên `@/lib/markdown-html` xếp ba lớp: `rehype-raw` dựng cây HTML, `rehype-sanitize` lọc theo danh sách trắng của GitHub (không script, iframe, form, thuộc tính `on*`; href chỉ http(s)/mailto/tương đối), rồi lọc `style` chỉ giữ thuộc tính trình bày (căn lề, cỡ chữ, màu, khoảng cách).

**Đừng "sửa cho gọn" bằng cách cho `style` tự do.** `position:fixed; inset:0` phủ kín trang bằng một giao diện giả (đăng nhập, thông báo) mà không cần script; `url(...)` tải tài nguyên ngoài. Cần thêm thuộc tính CSS thì thêm vào `STYLE_ALLOW` kèm lý do.

Thẻ tự đặt `glossary-term` (do `remarkGlossary` sinh) phải có trong danh sách trắng — sanitize gỡ thẻ lạ, và lúc đó tooltip thuật ngữ biến mất mà không báo lỗi. Test `src/lib/markdown-html.test.ts` khoá cả hai chiều: HTML trình bày hiển thị, HTML nguy hiểm bị gỡ, `[[thuật ngữ]]` còn sống.

Về biên tập: sơ đồ mũi tên dựng bằng `<div>` vẫn là sơ đồ — skill `tham-dinh-bai-da-dang` xem sơ đồ nhân quả không nguồn là lỗi nội dung, dù nó hiển thị đẹp.

## Feed cho kênh mạng xã hội — chỉ bài đã có người ký (2026-10-15)

`GET /api/feed/verified` liệt kê bài PUBLISHED **và** factCheck PASSED **và** có `reviewedById`, sắp theo `reviewedAt`. Repo riêng `thuylinh25/sciencepedia-social` đọc feed này để tự tạo bài trên fanpage.

**Vì sao không dùng `/api/articles`:** bài đăng thẳng qua form /admin là PUBLISHED nhưng chưa qua gate accuracy; nhân bản nó ra kênh ngoài là đẩy khẳng định chưa duyệt đi xa hơn, và đính chính trên web không kéo theo bài trên Facebook. **Vì sao sắp theo `reviewedAt`:** bài thường được ký *sau* khi đã lên trang (đính chính giữ PUBLISHED), nên lúc ký mới là lúc "có bài mới để đăng".

Feed trả `notice` (từ `categoryNotice`) để caption mang đúng khung lưu ý sức khoẻ / phương pháp truyền thống như trang web — đừng để kênh ngoài tự suy từ tên danh mục. Không trả danh tính người duyệt. Repo social không đọc CSDL: không có lý do để chuỗi kết nối production nằm ở một repo khác.

## Khám phá Trái Đất 3D (`/earth-explorer`, 2026-12-25)

**Nhãn trên quả cầu phải có lớp riêng (`will-change: transform`).** Không có nó, trình duyệt vẽ lại chữ theo điểm ảnh nguyên ở mỗi khung: đo được chữ lệch tới 0,66 px ngang (có lúc giật lùi) và 0,5 px dọc khi quả cầu quay chậm, tức là rung. Đang quay thì dùng toạ độ lẻ, dừng 180 ms thì khớp điểm ảnh cho nét.

**`/earth-climate` ẩn khỏi hiển thị từ 2026-12-28 (chủ sản phẩm yêu cầu).** Như Earth Intelligence: gỡ khỏi `SITE_TOOLS`, thẻ trang chủ, liên kết cuối bài và liên kết chéo; route và dữ liệu vẫn giữ để đường dẫn cũ không chết. Đừng thêm liên kết lại khi chưa có quyết định mới.

**Quả cầu `/earth-climate` nhuộm bằng cách đổi sắc trong shader, không phủ vỏ cầu mờ.** Vỏ mờ nâng biển thẫm thành xám, quả cầu nhợt. **`/earth-live`** xin danh sách EPIC bằng `preload` ngay trong HTML và lót ảnh `thumbs`: máy chủ NASA chậm, đó là phần ta rút được.

**Ảnh `/earth-live` phát từ R2, NASA chỉ là dự phòng.** Workflow `mirror-epic.yml` chép ảnh ngày mới nhất hai lần mỗi ngày: máy chủ NASA mất 1–5 s cho danh sách và 2–8 s mỗi ảnh, thất thường theo giờ. Trang đọc bản kê `earth-live/latest.json`; bản kê vắng hoặc quá 48 giờ (tác vụ hỏng) thì trình duyệt hỏi thẳng NASA như trước. Bản kê ghi SAU CÙNG nên không bao giờ trỏ vào ảnh chưa lên; khoá ảnh mang số bản xử lý của NASA vì đệm một năm.

Quả địa cầu CesiumJS, bổ sung chứ không thay `/earth-climate` (chuỗi 1880–2100 và kịch bản IPCC) và `/earth-live` (ảnh EPIC). Những quyết định dễ bị "sửa lại cho gọn":

- **Cesium là thẻ `<script>`, không phải import.** Bundle server của Cloudflare Worker có trần dung lượng; `import("cesium")` vẫn sinh chunk phía server. Đánh đổi: phải chép runtime sang `public/` lúc cài đặt.
- **Không Cesium ion, không Google 3D Tiles.** Cả hai có hạn mức và khoá. Ảnh lấy thẳng từ NASA GIBS, địa hình từ AWS Terrain Tiles (terrarium), trình duyệt tự tải — **không proxy ô ảnh qua Worker**, vì mỗi lượt xem là hàng trăm ô.
- **EPSG:4326 chứ không phải 3857.** Mercator cụt ở ±85°, đúng chỗ băng biển Bắc Cực. GIBS dùng ô gốc 288° nên cần tiling scheme riêng (`gibs.ts`).
- **Ảnh gần mặt đất là Landsat 1999–2000 (WELD), 30 m.** Đã xét Sentinel-2 cloudless của EOX: bản mới là CC BY-NC-SA, không hợp với trang mở. Trang nói rõ tuổi của ảnh.
- **Hoàng Sa, Trường Sa dùng ảnh Sentinel-2 tự ghép** (`scripts/earth/build_reefs.py`): Landsat WELD gần như trống ở hai quần đảo nên phóng gần chỉ thấy bóng đáy biển. Chồng nhiều ngày chụp để bỏ mây, chỉ giữ rạn và đảo, biển sâu trong suốt. Tệp tĩnh trong `public/` như dữ liệu khác của trang, chỉ các ô có rạn; bản kê ô nằm trong code nên trình duyệt không hỏi ô trống. Landsat ở Biển Đông mờ dần từ bờ ra khơi theo mặt nạ `sea-mask.webp` (`scripts/earth/build_sea_mask.py`), vì ra khơi nó đứt thành cạnh thẳng viền trắng. Từng khoét bằng khung chữ nhật: chỉ dời đường cắt sang phía Palawan. Không làm toàn cầu vì sẽ mất ảnh rạn xa bờ ở nơi khác (Great Barrier, Bahamas). `--write` dựng lại tất cả; kèm `--region` thì chỉ thay ô của vùng đó.
- **Côn Đảo, Lý Sơn cũng dùng Sentinel-2** (`ISLANDS` trong `build_reefs.py`): Landsat đứt cảnh ngang Côn Đảo và dính mây quanh Lý Sơn, mà cả hai là chặng hành trình nhìn sát. Hai chỗ này bị bỏ khỏi đất liền trong mặt nạ biển để Landsat không hiện lại bên dưới. Nước ven bờ của Landsat chỉ giữ tới 7 km, và phần nước tối trong đó được kéo về màu biển của Blue Marble (`blendCoast`), kẻo thành viền đen dọc bờ. Không khoét trong suốt theo màu: bên dưới là bờ 500 m nhoè, lộ ra còn xấu hơn. Chỉ làm trong khung Biển Đông vì màu nền đo ở thềm lục địa Việt Nam. Chạy trong worker (`coast.worker.ts`): 10–35 ms một ô, để ở luồng chính là giật khi kéo bản đồ.
- **Tìm hành trình bằng ba lối, chưa có bộ lọc chủ đề:** thẻ gọn có ảnh, ô tìm kiếm, và mục "Có trong hành trình" ở khung địa điểm (mở đúng chặng). Bộ lọc chỉ đáng thêm khi có từ khoảng 10 hành trình. Thêm hành trình thì chạy `scripts/earth/shoot-journeys.mjs` để chụp ảnh thẻ; test bắt thiếu ảnh.
- **Ranh giới quốc gia là Natural Earth bản quan điểm Việt Nam** (`ne_10m_admin_0_countries_vnm`), giữ mọi đảo nhỏ của Việt Nam khi rút gọn; có test khoá Hoàng Sa, Trường Sa.
- **Ngày mới nhất của mỗi lớp hỏi GIBS (DescribeDomains), không đoán "hôm qua".** Hỏi không được thì báo và cho thử lại, không điền ngày bừa. Riêng ảnh vệ tinh hằng ngày chỉ hỏi tới 30 giờ trước (`settleHours`): GIBS kê ngày hôm nay ngay khi có dải đầu tiên, và ngày đó gần như đen cho tới khoảng 5 giờ UTC hôm sau.
- **MSAA tắt, dùng FXAA.** MSAA của Cesium để lại hàng chấm đen dọc vành khí quyển. Nền sao JPEG kèm Cesium nhoè nên thay bằng sao thật của Yale Bright Star Catalogue.
- **Thang màu đáy biển kết thúc hơi TRÊN 0 m.** Đặt đúng 0 thì thềm nông dưới ~20 m bị bỏ tô, vịnh Carpentaria hiện như còn nước.
- **Phải tự huỷ `widget.screenSpaceEventHandler` trước `widget.destroy()`.** Cesium 1.148 quên việc này; đo được mỗi lần rời trang rò một widget (~6 MB). Sửa engine thì đo lại bằng cách vào–ra trang nhiều lần rồi đếm `CesiumWidget` còn sống.
- **Trang tĩnh, `revalidate` một ngày, có trong `STATIC_HTML_PATH`.** Mỗi lượt dựng lại trên Worker tốn CPU; trang này không có dữ liệu nào phía server cần mới hơn thế.
- **`getTileDataAvailable` của địa hình phải trả `true`.** Mặc định của Cesium là "không biết", và khi đó một ô chỉ được chia nhỏ sau khi tải xong địa hình của chính nó: mười cấp tải nối đuôi, mỗi cấp 0,3–4 s từ S3 ở Mỹ, ảnh nét chờ cả nửa phút. Địa hình phủ kín toàn cầu nên "có" là câu trả lời đúng. Có test khoá.
- **Cất cánh là tải sẵn ô của nơi đến (`prefetch`), và `preloadAncestors` tắt.** Riêng `getTileDataAvailable` chưa đủ: S3 mất cỡ một giây mỗi ô mà trình duyệt chỉ mở 6 kết nối mỗi tên miền, nên ô địa hình chia ra hai địa chỉ của cùng bucket và không tải các cấp thô chẳng ai thấy. Đo tốc độ phải chạy xen kẽ cũ/mới từ 3 cặp trở lên: một cặp từng cho "40 → 12 giây" chỉ vì mạng.
- **Ô địa hình có bản chép trên R2, S3 là dự phòng.** S3 ở Mỹ mất ~0,8 s mỗi ô, R2 ~0,3 s và nói HTTP/2 nên không vướng giới hạn 6 kết nối. Chỉ chép toàn cầu tới cấp 6 và cấp sâu quanh địa điểm, chặng hành trình (cả bộ là hàng trăm GB). Bản kê `terrain-mirror.generated.json` ghi sau cùng nên trang không đi tìm ô chưa có; R2 từ chối (`r2.dev` có giới hạn tốc độ) thì ô đó lấy từ S3. Thêm địa điểm hay chặng mà quên chạy lại script thì chỉ chậm hơn, không hỏng.
- **Ngày đêm chỉ vẽ từ độ cao 900 km trở lên**, kể cả khi ô "Ngày và đêm lúc này" đang bật. Ở tầm gần ô ấy mờ đi và nói lý do, nhưng giữ lựa chọn của người xem: ra xa là ngày đêm trở lại. Sát đất, ảnh đèn đêm 500 m phóng to thành mảng trắng cháy và địa hình tối đen.
- **"Bay tới" khi đã ở đúng góc thì xoay sang góc khác** (`revisit`): bay lại đúng chỗ đang đứng là nút không phản ứng.
  Nút chỉ có ở quốc gia, động đất, núi lửa; địa điểm thì bấm tên, tìm kiếm hay mở liên kết đều đã tự bay tới nên không có nút.
- **Chặng hành trình ven biển phải tránh mép ảnh ghép Landsat.** Ngoài khơi bản ghép thủng thành mảng xanh và viền trắng (gặp ở Atacama, Namib, đồng bằng sông Cửu Long): đứng xa để về Blue Marble, hoặc dịch khung vào đất liền. Test không bắt được, phải mở từng `?journey=…&step=…` mà nhìn.

## Ảnh nền thẻ Thế giới vi mô là khung hình đầu của lớp 3D

Thẻ hub hiện ảnh tĩnh trước, lớp 3D mờ dần phủ lên sau. Ảnh tĩnh từng là ảnh giới thiệu, chụp ở khung nhìn khác: đo ngày 2026-12-31, 40/45 thẻ lệch cỡ quá 5%, có thẻ to lên 1,7 lần, có thẻ nhỏ còn 0,6 — đọc thành mô hình tự co giãn khi cuộn tới. Chỉnh hệ số camera chỉ dời lỗi sang thẻ khác, nên ảnh nền giờ chụp từ chính lớp 3D (`scripts/bake-micro-cards.mjs`, `--measure` để đo). Đổi mô hình, `cardAngle`, đèn hay cách khớp khung thì chụp lại và tăng số thư mục ở `MICRO_CARD_POSTERS`.

## Video trên trang chủ đọc danh sách `UULF…`

Feed theo kênh của YouTube trộn Shorts với video dài mà không ghi loại. Mỗi kênh có sẵn danh sách phát chỉ gồm video dài, mã là mã kênh đổi `UC` thành `UULF`. Feed này hay trả 503 từng đợt nên có danh sách dự phòng trong code.
