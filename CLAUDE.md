# SciencePedia — Claude Code Guide

Bách khoa toàn thư khoa học. Code ở `sciencepedia/`, hệ agent/skill ở `.claude/`.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript strict · Tailwind · shadcn/ui · **Prisma + Supabase Postgres** · Postgres FTS (**không dùng Meilisearch** — chủ sản phẩm chốt 2026-10-09; code Meilisearch còn nhưng không bật) · next-auth v5 · next-intl (vi/en) · Vercel

> Lưu ý: DB truy cập qua **Prisma**, không qua Supabase client. Supabase chỉ dùng cho **Storage**. Đừng viết code truy vấn bảng bằng `@supabase/supabase-js`.

## Lệnh
```bash
npm run dev          # dev server
npm run typecheck    # tsc --noEmit  (phải xanh trước khi commit)
npm run lint
npm run build        # prisma generate && next build
npm run db:migrate   # tạo migration (cần DIRECT_URL)
npm run db:deploy    # apply migration trên prod
npm run db:seed
npm run search:reindex  # chỉ cho Meilisearch — KHÔNG dùng; Postgres FTS tự cập nhật theo status
npm run sky:seed     # đồng bộ danh mục thiên thể sang bảng SkyObject (chạy khô, cần --write)
npm run glossary:check  # [[thuật ngữ]] nào trong bài đã xuất bản chưa có mục từ (chỉ đọc)
npm run links:fix     # link nội bộ trỏ slug đã chết — chạy khô, cần --write
npm run links:reading # bù mục "Đọc thêm" cho bài thiếu link ra (cần --write)
npm run slugs:redirect # ghi 301 cho slug cũ vào bảng (cần --write)
npm run redirects:sync # đổ bảng redirect ra JSON cho next.config — PHẢI commit + deploy mới ăn
npm run glossary:usedin # đồng bộ trường usedIn của glossary.json (cần --write)
npm run spine:extract  # Tác động cột sống: bản chép trang → trường + cờ review (chạy khô; --write ghi content/tac-dong-cot-song/extract)
npm run spine:build    # topic biên tập + quyết định D-n → topic JSON, bản nháp vi/en, chỉ mục atlas (chạy khô; --write ghi)
npm run spine:import   # bài Tác động cột sống → CSDL ở DRAFT (chạy khô; --write) — không bao giờ PUBLISHED/PASSED/reviewedById
npm run spine:publish  # NGƯỜI chạy (ghi byline duyệt): duyệt + link vào từ bài Huyệt đạo + publish cả loạt qua gate (chạy khô; --write)
npm run taxonomy:health # nhóm con của Sức khoẻ: Cơ thể người · Tác động cột sống · Bấm huyệt · Y học cổ truyền (chạy khô; --write)
npx tsx --env-file-if-exists=.env scripts/recrop-cover.ts --slug <s> --top <px>  # ảnh bìa đứng mất đầu trên thẻ: cắt sẵn 16/10 (cần --write)
npx tsx --env-file-if-exists=.env scripts/strip-draft-artifacts.ts  # gỡ dấu 【…】 của công cụ AI khỏi bài (cần --write)
npx tsx --env-file-if-exists=.env scripts/set-cover-alt.ts  # alt ảnh bìa từ scripts/data/cover-alt.json, chỉ điền ô trống (cần --write)
npx tsx --env-file-if-exists=.env scripts/set-category-descriptions.ts  # mô tả danh mục còn trống (cần --write)

npx tsx --env-file-if-exists=.env scripts/mirror-terrain.ts  # ô địa hình của /earth-explorer về R2 + bản kê (chạy khô; --write). Thêm địa điểm/chặng hành trình thì chạy lại
npx tsx --env-file-if-exists=.env scripts/upload-human-atlas.ts --source <human-atlas/public/models>  # dữ liệu giải phẫu lên R2 (cần --write), rồi sửa HUMAN_ATLAS_DATA_VERSION
npx tsx --env-file-if-exists=.env scripts/anatomy-enrich.ts  # FMA → data/anatomy/fma-structures.json (chạy khô; --write ghi, --upload đẩy R2 rồi sửa ANATOMY_DATA_FILE)
npx tsx scripts/atlas-views.ts  # góc nhìn: quy tắc tên → mã mảnh thật (chạy khô; --write ghi view-parts.generated.json)
npm run atlas:thumbs -- --base <url>  # chụp sẵn ảnh thu nhỏ góc nhìn (Chrome GPU thật) → R2 + thumbnails.generated.json (chạy khô; --write). Đổi góc nhìn/dữ liệu/THUMB_STYLE thì chạy lại sau deploy
node scripts/bake-micro-cards.mjs --base <url>  # ảnh nền thẻ /micro-world chụp từ lớp 3D (--measure chỉ đo lệch cỡ) → assets:upload; đổi mô hình/khung thẻ thì chụp lại
npm run epic:mirror   # ảnh NASA EPIC mới nhất → R2 cho /earth-live (chạy khô; --write). Workflow mirror-epic.yml chạy 2 lần/ngày
npx tsx scripts/anatomy-audit.ts  # bảng audit mọi mảnh giải phẫu + tổ tiên FMA → .cache/anatomy/audit.json (chỉ đọc)
npx tsx --env-file-if-exists=.env scripts/import-umcg-lymphatic.ts  # mạng bạch huyết UMCG (CC BY-NC-SA) → R2 + manifest (chạy khô; --write --upload)
npx tsx --env-file-if-exists=.env scripts/import-z-anatomy.ts  # thần kinh/tĩnh mạch/hạch Z-Anatomy (CC BY-SA); cần chạy scripts/blender/z-anatomy-dump.py bằng python có gói bpy trước
npx tsx --env-file-if-exists=.env scripts/import-smooth-skin.ts  # da chia nhỏ; chạy scripts/smooth-skin.py (python có bpy) trước

npm run publish:check # rà điều kiện xuất bản toàn kho (chỉ đọc)
npm run publish       # đổi state sang PUBLISHED — đường ghi DUY NHẤT của máy, có gate (form /admin đi thẳng, có chủ ý — docs/architecture.md)
npm run revision:restore -- --slug <s> --revision <id>  # lưu nhầm qua /admin: khôi phục thân bài từ Revision (chạy khô; --write) — không đụng byline, bản khôi phục phải đúng là bản đã ký
npm run revalidate -- --slug <s>  # làm mới trang chủ/danh sách/trang bài sau khi sửa bài ngoài form (cần CRON_SECRET trong .env)
npm run pipeline      # chạy liên tục tới khi hết hạn mức (cần CLAUDE_CODE_OAUTH_TOKEN)
npm run pipeline -- --count 1   # chỉ làm 1 bài rồi dừng
```

