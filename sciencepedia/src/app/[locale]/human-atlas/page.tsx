import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { toolImage } from "@/lib/tools-index";
import { absoluteUrl } from "@/lib/utils";
import { ASSET_BASE_URL } from "@/lib/asset";
import { pick } from "@/lib/i18n-content";
import { PIECE_COUNT, SYSTEM_COLORS, TOTAL_PART_COUNT } from "@/lib/human-atlas/anatomy";
import { FALLBACK_ICON, SYSTEM_COUNTS, SYSTEM_ICON, SYSTEM_ORDER } from "@/lib/human-atlas/systems";
import { ATLAS_PROVENANCE } from "@/lib/human-atlas/provenance";
import { SYSTEM_DESCRIPTIONS, sectionNumber } from "@/lib/human-atlas/system-descriptions";
import {
  STRUCTURE_ARTICLES,
  STRUCTURE_ARTICLE_SLUGS,
  type StructureArticle,
} from "@/lib/human-atlas/structure-links";
import { cellModelsForSystem } from "@/lib/human-atlas/system-cell-links";
import { Link } from "@/i18n/navigation";
import { getPublishedArticleTitles } from "@/server/queries";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/json-ld";
import { ToolViewTracker } from "@/components/tools/tool-view-tracker";
import { HumanAtlas, SourcesCard } from "@/components/human-atlas/human-atlas";
import { StageFrame } from "@/components/immersive/stage-frame";
import { JourneyCard } from "@/components/journey-card";
import { SystemCardLink } from "@/components/human-atlas/system-card-link";

/**
 * Bản đồ cơ thể người — `/vi/human-atlas`, `/en/human-atlas`.
 *
 * Human Atlas (https://github.com/ashemag/human-atlas) chuyển thành module
 * của site, không iframe, không app riêng. Mô hình giải phẫu BodyParts3D
 * (CC BY 4.0) nằm trên R2 — xem `src/lib/human-atlas/assets.ts`.
 *
 * ## Vì sao route này tĩnh (ISR)
 *
 * Truy vấn duy nhất là tiêu đề các bài được gắn với cấu trúc giải phẫu, để
 * CTA "Đọc thêm" chỉ hiện khi bài còn PUBLISHED. `?structure=` KHÔNG đọc ở
 * đây: `searchParams` trong Server Component ép trang thành dynamic — client
 * đọc nó sau khi danh mục giải phẫu tải xong (cùng lối `/solar-system`).
 *
 * ## Vì sao SEO không mất gì dù cảnh 3D không SSR
 *
 * Canvas không chứa chữ. Tiêu đề, mô tả, danh sách hệ và phần ghi công đều
 * nằm trong HTML đầu tiên.
 */
export const revalidate = 3600;

/**
 * `?embed=1` — trang này trong iframe của `AtlasEmbed` (khung atlas trong bài viết).
 * Trang vẫn tĩnh (ISR): KHÔNG đọc `searchParams` trên server; một script chạy trước khi
 * vẽ gắn class `atlas-embed` lên <html>, CSS trong globals.css ẩn khung site (header,
 * footer, nút trợ lý, phần giới thiệu bên dưới) và cho khung atlas chiếm trọn iframe.
 * Link trong khung (bài liên quan) mở ở trang ngoài, không mở trong iframe.
 */
const EMBED_SCRIPT = `(function(){try{if(new URLSearchParams(location.search).get("embed")!=="1"||window.top===window)return;var d=document.documentElement;d.classList.add("atlas-embed");document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href");if(!h||h.charAt(0)==="#")return;e.preventDefault();e.stopPropagation();window.top.location.href=a.href;},true);}catch(_){}})();`;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "humanAtlas" });

  return buildMetadata({
    title: t("title"),
    description: t("description"),
    path: "/human-atlas",
    image: toolImage("/human-atlas"),
    locale: locale as Locale,
  });
}

/**
 * Phần giới thiệu dưới khung xem — khối “Về Bản đồ cơ thể người” + CTA, danh
 * sách “Các hệ trong mô hình” (kèm dòng nguồn mô tả hệ, gợi ý deep-link và
 * dòng miễn trừ y khoa) và thẻ “Nguồn dữ liệu” (`SourcesCard`) — đang ẨN
 * theo quyết định của chủ sản phẩm (2026-12-09, nhắc lại 2026-12-11): trang
 * chỉ còn khung xem/lưới góc nhìn và thẻ hành trình ở chân trang. Đây là ẩn
 * HIỂN THỊ, không phải xoá chức năng:
 * code, khoá dịch và dữ liệu của khối giữ nguyên, bật lại bằng cách đặt hằng
 * này thành `true`. Ghi công dữ liệu vẫn còn nguyên trong chính viewer (ngăn
 * “Nguồn & ghi công” mở từ nút nguồn) và trong JSON-LD của trang.
 */
