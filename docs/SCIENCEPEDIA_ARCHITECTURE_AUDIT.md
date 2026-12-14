# Kiểm toán kiến trúc toàn diện Sciencepedia

> **Ngày kiểm toán:** 2026-12-14 · **Mốc mã:** `origin/main 0dcf0d6` (PR #399) — ba PR cùng ngày sau mốc này (#402 zoom tràn viền, #403 Ngân Hà/Vũ Trụ tràn viền, #404 ảnh thẻ) được ghi chú tại chỗ khi liên quan.
> **Phạm vi:** toàn bộ repo (app ở `sciencepedia/`, tài liệu ở `docs/`). Chỉ đọc — không sửa mã, không đọc `.env`, không truy vấn DB production.
> **Phương pháp:** bốn lượt kiểm kê độc lập (kiểm kê hệ thống; nội dung + học tập; công cụ + 3D; kỹ thuật + DB + SEO), mọi số đếm đo bằng grep/find/wc/script trên cây mã, sau đó đối chiếu chéo và giải quyết mâu thuẫn bằng cách kiểm lại mã. Fanpage/mạng xã hội là repo riêng (`sciencepedia-social`), ngoài phạm vi — chỉ nhắc như ranh giới hệ thống.
> **Quy ước:** *Sự thật* = đo được trong repo, kèm đường dẫn. *Đánh giá/khuyến nghị* tách riêng. Số lượng nội dung thật trong DB không suy ra được từ repo; các mốc lịch sử ghi rõ ngày.

---

## 1. Đánh giá điều hành

**Kết luận tổng thể: Sciencepedia là một hệ thống được kiến trúc tốt bất thường so với quy mô đội ngũ, với ba xương sống thật — registry công cụ, knowledge graph có kiểu, và cổng thẩm định nội dung bằng máy — nhưng đang tích lũy nợ ở các đường vòng quanh ba xương sống đó.** Vấn đề của hệ thống không phải thiếu kiến trúc; vấn đề là một số đường vào chính không đi qua kiến trúc đã dựng (form admin không có trường entity/nguồn, làn feed-sync publish không qua gate, sitemap chép tay lệch registry), và tầng sân khấu công cụ chưa được thống nhất bằng tầng dữ liệu.

### Quy mô đo được

| Chỉ số | Giá trị | Nguồn đo |
|---|---|---|
| Mã nguồn `src/` | 542 file, 116.011 LOC | wc |
| Trang | 47 `page.tsx` (×2 locale vi/en), 3 layout | find |
| Công cụ tương tác | 13, 4 lĩnh vực | `src/lib/site-tools.ts` |
| Mô hình vi mô | 32 live, 6 nhóm | `src/lib/micro-world.ts` |
| Component công cụ | 43.626 LOC | wc theo thư mục |
| API route | 25 (24 `route.ts` + `api/og`) | find |
| Model Prisma | 25 model, 7 enum, 36 index | `prisma/schema.prisma` |
| Test | 76 file, ~580 test (Node test qua tsx) | grep |
| Script vận hành | 197 file trong `scripts/` | find |
| Bài viết | DB-only; mốc cuối trong repo 119–121 PUBLISHED @2026-10-09 | `docs/content/checks/` |
| Thuật ngữ | 75 mục seed, đủ VI/EN | `prisma/seed-data/glossary.json` |
| Knowledge graph | 67 entity / 127 cạnh / 48/57 bài có entity @2026-09-13 | `docs/process/next-steps.md` |
| Chuỗi giao diện | 1.793 key × 2 ngôn ngữ, khớp tuyệt đối | script đếm `messages/` |

### Năm điểm mạnh cấu trúc

1. **Registry công cụ là nguồn sự thật duy nhất** (`src/lib/site-tools.ts`, 109 LOC): menu, drawer, footer, tab bar, `/tools`, trang chủ, search, sitemap, related-tools đều đọc từ một mảng 13 mục, khóa bằng test bất biến. Thêm công cụ = một dòng registry + một thẻ. Đây là mẫu kiến trúc tốt nhất của site và nên là khuôn cho mọi danh mục khác.
2. **Knowledge graph đã tồn tại và chạy thật** — `Entity` (14 loại) + `Relationship` (9 loại cạnh có hướng, cấm cạnh "related" chung chung), nuôi khối "Nên đọc trước", bài liên quan và JSON-LD. Câu hỏi đúng không phải "có nên dựng graph" mà "hoàn thiện độ phủ".
3. **Thẩm định khoa học bằng máy**: `scripts/check-publish.ts` biến quy ước biên tập thành mức CHẶN/CẢNH (factCheck, reviewer, ≥3 nguồn bậc 1–2, link nội bộ hai chiều, entityId, ảnh bìa); nguồn có tier/DOI/`retractedAt`; kênh phân phối ngoài chỉ lấy bài đã ký (`/api/feed/verified`).
4. **Trung thực khoa học ở tầng dữ liệu công cụ**: 31 mô hình vi mô đủ credit/giấy phép/PDB entry, catalog phản ứng đóng 9 phản ứng có cờ `simplified`, disclaimer mô hình minh hoạ ở hầu hết công cụ, ghi công CC BY không bị ẩn khi ẩn giao diện.
5. **SEO và sàn chất lượng bằng test**: `buildMetadata()` tập trung (canonical/hreflang/x-default, bài chưa dịch EN canonical về `/vi`), JSON-LD ~20 trang, IndexNow, và ba sàn typography/contrast/touch giữ bằng test quét mã — hiếm và hiệu quả.

### Năm rủi ro cấu trúc lớn nhất

1. **Hai làn publish, hai lớp chất lượng** (P0): pipeline 11 bước qua gate, nhưng form admin không có trường entity/source/reviewer và làn `feed-sync` (12 feed RSS) tạo thẳng PUBLISHED không qua gate. Cron của làn này đã gỡ khỏi `vercel.json` nhưng code publish vẫn còn — đây là nguồn gốc lịch sử của độ lệch 76% bài thiên văn.
2. **Không có CI cho mã** (P0): ba workflow GitHub chỉ chạy pipeline nội dung/rà link/visual-check tay; 76 file test + typecheck không được cổng tự động nào chạy trên PR. Chất lượng hiện dựa vào kỷ luật thủ công của từng đợt.
3. **Asset 3D không tái lập được từ repo** (P1): pipeline GLB micro-world nằm ngoài repo (`upload-assets.ts` chỉ đẩy ảnh, thư mục dàn `assets/` vắng mặt), không ngân sách dung lượng; R2 mặc định `r2.dev` bị giới hạn tốc độ theo chính comment trong `src/lib/asset.ts`.
4. **Danh mục chép tay lệch lặng lẽ** (P1): sitemap thiếu 5/32 mô hình vi mô + thiếu `/tools`; hai trang mục lục `/tools` vs `/models` hai nguồn dữ liệu; ba hệ phân loại song song (4 lĩnh vực công cụ / 3 thế giới trang chủ / 7 lĩnh vực bài) không ánh xạ.
5. **Tầng sân khấu công cụ phân mảnh** (P1): ~6 họ render, ≥8 khuôn panel, ≥5 cơ chế chọn đối tượng, fullscreen 5 bản tự chế, **0/10 Canvas R3F có error boundary**. Phần dùng chung (immersive-chrome 5/13, InfoSheet 3/13, model-viewer-shell cho 32 trang) đang thắng dần nhưng chưa phủ hết.

**Khuyến nghị chiến lược một câu:** không cần tái kiến trúc; cần *đóng các đường vòng* (gate cho mọi đường publish, registry cho mọi danh mục, CI cho mọi PR) và *hoàn thiện ba xương sống sẵn có* (độ phủ graph, nối glossary↔entity, thống nhất sân khấu) trước khi mở rộng bề mặt tính năng.

---

## 2. Sơ đồ trang hiện tại (sitemap)

Toàn bộ trang dưới `src/app/[locale]/` (next-intl, `locales=[vi,en]`, prefix luôn có, không detect ngôn ngữ — `src/i18n/routing.ts`). Cây route sau `[locale]`, nhân đôi hai ngôn ngữ:

```
/                                    Trang chủ (ISR 1h)
├─ articles/                         Danh sách bài (sort mới/đọc nhiều, phân trang)
│  └─ articles/[slug]/               Chi tiết bài (743 LOC, generateStaticParams)
├─ categories/ + categories/[slug]/   Cây danh mục DB (7 gốc × 2 tầng)
├─ tags/ + tags/[slug]/              Thẻ ngang
├─ glossary/ + glossary/[slug]/      Từ điển thuật ngữ (75 mục seed)
├─ search/                           Tìm kiếm (noindex)
├─ random                            307 → bài ngẫu nhiên
├─ CÔNG CỤ (13, registry)
│  ├─ solar-system · milky-way · universe · space-map · night-sky · zoom   (Vũ trụ & thiên văn)
│  ├─ earth-live · earth-climate                                            (Trái Đất)
│  ├─ human-atlas · micro-world                                             (Cơ thể & sự sống)
│  ├─ periodic-table · reaction-lab · electron-configuration               (Hoá học)
│  ├─ micro-world/[type]/            31 mô hình (generateStaticParams từ registry)
│  ├─ micro-world/chromosome/        Route tĩnh riêng, NGOÀI registry mô hình
│  └─ animal-cell/                   Mô hình vi mô nhưng route cấp cao nhất, lệch họ
├─ tools/  ·  models/                HAI trang mục lục công cụ trùng chức năng
├─ login · register · forgot-password · reset-password
├─ profile/ · bookmarks/             Cần đăng nhập
├─ contact · privacy · terms         Trang tĩnh viết tay
└─ admin/ (9 trang)                  Bài/danh mục/thẻ/thuật ngữ/người dùng
```

API: 25 route dưới `src/app/api/` (auth, articles, bookmarks, search, glossary explain, night-sky favorites/reminders, cron sky-reminders + sync-sources, admin classify/cover-alt/reindex/stats, upload, feed/verified, health, revalidate, activity, đếm view bài/công cụ, og). Cộng `sitemap.ts`, `robots.ts`, `manifest.ts`.

**Điều hướng:** header (dropdown Khám phá = category DB + Bài viết; dropdown Công cụ = 13 công cụ nhóm 4 lĩnh vực + link "Thư viện mô hình" → `/models`; ô tìm kiếm form GET chạy không cần JS), footer 5 khu (6 công cụ tuyển chọn + "Xem tất cả" → `/tools`), bottom tab bar mobile 5 tab (Trang chủ / Hành trình / Công cụ / Bài viết / Tìm kiếm), drawer mobile cùng hai nhóm. Độ sâu: tối đa 2 chạm tới mọi công cụ, 3 chạm tới mô hình vi mô/bài trong danh mục. Breadcrumb hiển thị chỉ ở 3 trang (bài, glossary, glossary chi tiết). Glossary và tags gần như không có cửa vào từ điều hướng chính.

---

## 3. Kiểm kê tính năng và công cụ

### 3.1 Công cụ tương tác (13)

| Công cụ | Route | Render | Component (LOC thư mục) | Dữ liệu | Trạng thái |
|---|---|---|---|---|---|
| Hệ Mặt Trời | `/solar-system` | R3F, 2 Canvas | `components/solar/` 3.920 | NASA Fact Sheet, vị trí JPL Horizons cache 6h, texture Solar System Scope CC BY | Đầy đủ, tràn viền |
| Ngân Hà | `/milky-way` | R3F Points | `components/galaxy/` 1.616 | Mô hình xoắn ốc minh hoạ + số liệu GRAVITY 2019 | Đầy đủ, tràn viền (#403) |
| Vũ trụ | `/universe` | R3F | `components/universe/` 1.723 | Cosmic web gieo ngẫu nhiên, nhãn giả lập | Đầy đủ, tràn viền (#403), du hành 7 chặng |
| Bản đồ bầu trời | `/space-map` | Aladin Lite CDN | `components/sky/` 2.645 | Toạ độ SIMBAD, tile HiPS CDS | Đầy đủ, tràn viền |
| Bầu trời đêm | `/night-sky` | VirtualSky tự host + ảnh ESO CC BY | `components/night-sky/` 8.981 | ~20 module lib + 21 test; học chòm sao 12 bài; favorites/reminders cần login | Đầy đủ, sâu nhất |
| Thu phóng | `/zoom` | R3F tái dùng 4 cảnh + SVG dual | `components/zoom/` 3.405 | Thang log thật, hồ sơ thang đo | Đầy đủ, tràn viền (#402) |
| Trái Đất trực tiếp | `/earth-live` | Ảnh EPIC | 590 | NASA EPIC/DSCOVR fetch client | Đầy đủ, phụ thuộc API ngoài |
| Khí hậu Trái Đất | `/earth-climate` | R3F + SVG chart | `components/climate/` 2.235 | 7 dataset đóng gói (GISTEMP/NOAA/IPCC…), meta đủ licence | Đầy đủ, thẻ bo góc |
| Bản đồ cơ thể | `/human-atlas` | three thuần | `components/human-atlas/` 6.622 | BodyParts3D CC BY, 2.234 mảnh, ~33 MB trên R2, FMA | Đầy đủ, tràn viền |
| Thế giới vi mô | `/micro-world` + 32 trang mô hình | R3F GLB dùng chung | `components/micro-world/` 3.479 + shell 1.000 | Registry 32 mô hình/6 nhóm, credit/PDB từng mô hình | Đầy đủ, tràn viền |
| Bảng tuần hoàn | `/periodic-table` | DOM + R3F atom + SVG | `components/periodic-table/` 2.332 | Bowserinator CC BY-SA 3.0, 118 nguyên tố | Đầy đủ |
| Phòng phản ứng | `/reaction-lab` | R3F | `components/reaction-lab/` 4.787/2 file | Catalog đóng 9 phản ứng, bài học 5 bước | Đầy đủ, thẻ bo góc |
| Cấu hình electron | `/electron-configuration` | SVG thuần | `components/electron-configuration/` 1.291 | Suy từ cùng dataset Bowserinator, 20 ngoại lệ test khóa | Đầy đủ (mới 2026-12-14) |

Không có trang placeholder: grep TODO/coming-soon không ra trang dở. Mọi công cụ có `ToolViewTracker`, metadata/JSON-LD, ảnh thẻ chụp thật.

### 3.2 Tính năng nền

| Tính năng | Trạng thái | Ghi chú cấu trúc |
|---|---|---|
| Bài viết + danh mục + thẻ | Đầy đủ | DB Markdown song ngữ cùng hàng; 1 category chính/bài; URL không lồng category |
| Từ điển thuật ngữ | Đầy đủ, khó tìm thấy | Tooltip `[[...]]` server-render; AI "giải thích đơn giản" có guardrail; không cửa vào từ nav |
| Tìm kiếm | Đầy đủ | Meilisearch index bài + fallback Postgres FTS không dấu; công cụ/thuật ngữ khớp tĩnh; ⌘K đã chết nhưng comment còn khẳng định sống |
| Knowledge graph | Đầy đủ một phần | Chạy thật (tiên quyết/related/JSON-LD) nhưng độ phủ chưa đo lại từ 2026-09 |
| Tài khoản | Đầy đủ, giá trị mỏng | NextAuth v5 beta, Credentials + GitHub/Google/Facebook theo env; login mở bookmark/profile/nhắc trời/admin; tiến độ học ở localStorage không đồng bộ |
| Admin | Đầy đủ | 9 trang; form bài thiếu trường entity/source/reviewer (đường vòng gate) |
| Pipeline nội dung | Đầy đủ, hai làn | 11 bước + gate máy; làn feed-sync bypass (mục 1) |
| SEO | Mạnh | buildMetadata tập trung, JSON-LD, sitemap registry+DB, IndexNow, 301 đổi slug từ DB |
| Self-host | Có thật | Dockerfile standalone non-root + Caddy + compose (Meilisearch nội bộ); DB/storage vẫn Supabase/R2 |

### 3.3 Chết / trùng / mồ côi (bằng chứng grep 0 tham chiếu)

- **6 component chết (649 LOC)**: `theme-toggle.tsx` (hệ quả: người dùng không đổi được theme dù palette light + next-themes đầy đủ), `search-command.tsx` (⌘K), `search-hero-form.tsx`, `solar-preview.tsx`, `ui/scroll-area.tsx`, `motion/parallax.tsx`.
- **Lib mồ côi**: `lib/continue-explore.ts` chỉ còn test dùng — rail trang chủ gỡ 2026-12-09 nhưng điểm ghi tiến độ vẫn chạy (ghi mà không đọc).
- **Schema chết**: `ChatSession/ChatMessage/Comment` 0 tham chiếu trong `src/`; profile vẫn đếm "bình luận của tôi" dù không có tính năng bình luận.
- **Trùng mục lục**: `/tools` (registry, 4 lĩnh vực) vs `/models` (`lib/models.ts` chép tay, thang vũ trụ); header trỏ `/models`, tab/footer trỏ `/tools`, sitemap có `/models` thiếu `/tools`.
- **Sitemap chép tay thiếu** 5/32 mô hình vi mô mới nhất + `/tools`.
- **Route lệch họ**: `/animal-cell` cấp cao nhất, `/micro-world/chromosome` ngoài registry (không đếm trong stats).
- **Dependency ứng viên gỡ**: `cmdk`, `date-fns` không tham chiếu; `@supabase/supabase-js` chỉ 1 script setup.
- **Comment trôi khỏi code**: ⌘K "vẫn còn", cron sync-sources "lịch trong vercel.json" (không có), "lưới 12 công cụ" (nay 13), WebGLGate milky-way/universe lệch grep import.


---

## 4. Kiến trúc sản phẩm hiện tại

**Hai trục tổ chức chạy song song, và đó là quyết định đúng:** trục *lĩnh vực khoa học* cho tra cứu (menu Công cụ 4 lĩnh vực, category bài 7 gốc) và trục *thang kích thước* cho khám phá (ScaleRail 8 trạm nguyên tử→vũ trụ, JourneyCard trạm trước/sau, thu phóng hai chiều). Trang chủ kể hành trình (hero tuyên ngôn → ScaleRail → lưới 13 thẻ theo 3 "thế giới" → bài nổi bật → khám phá hôm nay → lĩnh vực → dải công cụ), `/tools` là mục lục tra cứu. Sự phân vai này đã ghi trong code (`tools-index.ts`) — vấn đề không phải hai trục, mà là các trục phụ không khai báo quan hệ với trục chính.

**Điểm yếu sản phẩm đo được:**

- **Trang chủ không có hành động chính**: hero chỉ chữ, không CTA, không ô tìm kiếm (form hero đã chết); cùng một công cụ xuất hiện tối đa 3 lần (ScaleRail + lưới 13 thẻ + dải 6 thẻ lặp nguyên văn tập con của lưới và footer); bài viết — nội dung SEO chính — bị đẩy sau 13 thẻ công cụ.
- **Ba hệ phân loại không ánh xạ**: 4 lĩnh vực công cụ vs 7 lĩnh vực bài (Vật lý/Sức khoẻ/Công nghệ không có lĩnh vực công cụ) vs 3 thế giới trang chủ, cộng 6 nhãn glossary, 6 nhóm vi mô, 8 trạm thang bậc. Cùng công cụ mang nhãn khác nhau tuỳ cửa vào (Human Atlas: `life` ở /tools, `earth` ở trang chủ; cụm hoá học: `chemistry` vs `micro`; Zoom thuộc astronomy dù xuyên thang).
- **Tài sản bách khoa bị giấu**: glossary (75 mục, tooltip trong bài) và tags không có cửa vào từ header/footer/tab; breadcrumb hiển thị chỉ 3 trang.
- **Tài khoản giá trị mỏng so với bề mặt**: 4 trang auth + 3 OAuth provider đổi lấy bookmark + nhắc sự kiện trời; tiến độ học (11 key localStorage) không gắn tài khoản; profile chủ yếu hiển thị + stats, còn đếm bình luận không tồn tại.
- **Khả năng mở rộng**: registry công cụ mở rộng tuyến tính tốt (hàng trăm công cụ chỉ cần registry + thẻ + test bất biến); kho bài mở rộng bị giới hạn bởi pipeline thẩm định và độ phủ graph, không phải hạ tầng; mô hình vi mô mở rộng bị giới hạn bởi pipeline GLB ngoài repo (mục 8).

**Giữ / tổ chức lại / gộp / tách / gỡ / thêm** (chi tiết + bằng chứng ở mục 13–14): giữ nguyên registry, graph, gate, hai trục; gộp `/models` vào `/tools` (hoặc biến `/models` thành chế độ xem thang bậc của cùng một mục lục, một nguồn dữ liệu); tổ chức lại trang chủ bỏ một lớp giới thiệu công cụ; gỡ code/schema chết sau khi xác nhận không còn đường dùng; thêm ánh xạ lĩnh vực công cụ↔category, cửa vào glossary, khối "bắt đầu từ đây" theo lĩnh vực. Không đề xuất gỡ tính năng người dùng nào — mọi mục gỡ đều là code chết đã chứng minh 0 tham chiếu.

---

## 5. Kiến trúc sản phẩm đề xuất

Giữ nguyên hình dạng tổng thể; thay đổi nằm ở việc *một nguồn sự thật cho mỗi danh mục* và *mọi đường vào đều qua gate*:

1. **Một mục lục công cụ, hai chế độ xem**: `/tools` là trang duy nhất, đọc registry; chế độ "Theo lĩnh vực" (mặc định) và "Theo thang kích thước" (nội dung `/models` hiện tại suy từ registry + scale-chain). `/models` 301 về `/tools?view=scale`. Header/footer/tab/sitemap cùng trỏ một nơi.
2. **Ánh xạ lĩnh vực tường minh**: bảng `TOOL_FIELD_TO_CATEGORIES` đặt cạnh `TOOL_FIELDS` (astronomy→vu-tru, earth→trai-dat-va-khi-hau, life→sinh-hoc+suc-khoe, chemistry→hoa-hoc) để related-tools, trang category và khối công cụ trong bài dùng chung một phán đoán.
3. **Trang chủ hai lớp công cụ thay vì ba**: ScaleRail (hành trình) + lưới 13 thẻ (mục lục); bỏ dải 6 thẻ cuối, thay bằng khối bài theo lĩnh vực hoặc "bắt đầu từ đây". Hero thêm một hành động: ô tìm kiếm hoặc CTA vào ScaleRail.
4. **Glossary thành công dân hạng nhất**: link trong dropdown Khám phá + footer; mục từ nối entity (mục 7) để trang thuật ngữ thành nút của graph.
5. **Mọi danh mục suy từ registry**: sitemap mô hình vi mô suy từ `MICRO_MODELS` (hết chép tay), search destinations gồm 32 mô hình, stats/footer đếm từ cùng nguồn. Quy tắc: danh sách nào có registry thì cấm chép tay, khóa bằng test như đã làm cho công cụ.
6. **Tài khoản giữ mỏng có chủ ý**: không đồng bộ tiến độ, không hồ sơ học tập; chỉ làm rõ giá trị hiện có (bookmark + nhắc trời) và gỡ đếm bình luận ma. Quyết định này nên ghi vào `docs/architecture.md` để không ai "bổ sung cho đủ" sau này.

---

## 6. Sitemap hiện tại vs đề xuất

| Khu vực | Hiện tại | Đề xuất | Lý do |
|---|---|---|---|
| Mục lục công cụ | `/tools` + `/models` hai nguồn | `/tools` một trang hai chế độ xem, `/models` 301 | Xoá danh sách chép tay thứ ba, một mental model |
| Mô hình vi mô | 31 dưới `/micro-world/[type]` + `/animal-cell` + `/micro-world/chromosome` ngoài registry | Giữ URL (SEO) nhưng đưa chromosome + animal-cell vào registry mô hình để sitemap/stats/search suy tự động; cân nhắc 301 `/animal-cell` → `/micro-world/animal-cell` khi có đợt đổi URL | Hết lệch lặng lẽ mà không phá link cũ ngay |
| Glossary | Không cửa vào nav | Dropdown Khám phá + footer | Tài sản bách khoa phải tìm thấy |
| Lĩnh vực bài | Category page = thẻ con + lưới bài | Thêm khối "Bắt đầu từ đây" tuyển chọn tay 3–5 bài/lĩnh vực | Lối vào người mới, không cần model mới |
| Breadcrumb | Hiển thị 3 trang, JSON-LD nhiều hơn | Hiển thị nhất quán ở category/tool/model | Định hướng + khớp dữ liệu có cấu trúc |
| Sitemap.xml | Công cụ từ registry, mô hình chép tay thiếu 5 + thiếu `/tools` | Toàn bộ suy từ registry | Cùng bệnh đã chữa ở nơi khác |
| Còn lại | — | Giữ nguyên | Cấu trúc route phẳng, slug không lồng category là đúng cho SEO + đổi taxonomy không đổi URL |

---

## 7. Kiến trúc nội dung khoa học

### 7.1 Sự thật

- **Bài viết là bản ghi DB** (PostgreSQL/Prisma), thân Markdown trong cột `content/contentEn` cùng một hàng song ngữ; không MDX, `content/` chỉ 1 file cứu hộ. Hệ quả: nội dung không nằm trong git — không review diff bài trong PR, khôi phục phụ thuộc backup DB + bảng `Revision` (chỉ chụp title+content VI; file salvage EN là bằng chứng hệ quả thật).
- **Phân cấp thật khớp mô hình lý thuyết**: Discipline = 7 root category (`vu-tru, suc-khoe, vat-ly, sinh-hoc, trai-dat-va-khi-hau, hoa-hoc, cong-nghe-va-ky-thuat`), Topic = 22 category con (cây dự kiến 29, đúng 2 tầng theo quy ước, ngưỡng chia 8 bài) + tag ngang, Concept = `Entity`, Article = cách trình bày entity. Bài gán đúng 1 category chính; route `/articles/[slug]` không lồng category.
- **Knowledge graph chạy thật**: `Entity` 14 loại, `Relationship` 9 loại cạnh có hướng + weight, cấm "related" chung chung. Render: tiên quyết ngược 1 bậc (tối đa 4 bài, tiền đề chưa có bài bị lọc im lặng), related theo graph → bù tag → category. Gate CHẶN bài thiếu entityId — nhưng form admin không có trường entity nên đường vào chính bypass gate rồi hậu kiểm.
- **Glossary là lớp khái niệm thứ hai nối lỏng**: 75 mục đủ VI/EN, 50/75 có dấu duyệt, tooltip `[[...]]` server-render rất tốt; nhưng seed không ghi `entityId`, nguồn glossary chỉ nằm trong JSON (không bảng DB), bài liên quan của mục từ phải quét `ILIKE` toàn văn. Cùng khái niệm (dna, hemoglobin, kháng thể, tiến hoá…) tồn tại dạng mục từ + bài + blurb mô hình, mỗi nơi một bản copy.
- **Nguồn/trích dẫn**: `Source` có tier 1–4/DOI/`retractedAt`; gate ≥3 nguồn bậc 1–2, nguồn bị rút = CHẶN. Không trích dẫn inline theo claim — danh sách cuối bài.
- **Không có trường độ khó/loại bài** trên `Article`; `readingTime` là tín hiệu duy nhất. Phân tầng độ sâu chỉ có trong Reaction Lab (3 mức) và lộ trình Học chòm sao.
- **Song ngữ**: VI gốc, EN fallback về VI kèm thông báo trên trang bài; sitemap/hreflang loại URL EN chưa dịch; mốc 2026-10-03 còn 38/95 bài thiếu EN; không theo dõi độ tươi bản dịch.
- **Hai làn publish**: pipeline 11 bước + gate máy vs admin/feed-sync hậu kiểm. Kênh ngoài (`/api/feed/verified`) phân biệt bài đã ký; người đọc web thì không.

### 7.2 Đánh giá và taxonomy đề xuất

Graph hiện tại xứng đáng **giữ và hoàn thiện, không dựng lại, không mở rộng thành graph tổng quát**. Giá trị biên cao nhất là `PREREQUISITE_OF` — thứ duy nhất biến kho bài thành lộ trình học được mà không cần gamification. Điểm yếu nằm ở độ phủ và tính nối, không ở mô hình:

1. **Đo lại độ phủ trước mọi quyết định** (một lượt truy vấn read-only): tổng PUBLISHED, % có entity, % PASSED+reviewer, % có contentEn, phân bố 7 gốc, bài 0 link vào. Mọi số trong repo đã cũ ≥2 tháng.
2. **Nối glossary → entity trong seed** (thêm entity slug vào `glossary.json`): xoá lớp khái niệm song song lớn nhất, khối bài liên quan chạy bằng graph thay ILIKE.
3. **Mô hình vi mô thành node nhẹ**: khai `entitySlug` tuỳ chọn trong `micro-world.ts`, articleMatch suy từ graph khi có; 96 cạnh `NEXT_BY_MODEL` chép tay dần thay bằng cạnh có kiểu. Làm dần, không backfill toàn bộ.
4. **Hiện lỗ hổng tiên quyết cho biên tập**: báo cáo entity là tiền đề của ≥2 bài nhưng chưa có bài = hàng đợi viết bài có bằng chứng.
5. **Giữ cây 2 tầng**; dọn 4 tag trùng slug category; khoá whitelist nhãn glossary; thêm trường **loại bài** (khái niệm/hồ sơ/hiện tượng/phương pháp/tin sự kiện) trước độ khó — nó phân biệt bài nền với bài feed tin, đúng vết nứt lịch sử. Độ khó nếu làm thì suy từ độ sâu tiên quyết, không gán tay.
6. Không thêm loại quan hệ mới, không tầng category thứ ba, không tách bài theo locale thành hàng riêng.

---

## 8. Kiến trúc hệ sinh thái tương tác

### 8.1 Sự thật

Tích hợp mạnh ở tầng khám phá/dữ liệu, phân mảnh ở tầng sân khấu:

- **Dùng chung thật**: registry công cụ (13/13 bề mặt khám phá), immersive-chrome glass pill + ẩn giao diện (5/13 công cụ, phủ 32 trang mô hình qua shell), model-viewer-shell (32 trang, mẫu dùng chung thành công nhất), InfoSheet (3/13), shell-kit một phần, `camera-fit.ts` (3 nơi), dữ liệu dùng chung periodic↔electron, cảnh dùng chung zoom↔solar/galaxy/universe, related-tools hai chiều bài↔công cụ (12/13 công cụ khai match, zoom cố ý không), nhúng trong bài (PlanetGlobe, Aladin, Sketchfab — đều dynamic).
- **Tự chế phân mảnh**: ~6 họ render (R3F 10 Canvas, three thuần human-atlas, Aladin CDN, VirtualSky tự host, SVG, ảnh); ≥8 khuôn panel; ≥5 cơ chế chọn đối tượng; ≥4 hệ nhãn trong cảnh; fullscreen 5 bản; loading fallback 11 bản tự chế; **error boundary quanh Canvas R3F: 0/10** (chỉ human-atlas + hub-card có boundary); `smoothDelta` kẹt trong solar; hai họ sân khấu (tràn viền/thẻ bo góc) và trong họ tràn viền hai công thức chiều cao — sau #402/#403, họ tràn viền phủ solar, milky-way, universe, space-map, night-sky, human-atlas, micro-world, zoom; thẻ bo góc còn earth-climate, reaction-lab, periodic-table, electron-configuration, earth-live (đúng tiêu chí panel-là-nội-dung).
- **Công cụ cô lập khỏi kho bài**: cụm hoá học (3), earth-climate, zoom, space-map chiều ra, night-sky về bài; micro-world 14/32 mô hình chưa khai articleMatch; animal-cell 1/10 bào quan có link bài; human-atlas 5 mã FMA → 4 bài. Cô lập một phần là hệ quả kho bài mỏng ở lĩnh vực tương ứng, không chỉ thiếu link.
- **Bốn cơ chế "đi tiếp"** không dùng chung dữ liệu: scale-chain 8 trạm (phủ 7/13 công cụ), 5 micro-journeys, scale-ladder vũ trụ, continue-explore mồ côi.

### 8.2 Đánh giá

Phần cô lập một phần chính đáng (Aladin/VirtualSky/human-atlas có lý do kỹ thuật ghi trong code); phần còn lại là nợ di trú. Cơ hội dùng chung theo đòn bẩy, tránh trừu tượng quá mức:

1. **`StageFrame` mỏng** trích từ mẫu tràn viền đã lặp nguyên văn (chiều cao dvh + safe-area + hide-UI + fullscreen một bản) — không gộp panel/controls vào.
2. **Error boundary + WebGLGate nhất quán** cho 10 Canvas, fallback "tải lại cảnh"; sửa comment lệch milky-way/universe.
3. **`smoothDelta` + preset OrbitControls lên `lib/three/`**; camera-fit đã ở lib, mở rộng nơi dùng khi sửa cảnh.
4. **`SourceNote`/`HonestyNote` một khuôn** (vị trí + không bị hide-UI) cho disclaimer/ghi công; bổ `presentationNote` cho 12 mô hình còn thiếu hoặc ghi rõ vì sao không cần.
5. **Quyết định InfoSheet cho night-sky**: di trú hoặc chính thức giữ sheet riêng và xoá ghi nợ trong code.
6. Không trừu tượng hoá selection/labels xuyên họ render, không "tool framework" cấu hình-hoá toàn bộ — 43,6k LOC chủ yếu là nội dung cảnh, không phải vỏ.

**Chuẩn cho công cụ mới** (đề xuất ghi vào docs): một dòng registry + thẻ explore + articleMatch (hoặc ghi rõ lý do không) + StageFrame/immersive-chrome nếu cảnh là nhân vật chính + SourceNote + error boundary + test bất biến. Công cụ thứ 14 nên rẻ hơn công cụ thứ 13.

---

## 9. Kiểm toán UX/UI cấu trúc

**Hệ thiết kế có nền thật**: Tailwind v4 token trong `globals.css` (1.425 dòng, 163 biến, palette vàng/nasa-navy, type scale riêng, variant chiều cao cửa sổ), 25 component `ui/` kiểu shadcn, ba sàn typography/contrast/touch giữ bằng test quét mã, `docs/design-system.md` ghi lý do token. Đây không phải giao diện chắp vá.

**Vấn đề cấu trúc (không phải thẩm mỹ):**

- **Theme không đổi được**: next-themes + palette light đầy đủ nhưng `ThemeToggle` không mount ở đâu; comment trong code vẫn nói nút có mặt. Hoặc mount nút, hoặc chính thức dark-only và xoá palette/comment — trạng thái nửa vời là tệ nhất.
- **Tìm kiếm mất ⌘K không dấu vết**: hộp lệnh chết, comment/API còn khẳng định sống; hero không ô tìm kiếm. Người dùng quyền lực mất đường tắt, người mới mất cửa vào chính.
- **Trang chủ ba lớp công cụ chồng nhau** (mục 4) và hero không hành động.
- **Hai mục lục, ba hệ phân loại, nhãn nav lẫn** ("Công cụ" dropdown kết bằng "Thư viện mô hình", tab "Công cụ" trỏ nơi khác header).
- **Glossary/tags vô hình trong nav**; breadcrumb hiển thị 3 trang.
- **Accessibility**: sàn máy giữ tốt (typography/contrast), chạm 44px ở khuôn dùng chung nhưng không test toàn cục cho panel tự chế; 8/13 công cụ không xử lý phím riêng; chọn đối tượng trong canvas chủ yếu chuột/chạm, đường thay thế là danh sách DOM (mức tương đương chưa kiểm chứng screen reader); không axe/E2E a11y test.
- **Mobile**: bottom tab bar + drawer + sheet/peek là hệ thống mạch lạc; sân khấu tràn viền trừ tab bar theo công thức solar ở các trang mới, hai trang cũ (night-sky/human-atlas) dùng công thức khác — đáng thống nhất và kiểm trên máy thật.

**Hệ thiết kế thống nhất đề xuất**: không cần design system mới; cần *mở rộng phạm vi máy giữ* — test sàn chạm toàn cục, StageFrame/SourceNote/InfoSheet thành khuôn bắt buộc cho công cụ mới, breadcrumb hiển thị nhất quán, và quyết định dứt khoát theme + ⌘K (khôi phục hoặc gỡ sạch dấu vết).

---

## 10. Kiểm toán kiến trúc kỹ thuật

### 10.1 Sự thật

- **App Router**: không route group; 47 page dưới `[locale]`, 3 layout; **loading/error/not-found mỗi loại đúng 1** ở cấp locale — không boundary riêng cho admin/bài/công cụ nặng. Middleware chỉ i18n, auth chặn ở layout/route/action.
- **Server/client**: 169/542 file `"use client"` (31%); page gần như toàn RSC; Prisma trực tiếp trong RSC + `src/server/queries.ts` (1.217 LOC); 10 page gọi prisma trực tiếp (8 admin + bookmarks + profile); Server Actions 3 file; client fetch 39 lệnh chủ yếu API nội bộ. Không lớp API công khai cho nội dung — API chủ yếu tương tác/ghi, đúng hình dạng.
- **Caching/ISR**: revalidate 300–21.600s theo loại trang, `unstable_cache` + tag, một cơ chế invalidation duy nhất `revalidateArticles()` cho mọi đường ghi (quyết định ghi trong `docs/architecture.md`, gồm cả bẫy tag đường dẫn đã tốn một lượt chẩn đoán). Build tĩnh giới hạn concurrency có chủ ý (cạn pool khi dựng ~268 trang).
- **API**: guard `requireRole` EDITOR/ADMIN kiểm lại ở từng route/action (không chỉ layout), rate limit RAM + Postgres-shared, zod validation, secret cron tự khoá khi thiếu. Điểm lệch: so sánh secret bằng `!==` thường; comment cron sync-sources sai với `vercel.json` (chỉ có sky-reminders).
- **Auth**: NextAuth **v5 beta** ở production, JWT 30 ngày (hạ quyền không hiệu lực ngay), `allowDangerousEmailAccountLinking` cả 3 OAuth (comment tự ghi rủi ro Facebook). Headers cơ bản có, **không CSP**, không CORS (same-origin). `NASA_API_KEY` là `NEXT_PUBLIC_` — khóa lộ theo thiết kế, chấp nhận được với loại khóa này.
- **AI**: Gemini chính + OpenRouter fallback; điểm công khai duy nhất glossary explain với guardrail tốt (chỉ nhận slug, neo định nghĩa thẩm định, không ghi DB, rate limit). Không chatbot người dùng cuối.
- **Dependencies**: 46 + 16 dev; `cmdk`/`date-fns` không tham chiếu; `next lint` deprecated; lockfile npm 12 phải ghim ở CI/Docker.
- **CI: không có cổng mã** — 3 workflow chỉ pipeline nội dung (quyền contents:write, timeout 350 phút), rà link ảnh tuần, visual-check tay. Typecheck/lint/test hoàn toàn thủ công.
- **Code health**: strict TS, `any` 12 lần, `@ts-ignore` 0, TODO 0. File lớn nhất là scene (night-sky 3.998, lab-scene 2.657, anatomy-scene 2.622 LOC) — khó review/test; test phủ lib logic thuần, gần như không phủ component/API/auth. `scripts/` 197 file là "hệ điều hành nội dung" mạnh nhưng không ranh giới sống/chết (~30 script correction một lần + ~80 npm script tích lũy).
- **Deploy**: Vercel build chạy `prisma migrate deploy` trước build (migration tự áp; preview cùng DB thì cũng migrate — không kiểm chứng cấu hình env theo môi trường). Giới hạn deploy Vercel định hình quy trình gom đợt — đã là quy ước vận hành, nên ghi thành chính sách phát hành trong docs.
- **Self-host có thật**: Dockerfile standalone non-root + Caddy HSTS/Let's Encrypt + compose prod; Postgres/storage vẫn Supabase/R2.

### 10.2 Đánh giá

Kiến trúc kỹ thuật **mạch lạc và có chủ ý** — quyết định khó (Prisma thay Supabase client, static/ISR mặc định, client ở lá, một đường invalidation) đều ghi lý do trong `docs/architecture.md`. Nợ tập trung ở *cổng tự động* (CI), *biên lỗi* (loading/error mỏng, Canvas không boundary) và *vệ sinh tích lũy* (script một lần, schema chết, config storage cũ). Không có dấu hiệu cần tái cấu trúc tầng dữ liệu hay đổi framework.

---

## 11. Khuyến nghị kiến trúc cơ sở dữ liệu

**Hiện trạng**: 25 model/7 enum/36 index; nhóm auth, nội dung, knowledge graph, thiên văn, vận hành; `Article.searchVector` tsvector+GIN dự phòng FTS; song ngữ bằng cột `*En` nullable cùng hàng; Supabase là Postgres host (không REST/RLS cho bảng app trong repo — cấu hình thật không kiểm chứng được); storage đã sang R2 nhưng config Supabase Storage còn sót (remotePatterns, `Media.bucket`, compose đòi service key); Meilisearch + fallback FTS; mail Resend với giới hạn `MAIL_FROM` ghi rõ trong code (chưa xác minh domain thì thư chỉ tới chủ tài khoản — quên mật khẩu/nhắc sao trông thành công nhưng không tới người khác).

**Khuyến nghị:**

1. **Quyết định số phận schema chết** `ChatSession/ChatMessage/Comment`: migration bỏ, hoặc ghi rõ giữ vì lý do gì. Kèm gỡ đếm bình luận ở profile.
2. **Xác minh live ba thứ không thấy từ repo**: RLS/PostgREST trên Supabase (RLS tắt + anon key lộ = rủi ro), `MAIL_FROM` + domain Resend, dữ liệu ảnh còn ở Supabase Storage hay đã hết sang R2 rồi dọn config thừa.
3. **Trường mới tối thiểu**: `Article.articleType` (mục 7); cân nhắc `Revision` chụp thêm `contentEn`/summary/sources — lịch sử phiên bản hiện là một phần và đã có file salvage làm bằng chứng.
4. **Glossary sources vào DB** hoặc chấp nhận JSON là nguồn và ghi rõ; hiện nguồn glossary không truy vấn được như nguồn bài.
5. **Backup/restore là yêu cầu kiến trúc**, vì thân bài chỉ ở DB: khẳng định đã kiểm chứng khôi phục thật (DB + Revision), ghi chu kỳ và nơi giữ bản sao ngoài nhà cung cấp.
6. Không tách bảng translation, không thêm tầng category, không đổi ORM/host — mô hình hiện tại khớp quy mô và quy trình biên tập.

---

## 12. Khuyến nghị SEO và khả năng khám phá

**Hiện trạng mạnh**: `buildMetadata()` tập trung 542 LOC (canonical/hreflang vi-en-x-default, bài chưa dịch canonical về `/vi` đồng bộ sitemap, OG/Twitter, ảnh OG động `/api/og`), JSON-LD ~20 trang (ScholarlyArticle kèm reviewedBy/citation/about.sameAs Wikidata, DefinedTerm, LearningResource, Breadcrumb, WebSite+SearchAction), sitemap registry+DB với lastmod thật và suy biến an toàn khi DB hỏng, robots chặn admin/api/search, 301 đổi slug từ DB, IndexNow chỉ production, manifest PWA. URL slug không dấu, không lồng category.

**Điểm yếu và khuyến nghị:**

1. **Sitemap chép tay** thiếu 5 mô hình + `/tools` → suy từ registry (mục 5), khóa test như phần công cụ đã làm.
2. **URL không prefix** ngoài danh sách redirect thì 404 (comment config tự ghi) → middleware chèn locale cho họ route nội dung đã biết, hoặc chấp nhận và ghi rõ.
3. **Trang lĩnh vực/chuyên mục là landing mỏng** (thẻ con + lưới bài) → khối "bắt đầu từ đây" + công cụ liên quan theo ánh xạ lĩnh vực biến chúng thành trang chủ đề thật, tăng internal linking có chủ đích.
4. **Mô hình vi mô không vào search nội bộ** và glossary khó tìm thấy → hai việc khám phá rẻ nhất (mục 13).
5. `images.unoptimized` toàn cục (hạn mức Vercel cạn từ 2026-09-16) đã bù bằng biến thể ảnh R2 tự dựng — giữ, nhưng đo LCP trang bài/ảnh bìa định kỳ để đánh đổi còn đúng.
6. Không cần chiến lược index mới; cần *độ phủ nội dung đã ký* tăng (graph + EN parity) vì đó là thứ JSON-LD/sitemap đang khuếch đại.


---

## 13. Trùng lặp, thiếu, chồng chéo

**Trùng lặp:** hai mục lục công cụ (`/tools`–`/models`); ba danh sách công cụ (SITE_TOOLS/CARDS/models.ts, hai đầu đã khóa test, đầu thứ ba chưa); trang chủ ba lớp giới thiệu công cụ; bốn cơ chế "đi tiếp"; một khái niệm nhiều bản copy (glossary/entity/bài/blurb công cụ); 4 tag trùng slug category; hai hệ storage trong config (R2 + Supabase sót); fullscreen/panel/nhãn nhiều bản tự chế.

**Thiếu:** cửa vào glossary trong nav; khối bắt đầu theo lĩnh vực; trường loại bài; ánh xạ lĩnh vực công cụ↔category; mô hình vi mô trong search; error boundary quanh Canvas; CI mã; pipeline GLB trong repo; báo cáo độ phủ nội dung định kỳ; breadcrumb hiển thị nhất quán; quyết định theme/⌘K.

**Chồng chéo cần quyết định của chủ sản phẩm:** làn feed-sync (xoá hẳn hay đổi thành tạo DRAFT bắt buộc thẩm định); continue-explore (gắn bề mặt khác hay gỡ điểm ghi); InfoSheet cho night-sky (di trú hay giữ chính thức); theme (mount nút hay dark-only); tài khoản mỏng (chấp nhận chính thức hay đầu tư giá trị).

**Không thiếu** (đã kiểm chứng, không đề xuất thêm): quiz/XP/huy hiệu/streak — luật chủ sở hữu được tuân thủ trong code, chỉ còn chú thích lịch sử việc đã gỡ; chatbot người dùng; learning-path tự động; đồng bộ tiến độ tài khoản; bộ sưu tập tuỳ biến; độ khó gán tay. Tiến độ hiện có là dấu vết dẫn đường thụ động — đúng phía của ranh giới.

### Trải nghiệm học (tổng hợp Phase 5)

Chuỗi Discover→Explore→Interact→Understand→Investigate→Connect→Continue **hoạt động thật ở nửa đầu** (trang chủ thang bậc, công cụ tương tác, tooltip thuật ngữ, nguồn bậc 1–2) và **yếu ở Connect→Continue**: related dựa graph nhưng độ phủ chưa đo, bốn cơ chế đi tiếp rời nhau, continue-explore mồ côi, không lộ trình theo lĩnh vực, bookmark phẳng cần tài khoản, tìm kiếm không lọc loại bài/thời gian đọc và mù mô hình vi mô. Việc cần làm đều là nối các mảnh đã có (mục 14), không cần hệ học tập mới.

---

## 14. Lộ trình ưu tiên

Định dạng mỗi mục: hiện trạng → vấn đề (bằng chứng) → tác động → giải pháp → tệp/route → độ phức tạp/rủi ro. **Quick win** đánh dấu ★.

### P0 — Vấn đề kiến trúc/chức năng trọng yếu

**P0-1. Đóng đường publish không qua gate.**
Hiện trạng: pipeline 11 bước + `check-publish.ts` CHẶN thiếu entity/nguồn/reviewer; form admin (`article-form.tsx`) không có các trường đó; `feed-sync.ts` tạo thẳng PUBLISHED 1 nguồn, không entity/tag/reviewer/EN; cron đã gỡ khỏi `vercel.json` nhưng code còn. Tác động: hai lớp chất lượng trong cùng kho PUBLISHED, gốc lệch 76% thiên văn lịch sử, bài mồ côi thật đã ghi trong phiếu thẩm định. Giải pháp: quyết định dứt khoát feed-sync (xoá hoặc DRAFT-bắt-buộc-thẩm-định); thêm trường entity/source/reviewer vào form admin hoặc chính thức hoá hậu kiểm kèm đo thời gian PUBLISHED→PASSED. Phức tạp: trung bình; rủi ro: thấp (đường này hiện không chạy theo lịch).

**P0-2. CI tối thiểu cho mã.** ★
Hiện trạng: 3 workflow không chạy typecheck/lint/test; 76 file test không cổng tự động. Giải pháp: workflow push/PR chạy `typecheck + lint + test`. Phức tạp: thấp; rủi ro: thấp. Đây là việc rẻ nhất có đòn bẩy cao nhất trong báo cáo.

**P0-3. Xác minh live các giới hạn đã ghi trong code.**
`MAIL_FROM`/domain Resend (thư quên mật khẩu/nhắc sao), RLS/PostgREST Supabase, domain riêng R2 thay `r2.dev`, cron thực tế trên Vercel. Không kiểm chứng được từ repo; mỗi mục là một lần kiểm tra dashboard. Tác động trực tiếp người dùng thật.

### P1 — Cải thiện cấu trúc tác động cao

**P1-1. Sitemap + search suy từ registry.** ★ Sitemap thiếu 5/32 mô hình + `/tools`; search mù 32 mô hình. Suy sitemap từ `MICRO_MODELS`, thêm mô hình vào search-destinations, khóa test. Tệp: `src/app/sitemap.ts`, `src/lib/search-destinations.ts`.

**P1-2. Một mục lục công cụ.** Gộp `/models` vào `/tools` hai chế độ xem, 301 giữ SEO, xoá danh sách chép tay thứ ba (`lib/models.ts` phần mục lục). Phức tạp trung bình (điều hướng + redirect + test).

**P1-3. Đo độ phủ nội dung + báo cáo định kỳ.** Một truy vấn read-only chốt tổng bài/%entity/%PASSED/%EN/phân bố; biến script check sẵn có thành báo cáo định kỳ. Mọi quyết định nội dung hiện dựa số đo tháng 09–10/2026.

**P1-4. Nối glossary→entity trong seed.** ★ Thêm entity slug vào `glossary.json`, seed ghi `entityId`; khối bài liên quan chạy bằng graph thay ILIKE toàn văn.

**P1-5. Pipeline GLB vào repo.** Mở rộng upload script cho `.glb` (MIME + cache hash như human-atlas), script kiểm dung lượng/ngân sách, ghi quy trình nén Meshopt. Hiện thêm mô hình thứ 33 phụ thuộc quy trình ngoài repo không tái lập được.

**P1-6. Error boundary + WebGLGate nhất quán cho 10 Canvas.** Lỗi render scene hiện nổi lên route error; fallback "tải lại cảnh" dùng chung; sửa comment lệch milky-way/universe.

**P1-7. Ánh xạ lĩnh vực công cụ↔category + cửa vào glossary.** ★ Bảng ánh xạ cạnh `TOOL_FIELDS`; link glossary trong dropdown Khám phá/footer; breadcrumb hiển thị nhất quán category/tool/model.

**P1-8. Quyết định continue-explore + theme + ⌘K.** Ba trạng thái nửa vời: gắn bề mặt/gỡ điểm ghi; mount nút theme/dark-only chính thức; khôi phục ⌘K/gỡ sạch dấu vết comment. Mỗi quyết định nhỏ, để nguyên là nợ nhận thức cho mọi đợt sau.

### P2 — UX, nội dung, bảo trì

- **P2-1.** Trang chủ: bỏ một lớp công cụ, hero thêm hành động (search/CTA), khối "bắt đầu từ đây" theo lĩnh vực trên trang category.
- **P2-2.** Trường `articleType` + lọc loại bài/thời gian đọc ở `/articles` và search; dọn 4 tag trùng category; whitelist nhãn glossary.
- **P2-3.** `StageFrame` + `SourceNote` dùng chung; fullscreen một bản trong immersive-chrome; `smoothDelta` lên `lib/three/`; bổ presentationNote 12 mô hình; quyết định InfoSheet night-sky.
- **P2-4.** Nối cụm hoá học/earth-climate về bài bằng articleMatch khi kho bài đủ; khai articleMatch cho 14 mô hình còn thiếu theo cùng triết lý khớp-thật-mới-hiện.
- **P2-5.** Dọn nợ: gỡ `cmdk`/`date-fns`, 6 component chết, schema chết (migration), config Supabase Storage sót, script correction một lần sang archive + gỡ npm script; `timingSafeEqual` cho secret cron; CSP report-only cân nhắc.
- **P2-6.** Loading/error riêng cho admin + công cụ nặng; test cho API guard/rate-limit/auth; test sàn chạm toàn cục; đường bàn phím chọn đối tượng ở solar/galaxy/universe/reaction.
- **P2-7.** `frameloop="demand"`/lowPower cho cảnh tĩnh (atom, reaction, universe, dna); đo bundle bằng analyzer một lần lấy số gốc; thống nhất công thức chiều cao sân khấu night-sky/human-atlas với họ tràn viền.

### P3 — Tương lai tuỳ chọn

- Mô hình vi mô thành node graph nhẹ (`entitySlug`), NEXT_BY_MODEL thay bằng cạnh có kiểu — làm dần theo mô hình đã có bài.
- Báo cáo lỗ hổng tiên quyết cho biên tập thành hàng đợi viết bài thường trực.
- `Revision` chụp đầy đủ song ngữ + nguồn; glossary sources vào DB.
- Nâng next-auth khỏi beta khi stable; `next lint` → ESLint CLI.
- Tách file scene khổng lồ (night-sky 3.998, lab-scene 2.657, anatomy-scene 2.622 LOC) theo mẫu solar 16 file khi chạm vào chúng — không tách chỉ để tách.

**Thứ tự đề xuất:** P0-2 + P1-1 + P1-4 + P1-7 (quick win một đợt) → P0-1 + P0-3 (quyết định + xác minh) → P1-3 đo độ phủ → P1-2/P1-5/P1-6 → P2 theo đợt chạm trang nào làm trang đó.

---

## 15. Kiến trúc đích đề xuất

Không đổi hình dạng hệ thống. Kiến trúc đích = kiến trúc hiện tại với các đường vòng đã đóng:

```
┌─ Khám phá ─────────────────────────────────────────────┐
│ Trang chủ (thang bậc + lưới công cụ + bài)             │
│ /tools một mục lục hai chế độ xem · Search (bài+công   │
│ cụ+mô hình+thuật ngữ) · Glossary có cửa vào            │
├─ Nội dung ─────────────────────────────────────────────┤
│ Category 7×2 tầng · Article song ngữ · Entity graph    │
│ (tiên quyết/related) · Glossary nối entity · Nguồn     │
│ tier/DOI · MỌI đường publish qua cùng một gate         │
├─ Tương tác ────────────────────────────────────────────┤
│ Registry 13+ công cụ · StageFrame/immersive-chrome/    │
│ InfoSheet/SourceNote · Error boundary mọi Canvas ·     │
│ Pipeline GLB trong repo · R2 domain riêng              │
├─ Nền tảng ─────────────────────────────────────────────┤
│ Next.js ISR + Prisma/Supabase Postgres · Meili+FTS     │
│ fallback · R2 asset · NextAuth · CI typecheck/lint/    │
│ test mọi PR · Báo cáo độ phủ định kỳ                   │
└────────────────────────────────────────────────────────┘
```

**Nguyên tắc giữ nguyên** (đã chứng minh giá trị trong repo): một nguồn sự thật cho mỗi danh mục + test bất biến; gate máy cho chất lượng khoa học; trung thực bằng cấu trúc dữ liệu (catalog đóng, cờ simplified, presentationNote) chứ không chỉ bằng chữ; static/ISR mặc định, client ở lá; quyết định kiến trúc ghi lý do vào `docs/`; không gamification; không trừu tượng hoá xuyên họ render.

**Mở rộng dài hạn:** hàng trăm công cụ — registry tuyến tính, chuẩn công cụ mới (mục 8.2) giữ chi phí biên thấp; nghìn bài viết — giới hạn là thẩm định và độ phủ graph, giải bằng báo cáo độ phủ + hàng đợi tiên quyết, không phải hạ tầng; mô hình vi mô — pipeline GLB trong repo + ngân sách dung lượng là điều kiện tiên quyết trước khi tăng số mô hình đáng kể.

---

## Phụ lục — Giới hạn của kiểm toán này

- Mốc mã `0dcf0d6`; ba PR cùng ngày sau mốc (#402/#403/#404) chỉ ghi chú tại chỗ, chưa kiểm kê lại toàn bộ hệ quả.
- Không truy vấn DB production: tổng bài/entity/độ phủ hiện tại, phân bố lĩnh vực, trạng thái Meilisearch/R2/RLS/env Vercel/cron thật đều **không kiểm chứng được** từ repo — các mốc số trong báo cáo ghi rõ ngày và đã cũ.
- Không build/chạy browser: bundle, FPS, hành vi điện thoại thật, screen reader, độ nổi bật ghi công trên UI chạy thật chưa đo.
- Không đọc `.env`; bảo mật đánh giá từ code/config, không từ cấu hình live.
- LOC là wc thô gồm comment tiếng Việt dày — đặc trưng repo, không phải LOC logic.