> Xuất bản tự động: gate nằm trong `scripts/publish.ts`, không nằm trong prompt.
> Lý do và ba lớp phòng vệ ở `docs/architecture.md`, mục "Xuất bản tự động".

## Hệ agent & skill

8 agent (`.claude/agents/`) — quyết định. 10 skill (`.claude/skills/`) — thực thi.

| Agent | Sở hữu | Skills |
|---|---|---|
| `project-orchestrator` | Định tuyến, thứ tự, gate | cả 10 |
| `knowledge-architect` | Entity, quan hệ, taxonomy, learning graph | `knowledge-graph-manager`, `category-manager`, `content-research` |
| `product-designer` | Sitemap, UX, navigation, search, learning path | `category-manager`, `knowledge-graph-manager`, `content-research` |
| `science-editor` | Độ chính xác khoa học — **quyền phủ quyết tuyệt đối** | `content-research`, `fact-check`, `article-generator`, `tham-dinh-bai-da-dang` |
| `seo-expert` | SEO kỹ thuật, schema, cluster, internal link | `seo-optimizer`, `knowledge-graph-manager`, `category-manager` |
| `frontend-engineer` | Next.js, UI, hiệu năng, test | `image-finder`, `category-manager`, `knowledge-graph-manager` |
| `backend-architect` | Prisma/Supabase, search, RLS, schema, ops | `supabase-manager`, `knowledge-graph-manager` |
| `content-curator` | Chất lượng thư viện + chạy pipeline | `knowledge-graph-manager`, `content-research`, `fact-check` |

## Content pipeline — 11 bước bắt buộc

Không bỏ bước, không đảo thứ tự.

```
Topic Request
  1. content-research         thu thập + xếp hạng nguồn uy tín
  2. fact-check               thẩm định nguồn TRƯỚC khi viết
  3. article-generator        soạn bài từ nguồn đã thẩm định
  4. science-editor           duyệt / sửa / từ chối        [VETO]
  5. knowledge-graph-manager  entity + quan hệ có kiểu
  6. seo-optimizer            metadata, JSON-LD, internal link
  7. category-manager         xếp taxonomy (1 primary category)
  8. image-finder             ảnh + kiểm tra bản quyền
  9. translation              bản vi/en + thuật ngữ nhất quán
 10. supabase-manager         ghi revision, đổi state
 11. content-curator          kiểm tra cuối → Publish
```

