import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { getPathname, Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { search } from "@/lib/search";
import { SITE_TOOLS } from "@/lib/site-tools";
import { matchDestinations, microModelDestinations } from "@/lib/search-destinations";
import { getAllCategories } from "@/server/queries";
import { getGlossaryTermTitles } from "@/server/glossary";
import { formatNumber } from "@/lib/utils";
import { parseArticleType, parseReadingBucket } from "@/lib/article-type";
import { escapeHtml } from "@/lib/highlight";
import { ArrowRight, BookOpen, Microscope } from "lucide-react";

import { SearchBar } from "@/components/search/search-bar";
import { SearchFilters } from "@/components/search/search-filters";
import { SearchDeadEnd } from "@/components/search/search-dead-end";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { PageShell } from "@/components/page-shell";

const PER_PAGE = 12;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "search" });

  return buildMetadata({
    title: t("title"),
    description: t("placeholder"),
    path: "/search",
    locale: locale as Locale,
    // Trang kết quả tìm kiếm không nên vào chỉ mục
    noindex: true,
  });
}

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    q?: string;
    category?: string;
    sort?: string;
    page?: string;
    type?: string;
    reading?: string;
  }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const sp = await searchParams;
  const query = (sp.q ?? "").trim();
  const requestedPage = Math.max(1, Number(sp.page) || 1);
  const sort =
    sp.sort === "newest" || sp.sort === "popular" ? sp.sort : "relevance";

  const loc = locale as Locale;
  const t = await getTranslations("search");
  const tArticle = await getTranslations("article");
  const categories = await getAllCategories();

  // `search()` tự chọn Meilisearch hoặc Postgres và không ném lỗi —
  // backend === "none" nghĩa là cả hai đều không dùng được.
  const runSearch = (target: number) =>
    search({
      query,
      categorySlug: sp.category,
      articleType: parseArticleType(sp.type),
      reading: parseReadingBucket(sp.reading),
      limit: PER_PAGE,
      offset: (target - 1) * PER_PAGE,
      sort,
      locale: loc,
    });

  let result =
    query.length >= 2
      ? await runSearch(requestedPage)
      : { hits: [], total: 0, backend: "postgres" as const };

  const totalPages = Math.max(1, Math.ceil(result.total / PER_PAGE));

  // Số kết quả thay đổi giữa hai lần tìm (bài mới đăng, bộ lọc đổi) có thể để
  // lại link trỏ tới trang không còn tồn tại — rơi về trang cuối thay vì rỗng.
  const page = Math.min(requestedPage, totalPages);
  if (page !== requestedPage && result.total > 0) {
    result = await runSearch(page);
  }

  const hits = result.hits;
  const total = result.total;
  const failed = result.backend === "none";

  /* Đích tĩnh (kiểm toán 2026-12-08, C3): công cụ + khái niệm thuật ngữ
     không nằm trong index bài viết, nên khớp tĩnh ngay tại đây từ registry
     và tiêu đề thuật ngữ — không index mới, không đổi hành vi phân trang
     của kết quả bài viết. Nhãn công cụ lấy ở CẢ hai ngôn ngữ để người đọc
     /en gõ tiếng Anh vẫn khớp thẻ tiếng Việt và ngược lại. */
  let destinations: {
    href: string;
    title: string;
    kind: "tool" | "model" | "glossary";
    icon?: (typeof SITE_TOOLS)[number]["icon"];
  }[] = [];
  if (query.length >= 2) {
    const [tNavVi, tNavEn, termTitles] = await Promise.all([
      getTranslations({ locale: "vi", namespace: "nav" }),
      getTranslations({ locale: "en", namespace: "nav" }),
      getGlossaryTermTitles(),
    ]);
    const toolMatches = matchDestinations(
      query,
      SITE_TOOLS.map((tool) => ({
        href: tool.href,
        titleVi: tNavVi(tool.navKey),
        titleEn: tNavEn(tool.navKey),
      })),
    );
    const iconByHref = new Map<string, (typeof SITE_TOOLS)[number]["icon"]>(
      SITE_TOOLS.map((tool) => [tool.href, tool.icon]),
    );
    /* Mô hình vi mô (kiểm toán kiến trúc 2026-12-14, P1-1): trước đây
       tìm kiếm mù cả 32 mô hình — gõ "tế bào"/"DNA"/"ribosome" không ra
       trang mô hình nào. Ứng viên suy ra từ MICRO_MODELS, khớp cả tên
       lẫn nhóm/kích thước/mô tả; trần 6 để không nuốt hết chỗ của
       thuật ngữ khi truy vấn rộng như "tế bào". */
    const modelMatches = matchDestinations(
      query,
      microModelDestinations(),
      Math.min(6, Math.max(0, 8 - toolMatches.length)),
    );
    const glossaryMatches = matchDestinations(
      query,
      termTitles.map((term) => ({
        href: `/glossary/${term.slug}`,
        titleVi: term.term,
        titleEn: term.termEn,
      })),
      Math.max(0, 8 - toolMatches.length - modelMatches.length),
    );
    destinations = [
      ...toolMatches.map((match) => ({
        href: match.href,
        title: loc === "en" ? (match.titleEn ?? match.titleVi) : match.titleVi,
        kind: "tool" as const,
        icon: iconByHref.get(match.href),
      })),
      ...modelMatches.map((match) => ({
        href: match.href,
        title: loc === "en" ? (match.titleEn ?? match.titleVi) : match.titleVi,
        kind: "model" as const,
        icon: Microscope,
      })),
      ...glossaryMatches.map((match) => ({
        href: match.href,
        title: loc === "en" ? (match.titleEn ?? match.titleVi) : match.titleVi,
        kind: "glossary" as const,
      })),
    ];
  }

  return (
    <PageShell>
      <h1 className="font-display text-4xl font-bold tracking-tight">
        {t("title")}
      </h1>

      <div className="mt-6 max-w-2xl">
        {/* localePrefix = "always": <form action> không được next-intl thêm
            tiền tố ngôn ngữ, phải sinh tường minh. */}
        <SearchBar
          action={getPathname({ href: "/search", locale: loc })}
          defaultValue={query}
        />
      </div>

      <SearchFilters
        categories={categories.map((c) => ({
          slug: c.slug,
          name: loc === "en" ? c.nameEn : c.name,
          count: c._count.articles,
        }))}
        className="mt-6"
      />

      <div className="mt-8">
        {destinations.length > 0 && (
          <section aria-label={t("destinationsTitle")} className="mb-10 max-w-3xl">
            <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {t("destinationsTitle")}
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {destinations.map((destination) => {
                const Icon = destination.icon ?? BookOpen;
                return (
                  <li key={destination.href}>
                    <Link
                      href={destination.href}
                      className="group flex items-center gap-3 rounded-xl border p-3.5 transition-colors hover:bg-muted/50"
                    >
                      <Icon
                        aria-hidden
                        className="size-5 shrink-0 text-muted-foreground"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-medium group-hover:text-primary-strong">
                          {destination.title}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {destination.kind === "tool"
                            ? t("destinationTool")
                            : destination.kind === "model"
                              ? t("destinationModel")
                              : t("destinationGlossary")}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden
                        className="ml-auto size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {query.length < 2 ? (
          // Màn hình chưa nhập gì cũng là một trạng thái rỗng, không phải một
          // dòng chữ trần: nó phải mời đi tiếp, giống hệt khi không có kết quả.
          <SearchDeadEnd
            title={t("startTyping")}
            hint={t("startTypingHint")}
            browseLabel={t("noResultsBrowse")}
            allLabel={t("noResultsAll")}
            categories={categories}
            locale={loc}
          />
        ) : failed ? (
          // Meilisearch chết khác hẳn "không có kết quả": nói đúng chuyện gì
          // đang xảy ra, đừng để người đọc tưởng kho rỗng.
          <SearchDeadEnd
            title={t("searchUnavailable")}
            hint={t("searchUnavailableHint")}
            browseLabel={t("noResultsBrowse")}
            allLabel={t("noResultsAll")}
            categories={categories}
            locale={loc}
          />
        ) : hits.length === 0 ? (
          // Có đích tĩnh khớp mà không có bài viết: đừng tuyên bố "không tìm
          // thấy kết quả nào" ngay dưới chính các kết quả vừa hiện — nói đúng
          // phần còn thiếu (bài viết) và chỉ lên nhóm đích ở trên.
          <SearchDeadEnd
            title={
              destinations.length > 0 ? t("noArticleResults") : t("noResults")
            }
            hint={
              destinations.length > 0
                ? t("noArticleResultsHint")
                : t("noResultsHint")
            }
            browseLabel={t("noResultsBrowse")}
            allLabel={t("noResultsAll")}
            categories={categories}
            locale={loc}
          />
        ) : (
          <>
            <p className="mb-6 text-sm text-muted-foreground">
              {t("resultsFor", { query })} ·{" "}
              {t("resultCount", { count: formatNumber(total, locale) })}
            </p>

            <ul className="search-highlight max-w-3xl divide-y rounded-2xl border">
              {hits.map((hit) => {
                // titleHtml/summaryHtml đã thoát HTML và chỉ còn thẻ <mark>.
                // Bản tiếng Anh chưa được highlight nên hiển thị văn bản thuần.
                const titleHtml =
                  loc === "en" && hit.titleEn
                    ? escapeHtml(hit.titleEn)
                    : hit.titleHtml;
                const summaryHtml =
                  loc === "en" && hit.summaryEn
                    ? escapeHtml(hit.summaryEn)
                    : hit.summaryHtml;
                const category =
                  loc === "en" ? hit.categoryNameEn : hit.categoryName;

                return (
                  <li key={hit.id}>
                    <Link
                      href={`/articles/${hit.slug}`}
                      className="group flex flex-col gap-2 p-5 transition-colors hover:bg-muted/50"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <Badge variant="soft">{category}</Badge>
                        {hit.otherLanguageOnly && (
                          <Badge
                            variant="outline"
                            title={t(
                              hit.matchedLocales.includes("en")
                                ? "onlyInEn"
                                : "onlyInVi",
                            )}
                          >
                            {hit.matchedLocales.includes("en") ? "EN" : "VI"}
                          </Badge>
                        )}
                        {/* `readingTime` là một con số phút. In trần ra thì
                            dòng meta đọc thành "7 · 1,2 N" — vô nghĩa. */}
                        <span className="text-xs text-muted-foreground">
                          {tArticle("readingTime", { minutes: hit.readingTime })}{" "}
                          ·{" "}
                          {tArticle("views", {
                            count: formatNumber(hit.views, locale),
                          })}
                        </span>
                      </span>

                      {/* Chuỗi đã được thoát HTML, chỉ giữ lại thẻ <mark> */}
                      <h2
                        className="font-display text-xl font-semibold group-hover:text-primary-strong"
                        dangerouslySetInnerHTML={{ __html: titleHtml }}
                      />
                      <p
                        className="line-clamp-2 text-sm text-muted-foreground"
                        dangerouslySetInnerHTML={{ __html: summaryHtml }}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <Pagination
              page={page}
              totalPages={totalPages}
              perPage={PER_PAGE}
              itemsOnPage={hits.length}
              basePath="/search"
              extraQuery={{
                q: query,
                category: sp.category,
                sort,
                type: sp.type,
                reading: sp.reading,
              }}
              className="mt-12"
            />
          </>
        )}
      </div>
    </PageShell>
  );
}
