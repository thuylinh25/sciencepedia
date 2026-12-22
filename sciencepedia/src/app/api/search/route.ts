import type { NextRequest } from "next/server";

import { search } from "@/lib/search";
import { parseArticleType, parseReadingBucket } from "@/lib/article-type";
import { rateLimit } from "@/lib/rate-limit";
import { matchDestinations } from "@/lib/search-destinations";
import { getGlossaryTermTitles } from "@/server/glossary";

export const runtime = "nodejs";

/** Tìm kiếm toàn văn — dùng bởi ô tìm ở header và trang /search. */
export async function GET(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`search:${ip}`, { limit: 120, windowMs: 60_000 }).ok) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").trim();

  if (query.length < 2) {
    return Response.json({ hits: [], total: 0, glossary: [] });
  }

  const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 10));
  const page = Math.max(1, Number(params.get("page")) || 1);
  const sortParam = params.get("sort");
  const sort =
    sortParam === "newest" || sortParam === "popular" ? sortParam : "relevance";

  const localeParam = params.get("locale");
  /* IA-09 (audit UX 2026-12-15): bảng lệnh ⌘K trước đây thiếu thuật ngữ
     mà trang /search có — gõ tên khái niệm trong palette tưởng site
     không có. Khớp tiêu đề thuật ngữ ngay tại API này (cùng
     matchDestinations + getGlossaryTermTitles như trang /search) để
     palette không phải tải danh sách thuật ngữ về client. */
  const glossaryPromise = getGlossaryTermTitles().then((titles) =>
    matchDestinations(
      query,
      titles.map((term) => ({
        href: `/glossary/${term.slug}`,
        titleVi: term.term,
        titleEn: term.termEn,
      })),
      4,
    ).map((match) => ({
      slug: match.href.replace("/glossary/", ""),
      titleVi: match.titleVi,
      titleEn: match.titleEn ?? null,
    })),
  );
  const result = await search({
    query,
    categorySlug: params.get("category") ?? undefined,
    articleType: parseArticleType(params.get("type")),
    reading: parseReadingBucket(params.get("reading")),
    limit,
    offset: (page - 1) * limit,
    sort,
    // M3: hộp tìm nhanh truyền ngôn ngữ đang xem để hit chỉ khớp ở ngôn
    // ngữ còn lại được gắn chip thay vì trộn thầm. Thiếu param = hành vi cũ.
    locale: localeParam === "en" || localeParam === "vi" ? localeParam : undefined,
  });

  const glossary = await glossaryPromise.catch(() => []);

  if (result.backend === "none" && glossary.length === 0) {
    return Response.json({ error: "SEARCH_UNAVAILABLE" }, { status: 503 });
  }

  return Response.json(
    {
      hits: result.hits,
      total: result.total,
      page,
      backend: result.backend,
      glossary,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
      },
    },
  );
}