**Vì sao thứ tự này:** research trước khi viết (viết theo trí nhớ sinh ra văn tự tin nhưng sai) · fact-check trước generate (sửa nguồn rẻ hơn viết lại bài) · editor trước graph/SEO/ảnh (đừng đầu tư vào bài sắp bị loại) · graph trước SEO/category (link và vị trí suy ra từ graph) · lưu trữ cuối cùng.

**Bài lên trang không qua pipeline** (đăng thẳng qua form /admin): skill `tham-dinh-bai-da-dang` — phiếu A–F trong `docs/content/checks/<ngày>/` (luôn gọi `translation`: bài chưa có bản EN thì dịch cả bài trong cùng lượt), rồi script đính chính dùng engine `scripts/lib/corrections.ts`. Mặc định bài giữ PUBLISHED trong lúc sửa (chủ sản phẩm chốt 2026-10-09: về DRAFT kéo theo cả chuỗi đăng lại); byline duyệt vẫn do người ký.

**Vòng sửa:** editor trả bài → về bước 3 (viết lại) hoặc bước 1 (nguồn kém). **Tối đa 2 vòng**, sau đó editor quyết publish-hoặc-bỏ. Một lỗi lặp 3 lần trong batch → dừng batch, sửa prompt.

## 3 gate cho mọi thay đổi
| Gate | Chủ | Kiểm |
|---|---|---|
| **Accuracy** | `science-editor` | Claim có nguồn, citation resolve, giữ nguyên mức độ dè dặt, có reviewer |
| **Technical** | `frontend-engineer` + `backend-architect` | typecheck, test, axe sạch, budget, không lộ secret |
| **SEO** | `seo-expert` | title/description duy nhất, canonical, JSON-LD hợp lệ, ≥3 internal link, server-rendered |

Gate accuracy **không có ngoại lệ**.

## Thứ tự ưu tiên khi xung đột
`science-editor` (chính xác) → `backend-architect` (bảo mật/dữ liệu) → `seo-expert` (index) → `frontend-engineer` (hiệu năng, a11y) → `knowledge-architect` (mô hình) → `product-designer` (thẩm mỹ)