const SHOW_ATLAS_INTRO: boolean = false;

export default async function HumanAtlasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("humanAtlas");

  const rows = await getPublishedArticleTitles(STRUCTURE_ARTICLE_SLUGS);
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  const articles: Record<string, StructureArticle[]> = {};
  for (const [conceptId, slugs] of Object.entries(STRUCTURE_ARTICLES)) {
    const found = slugs
      .map((slug) => bySlug.get(slug))
      .filter((row): row is NonNullable<typeof row> => !!row)
      .map((row) => ({ slug: row.slug, title: pick(locale as Locale, row.title, row.titleEn) }));
    if (found.length > 0) articles[conceptId] = found;
  }
  const r2Origin = new URL(ASSET_BASE_URL).origin;

  return (
    <>
      <ToolViewTracker toolId="human-atlas" />
      {/* Danh mục + ~10 MB hình học khung mặc định tải từ R2 ngay khi trang chạy
          (phần còn lại theo nhu cầu — anatomy-scene) — bắt tay TLS sớm, chỉ ở route này. */}
      <link rel="preconnect" href={r2Origin} crossOrigin="anonymous" />
      {/* Chuỗi hằng trong mã nguồn — không có dữ liệu ngoài nào đi vào innerHTML. */}
      <script dangerouslySetInnerHTML={{ __html: EMBED_SCRIPT }} />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: t("title"),
          description: t("description"),
          url: absoluteUrl(`/${locale}/human-atlas`),
          inLanguage: locale,
          isBasedOn: {
            "@type": "Dataset",
            name: "BodyParts3D 4.0",
            creator: {
              "@type": "Organization",
              name: "The Database Center for Life Science",
            },
            license: "https://creativecommons.org/licenses/by/4.0/",
            url: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
          },
        }}
      />

      {/* Khung chiếm trọn phần màn hình dưới header dính (h-16 / lg:h-20),
          trừ thêm thanh tab di động dưới lg — công thức họ tràn viền
          dùng chung StageFrame (P2-7). */}
      {/* `scroll-mt` = chiều cao header dính: CTA "Khám phá bản đồ" ở phần giới
          thiệu cuộn về đúng khung này, không để header che mép trên. */}
      <StageFrame
        as="section"
        id="atlas-viewer"
        aria-label={t("title")}
        minHeightClass="min-h-[18rem]"
        className="scroll-mt-[64px] lg:scroll-mt-20"
      >
        {/* Suspense: viewer đọc `?system=` bằng useSearchParams — route vẫn tĩnh,
            chỉ khung viewer dựng ở client (nó vốn là canvas, không có chữ để SEO). */}
        <Suspense fallback={<div className="size-full bg-[#eef0f1] dark:bg-stage-atlas" />}>
          <HumanAtlas articles={articles} />
        </Suspense>
      </StageFrame>

      {SHOW_ATLAS_INTRO && (
      <div className="container-page py-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">{t("page.heading")}</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{t("page.intro", { total: TOTAL_PART_COUNT, pieces: PIECE_COUNT })}</p>
            {/* Viewer ở ngay trên cùng route, nên CTA là neo trong trang chứ không
                phải một route mới. Ai đọc tới đây là đã cuộn qua khung 3D. */}
            <Button asChild size="lg" className="mt-5 h-12 px-6 text-base max-sm:w-full">
              <a href="#atlas-viewer">
                {t("page.cta")}
                <ArrowRight aria-hidden />
              </a>
            </Button>

            <h3 className="mt-10 text-base font-semibold">{t("page.systemsHeading")}</h3>
            {/*
              Thẻ hệ: tên + số cấu trúc + một câu (đã duyệt riêng, `short`) + "Khám
              phá". Cả thẻ bấm được bằng mẫu "stretched link" — link thật ở tên
              hệ, `after:inset-0` phủ cả thẻ; khối "Mô tả đầy đủ" nằm trên lớp đó
              (z-10) nên vẫn mở được. Không lồng <details> trong <a>.
              Số, màu, thứ tự, icon đều từ `systems.ts` — chung với viewer.
            */}
            <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Bề mặt cơ thể không có thẻ (chủ sản phẩm bỏ, 2026-10-15) — da vẫn là
                  lớp ngoài của mô hình, bật/tắt ở bảng hệ trong viewer. */}
              {SYSTEM_ORDER.filter((id) => id !== "integumentary").map((id) => {
                const Icon = SYSTEM_ICON[id] ?? FALLBACK_ICON;
                const description = SYSTEM_DESCRIPTIONS[id];
                const cellModels = cellModelsForSystem(id);
                const pickText = (v: { vi: string; en: string }) => (locale === "vi" ? v.vi : v.en);
                return (
                  <li
                    key={id}
                    className="group relative flex flex-col rounded-xl border bg-card/60 p-4 transition-colors hover:border-foreground/25 hover:bg-card focus-within:ring-[3px] focus-within:ring-ring/50"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-foreground/[0.04]"
                      >
                        <Icon className="size-4.5" style={{ color: SYSTEM_COLORS[id] }} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold leading-snug">
                          <SystemCardLink
                            system={id}
                            href={`/human-atlas?system=${id}#atlas-viewer`}
                            className="outline-none after:absolute after:inset-0 after:rounded-xl"
                          >
                            {t(`systemNames.${id}`)}
                          </SystemCardLink>
                        </h4>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {t("page.systemCount", { count: SYSTEM_COUNTS[id] ?? 0 })}
                        </p>
                      </div>
                    </div>
                    {description?.short && (
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {pickText(description.short)}
                      </p>
                    )}
                    <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                      {description && (
                        <details className="relative z-10 text-sm">
                          <summary className="cursor-pointer py-2.5 text-xs text-muted-foreground hover:text-foreground">
                            {t("page.systemDetails")}
                          </summary>
                          <p className="mt-2 leading-relaxed text-muted-foreground">
                            {pickText(description.summary)}
                          </p>
                        </details>
                      )}
                      {/* pointer-events-none BẮT BUỘC: `translate` lúc rê chuột
                          tạo lớp vẽ riêng, nằm TRÊN `::after` của link — không có
                          dòng này, bấm đúng chữ "Khám phá" là bấm vào span trơn. */}
                      <span
                        aria-hidden
                        className="pointer-events-none ml-auto inline-flex items-center gap-1 text-sm font-medium text-accent transition-transform group-hover:translate-x-0.5"
                      >
                        {t("page.systemExplore")}
                        <ArrowRight className="size-4" />
                      </span>
                    </div>
                    {/* Cầu nối XUỐNG thang bậc (kiểm toán 2026-12-09 §3, Major #1):
                        hệ nào có mô hình tế bào trung thực ở hub vi mô thì hiện
                        hàng chip sang trang mô hình đó; hệ không có thì KHÔNG
                        hiện gì (bảng nối + lý do ở `system-cell-links.ts`, test
                        khoá vào registry mô hình). Hàng này phải `relative z-10`
                        như khối "Mô tả đầy đủ" để bấm được qua lớp ::after của
                        stretched link. */}
                    {cellModels.length > 0 && (
                      <div className="relative z-10 mt-3 border-t pt-3">
                        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                          {t("page.cellScaleLabel")}
                        </p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5">
                          {cellModels.map((model) => (
                            <li key={model.id}>
                              <Link
                                href={model.href ?? "/micro-world"}
                                className="max-lg:min-h-11 inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors hover:border-foreground/30 hover:bg-foreground/[0.04]"
                              >
                                <span
                                  aria-hidden
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ background: model.color }}
                                />
                                {locale === "vi" ? model.name : model.nameEn}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {/* Nguồn ngay dưới danh sách (docs/content-rules.md, "Provenance"):
                mọi mục OpenStax được dẫn, mỗi mục một link. Phần "trong mô hình
                này" kiểm trên chính dữ liệu BodyParts3D. */}
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {t("page.systemsSource", { source: ATLAS_PROVENANCE.descriptions.title })}{" "}
              {[...new Map(
                Object.values(SYSTEM_DESCRIPTIONS)
                  .flatMap((d) => d?.sources ?? [])
                  .map((s) => [s.url, s] as const),
              ).values()]
                .sort((a, b) => a.section.localeCompare(b.section, "en", { numeric: true }))
                .map((source, index) => (
                  <span key={source.url}>
                    {index > 0 && ", "}
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {sectionNumber(source.section)}
                    </a>
                  </span>
                ))}
              {" · "}
              {t("detail.reviewedBy")}
            </p>

            <p className="mt-8 text-sm text-muted-foreground">
              {t("page.linkHint")}{" "}
              <a
                href={`/${locale}/human-atlas?structure=heart`}
                className="font-mono text-xs text-accent underline-offset-4 hover:underline"
              >
                /{locale}/human-atlas?structure=heart
              </a>
            </p>
            <p className="mt-2 text-xs text-muted-foreground">{t("page.disclaimer")}</p>
          </div>

          <SourcesCard />
        </div>
      </div>
      )}

      {/* Cuối trang: thẻ hành trình thang bậc (trạm Cơ thể người).
          Trang này là full-screen viewer ở phần sân khấu, nên thẻ nằm
          ở khối nội dung tĩnh cuối trang (khối giới thiệu phía trên
          đang ẩn — xem `SHOW_ATLAS_INTRO`) chứ không chèn vào sân khấu 3D. Chế độ nhúng (?embed=1) tự ẩn
          nó theo quy tắc CSS `atlas-embed` sẵn có (mọi thứ trong #main
          ngoài #atlas-viewer đều ẩn). */}
      <div className="container-page pb-12">
        <JourneyCard current="human" />
      </div>
    </>
  );
}