## Quy tắc code
- **Static/ISR mặc định.** Route nội dung không dùng SSR. `export const revalidate` ở page.
- **Ghi bảng `Article` thì báo invalidation:** trong Next gọi `revalidateArticles()`, trong script gọi `revalidateSite()` — không tự viết `revalidatePath` (xem docs/architecture.md, "Một cơ chế invalidation").
- **Trang danh mục/thẻ, `/articles`, `/tools` không đọc `searchParams`** (trừ `articles/filter`) (khoá bằng `static-listing.test.ts`): đọc là cả route thành động, dựng lại mỗi lượt, chạm trần CPU Worker → 503. Số trang đi qua `rewrites()` sang `/page/N`; người đọc vẫn thấy `?page=N`.
- **Trang lấy từ kho R2, không dựng trên Worker** (gói Free trần 10 ms CPU). Route nội dung mới phải liệt kê đủ slug trong `generateStaticParams`; không tăng số lượt dựng nền song song — lý do: `docs/cloudflare-migration.md`, mục "Kho cache R2 của OpenNext".
- **Server Component mặc định.** `'use client'` đặt ở lá, kèm comment lý do.
- **Không fetch nội dung phía client.** Thân bài, citation, metadata phải có trong HTML đầu tiên.
- **Secret:** `SUPABASE_SERVICE_ROLE_KEY` chỉ trong module có `import "server-only"`.
- **HTML từ search phải qua `highlightToSafeHtml()`** — không đưa thẳng vào `dangerouslySetInnerHTML`.
- **HTML thô trong thân bài chỉ đi qua `rehypeArticleHtml`** (`@/lib/markdown-html`: sanitize + lọc `style`) — không bật `rehype-raw` một mình, không cho `style` tự do. Lý do: docs/architecture.md, mục "HTML thô trong bài".
- **Strict TS, không `any` ở biên.** Dữ liệu ngoài parse bằng Zod.
- **Ảnh:** luôn có kích thước; dùng `next/image`; remote host phải khai báo trong `next.config.ts`.
- **Ảnh tĩnh giao diện nằm trên Cloudflare R2**, không trong `public/`. Dựng URL bằng `assetUrl()` (`@/lib/asset`), đừng viết cứng. Ngoại lệ duy nhất: `public/video/dual-zoom-*` (hai đoạn hình của khung hai chiều ở `/zoom`, chủ sản phẩm chốt 2026-12-28, không lấy làm tiền lệ).
- **Ảnh R2 render bằng `<AssetImage>`, KHÔNG bằng `next/image`.** Hạn mức Image Optimization của Vercel đã cạn (HTTP 402), nên các cỡ được dựng sẵn và tải thẳng từ R2. Thêm ảnh: tải lên R2 → `npm run images:variants -- --write` → `npm run assets:upload -- --write` → rồi mới commit `image-variants.json` (bản kê trỏ vào tên tệp có hash, đệm một năm — đẩy bản kê trước tệp là ảnh vỡ). Lý do đầy đủ: `docs/architecture.md`, mục "Ảnh tĩnh KHÔNG đi qua `/_next/image`". `next.config.ts` đặt `images.unoptimized: true` — `next/image` không bao giờ gọi bộ tối ưu, nhưng cũng mất `srcset`: ảnh nhiều cỡ dùng `<AssetImage>`.
- **Dán URL ảnh ngoài vào form quản trị thì tự về R2** kèm ghi công Commons, ngay trong lượt lưu (`src/lib/cover-intake.ts`). Hỏng thì vẫn lưu, bìa còn trỏ ra ngoài. `npm run covers:mirror -- --write` là lưới hứng cho những lượt hụt và cho ảnh do pipeline sinh ra — chạy `npm run images:credit -- --write` TRƯỚC nó, vì sao ảnh xong là mất dấu vết Commons.
- **Ảnh tải lên qua trang quản trị đi thẳng R2** (`/api/upload`), tự chuyển WebP và dựng sẵn các cỡ — không cần chạy script nào sau đó. Supabase Storage không còn nhận ảnh mới.
- **Ngày của bài và trang quản trị theo giờ Việt Nam:** dùng `formatDate()` hoặc truyền `SITE_TIME_ZONE` (`@/lib/utils`) — máy dựng và Worker chạy UTC, thiếu múi giờ thì bài đăng 0–7 giờ sáng hiện lùi một ngày, mà máy lập trình không thấy lỗi.
- **Song ngữ:** dùng `pick()` / `pickName()` từ `@/lib/i18n-content`, không hardcode.
- **CesiumJS (`/earth-explorer`) nạp bằng thẻ `<script>` từ `public/cesium/<phiên bản>/`**, chép bởi `scripts/copy-cesium.mjs` lúc `postinstall`. Chỗ khác chỉ được `import type` từ "cesium" — import thật là 6 MB vào bundle, vượt trần Worker. Nâng phiên bản: sửa `package.json` + `CESIUM_VERSION` cùng lúc (có test khoá). Không dùng Cesium ion hay dịch vụ cần khoá. Lý do: `docs/architecture.md`, mục "Khám phá Trái Đất 3D".
- **Dữ liệu `public/data/earth-explorer/` sinh bằng `scripts/earth/build_data.py`** (Python), không sửa tay. Riêng `reefs/` (ảnh Sentinel-2: Hoàng Sa, Trường Sa, Côn Đảo, Lý Sơn; `--region` dựng lại một vùng) sinh bằng `scripts/earth/build_reefs.py`; `sea-mask.webp` (làm mờ Landsat ngoài khơi Biển Đông, vịnh Thái Lan) bằng `scripts/earth/build_sea_mask.py`; `journeys/` (ảnh thẻ hành trình) bằng `scripts/earth/shoot-journeys.mjs`. Con số trong lời hành trình được `earth-explorer.test.ts` tính lại từ dữ liệu — đổi dữ liệu mà test đỏ thì sửa lời, không sửa test.
- **Không có trang Giới thiệu.** `/about` đã xoá theo yêu cầu chủ sản phẩm (2026-10-03); byline "Ban biên tập Sciencepedia" là chữ thường, không dẫn đi đâu. Đừng dựng lại trang hay liên kết khi chưa có quyết định mới. Vẫn không nêu tên người duyệt khi không có người thật duyệt.
- **Menu Khám phá chỉ liệt kê lĩnh vực gốc.** Nhóm con (vd. Tác động cột sống, Bấm huyệt, Y học cổ truyền dưới Sức khoẻ) là `Category` có `parentId`, hiện thành thẻ trên trang lĩnh vực — không thêm vào menu, không dựng submenu. Khung lưu ý theo danh mục ở `@/lib/category-notices` (code, không CSDL) — lý do: `docs/architecture.md`, mục "Nhóm con của Sức khoẻ".
- **Thuật ngữ `[[...]]`:** định nghĩa ngắn tra trên server lúc render, không fetch khi rê chuột. Giải thích do AI sinh **không bao giờ ghi vào CSDL** và luôn mang nhãn "do AI" — lý do: `docs/architecture.md`, mục "Thuật ngữ".
- **Form /admin tự gỡ dấu duyệt khi thân bài (vi hoặc en) đổi** — bài vẫn PUBLISHED, chỉ mất byline; ký lại bằng một lượt lưu sau. Lý do: `docs/architecture.md`, mục "Mọi đường vào PUBLISHED đều qua cổng".
- **Alt ảnh bìa do AI nhìn ảnh mà viết** (`src/server/cover-alt.ts`), chỉ điền ô trống, không đè chữ người gõ — ngoại lệ có lý do của luật "AI không ghi CSDL": `docs/architecture.md`, mục "Mô tả ảnh bìa tự động".
- **Mô tả giải phẫu Level 2 mới lấy dữ kiện từ Wikipedia tiếng Anh, KHÔNG từ OpenStax** — OpenStax cấm đưa sách vào AI khi chưa được phép. Lý do: `docs/content-rules.md`, mục "Giấy phép đọc được ≠ được cho AI đọc".
- **Dấu duyệt mục từ chỉ đến từ `glossary.json`, và tự gỡ khi nội dung đổi.** `GlossaryTerm.reviewedById`/`reviewedAt` trỏ tài khoản tổ chức như bài viết; `/admin/glossary` không đặt được chúng, chỉ gỡ khi tên thuật ngữ hoặc định nghĩa đổi. Mục không có bằng chứng duyệt thì để trống, không suy từ `createdAt` — lý do: `docs/content-rules.md`, mục "Byline người duyệt".

## Git — commit, push, PR, merge
Chủ sản phẩm chốt 2026-10-05: **làm xong một thay đổi thì tự commit → push → PR → merge vào `main`**, không chờ được bảo, không hỏi lại.

- **Nhánh:** làm trên nhánh `claude/<tên>` được giao cho session; không commit thẳng lên `main`. PR của nhánh đã merge thì nhánh ấy xong — việc tiếp theo dựng lại nhánh từ `origin/main` mới nhất (`git checkout -B <nhánh> origin/main`), không chồng commit lên lịch sử đã merge.
- **Trước khi commit:** `npm run typecheck`, `npm run lint`, test liên quan (`npm test`) xanh; đổi route/rendering thì thêm `npm run build`. Sửa `src/lib/spine/` thì `npx tsx --test src/lib/spine/*.test.ts`; sửa `scripts/lib/` thì `npx tsx --test scripts/lib/*.test.ts`; sửa dữ liệu Tác động cột sống thì `npm run spine:build` không có ✖. Không commit `.env`, secret, token, chuỗi kết nối CSDL.
- **Tệp sinh ra** (`extract.generated.json`, `topics/*.json` không có `.editorial`, `docs/content/drafts/*`, `src/lib/spine/index.generated.json`) commit cùng nguồn của nó, sinh bằng script — không sửa tay. `package-lock.json` không commit nếu chỉ do npm khác phiên bản tự sửa.
- **Commit:** thông điệp kiểu `feat(scope): …` / `fix(…)` / `content(…)` / `docs(…)`, tiếng Việt, nói *vì sao* ở thân. Commit kèm cập nhật `CLAUDE.md`/`docs/*` khi thay đổi "đáng kể" (mục Memory Update Rules).
- **Push:** `git push -u origin <nhánh>`; lỗi mạng thì thử lại tối đa 4 lần (2s, 4s, 8s, 16s). Rebase / force-with-lease chỉ trên nhánh của chính session; nhánh người khác thì merge, không viết lại lịch sử.
- **PR → `main`:** PR có sẵn thì dùng luôn, kể cả PR do giao diện Claude Code tạo. Mô tả PR: tóm tắt, cách kiểm, việc người phải làm sau deploy.
- **Merge:** chỉ merge PR của nhánh mình làm — PR khác (bot Vercel, nhánh session khác) để nguyên. Kiểm mergeable, conflict, review bắt buộc, check/status trên head (check đang chạy — thường là status `Vercel`, có khi hơn 10 phút — thì chờ xong). Merge bằng merge commit, khoá `expectedHeadSha`.
- **Không bao giờ bypass** branch protection, review requirement hay conflict (không admin-merge, không tắt rule, không tự approve). Gặp chặn thì dừng và báo **chính xác** thứ đang chặn — tên rule/check, review còn thiếu, file conflict.
- **Ngoài quy tắc tự động:** script ghi CSDL production (`--write`), `npm run publish`, `spine:publish` — agent báo lệnh, người chạy. Merge `main` là Vercel deploy production, nên bước CSDL đi sau deploy.
- **Trạng thái công việc dở dang** ghi ở `HANDOFF.md`, không ghi vào file này.

## Tài liệu

| File | Giữ gì |
|---|---|
| `docs/architecture.md` | Quyết định kiến trúc — rendering, truy cập dữ liệu, đếm lượt đọc, knowledge graph, triển khai |
| `docs/design-system.md` | Token, quy tắc component, a11y, các đánh đổi đã chốt |
| `docs/content-rules.md` | Phán quyết biên tập — độ dài bài, số liệu, trích dẫn, nhãn, provenance |
| `docs/process/diagnosis.md` | Quy tắc chẩn đoán — rút từ những lần sửa nhầm chỗ |
| `docs/process/` | agent-index · collaboration-workflow (có pipeline) · development-lifecycle · agent-dependency-graph |

Ba file đầu giữ **lý do**, không giữ mô tả code. Cấu trúc code thì đọc code; tài liệu chỉ ghi những gì đọc code không suy ra được.

## Memory Update Rules

Khi kiến trúc, agent, skill, schema database, workflow hoặc hệ thiết kế **thay đổi đáng kể**:

1. Cập nhật `CLAUDE.md`
2. Cập nhật file `docs/*` liên quan
3. Giữ tài liệu đồng bộ với code

**Thế nào là "đáng kể":** thêm/đổi token hoặc quy tắc component · đổi mô hình dữ liệu hoặc thêm migration · đổi cách render (static/ISR/dynamic) của một route nội dung · thêm hoặc đổi vai trò agent/skill · chốt một phán quyết biên tập mới · phát hiện một đánh đổi mà lần sau dễ bị "sửa lại cho đẹp".

**Ghi lý do, không ghi mô tả.** Một dòng nói *vì sao* đáng giá hơn một trang mô tả *cái gì* — code đã nói "cái gì" rồi, và mô tả thì lạc hậu ngay khi code đổi.

Sửa code mà không cập nhật tài liệu tương ứng là để lại nợ: quyết định mất lý do sẽ bị đảo ngược ở lần chạm tiếp theo.

<!-- code-review-graph MCP tools -->
## MCP Tools: code-review-graph

**This project has a knowledge graph. Start with the code-review-graph
MCP tools to narrow scope, then read the source.** The graph is cheaper than scanning files and
gives you structural context (callers, dependents, test coverage) that file search cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes_tool` or `query_graph_tool` instead of Grep
- **Understanding impact**: `get_impact_radius_tool` instead of manually tracing imports
- **Code review**: `detect_changes_tool` + `get_review_context_tool` instead of reading entire files
- **Finding relationships**: `query_graph_tool` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview_tool` + `list_communities_tool`

### Verify in the source

- Narrow scope with the graph, then read the source. Do not change code from graph output alone.
- For any non-trivial change, read the implementation and the relevant tests before concluding.
- Verify the exact source when touching behavior, database logic, migrations, retries, fallbacks,
  recovery, or compatibility code.
- When the graph and the source disagree, the source wins. The graph may be stale or may not
  model that relationship.
- An empty graph result can mean "not indexed" or "not statically visible", not "does not exist".

### Key Tools

| Tool | Use when |
| ------ | ---------- |
| `detect_changes_tool` | Reviewing code changes — gives risk-scored analysis |
| `get_review_context_tool` | Need source snippets for review — token-efficient |
| `get_impact_radius_tool` | Understanding blast radius of a change |
| `get_affected_flows_tool` | Finding which execution paths are impacted |
| `query_graph_tool` | Tracing callers, callees, imports, tests, dependencies |
| `semantic_search_nodes_tool` | Finding functions/classes by name or keyword |
| `get_architecture_overview_tool` | Understanding high-level codebase structure |
| `refactor_tool` | Planning renames, finding dead code |

### Workflow

1. The graph auto-updates on file changes (via hooks).
2. Use `detect_changes_tool` for code review.
3. Use `get_affected_flows_tool` to understand impact.
4. Use `query_graph_tool` pattern="tests_for" to check coverage.
<!-- /code-review-graph MCP tools -->
