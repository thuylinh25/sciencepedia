"use server";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/rbac";
import { intakeCover } from "@/lib/cover-intake";
import { fillCoverAlt } from "@/server/cover-alt";
import {
  articleSchema,
  type ArticleInput,
  type ArticleSourceInput,
} from "@/lib/validations";
import { internalLinkSlugs, publishGateBlocks } from "@/lib/publish-gate";
import {
  buildRevisionSnapshot,
  snapshotChanged,
} from "@/lib/revision-snapshot";
import { reviewAfterSave } from "@/lib/review-stamp";
import { readingTime, slugify } from "@/lib/utils";
import { parseSketchfabId } from "@/lib/sketchfab";
import { removeArticle, syncArticle } from "@/lib/meili";
import { revalidateArticles } from "@/server/revalidate-articles";
import type { ActionResult } from "@/server/actions/types";

/* Cổng xuất bản (kiểm toán kiến trúc 2026-12-14, P0-1 — đảo quyết định
   2026-09-25 "form quản trị KHÔNG đi qua khoá", xem docs/architecture.md):
   mọi lượt CHUYỂN sang PUBLISHED ở đây — tạo mới thẳng PUBLISHED, sửa từ
   DRAFT/REVIEW/ARCHIVED lên PUBLISHED, nút bật nhanh — phải qua
   `publishGateBlocks` (cùng luật CHẶN với `scripts/check-publish.ts`).

   Ngoại lệ duy nhất, có chủ ý: sửa một bài ĐÃ PUBLISHED và giữ nguyên
   PUBLISHED thì không gate lại. Đó không phải đường bypass mới (bài đã ở
   trên trang từ trước P0-1, hoặc đã qua gate lúc chuyển trạng thái), và
   gate lại sẽ bắt biên tập viên gỡ bài đang sống xuống mới sửa được lỗi
   chính tả. Form nay có đủ trường entity/nguồn/reviewer để đưa bài cũ về
   chuẩn dần; `npm run publish:check` vẫn rà toàn kho và báo CHẶN ở bài
   chưa đạt — đừng nới gate cho xanh. */

/** Quan hệ cần có để đẩy một bài viết lên Meilisearch. */
const syncInclude = {
  category: { select: { slug: true, name: true, nameEn: true } },
  tags: { select: { tag: { select: { slug: true, name: true, nameEn: true } } } },
} satisfies Prisma.ArticleInclude;

function toFailure(error: unknown): ActionResult<never> {
  if (error instanceof AuthError) {
    return { ok: false, error: error.code };
  }
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    return {
      ok: false,
      error: "SLUG_TAKEN",
      fieldErrors: { slug: ["Slug này đã được dùng cho bài viết khác"] },
    };
  }
  console.error("[articles]", error);
  return { ok: false, error: "SERVER_ERROR" };
}

/** Chuẩn hoá dữ liệu form: sinh slug nếu trống, tính lại thời gian đọc. */
function normalise(input: ArticleInput) {
  const slug = input.slug?.trim() || slugify(input.title);
  return {
    slug,
    title: input.title.trim(),
    titleEn: input.titleEn?.trim() || null,
    summary: input.summary.trim(),
    summaryEn: input.summaryEn?.trim() || null,
    content: input.content,
    contentEn: input.contentEn?.trim() || null,
    coverImage: input.coverImage?.trim() || null,
    coverImageCredit: input.coverImageCredit?.trim() || null,
    coverImageCreditEn: input.coverImageCreditEn?.trim() || null,
    coverImageAlt: input.coverImageAlt?.trim() || null,
    coverImageAltEn: input.coverImageAltEn?.trim() || null,
    sketchfabModelId: parseSketchfabId(input.sketchfabModelId),
    categoryId: input.categoryId,
    entityId: input.entityId?.trim() || null,
    reviewedById: input.reviewedById?.trim() || null,
    factCheck: input.factCheck ?? "PENDING",
    status: input.status,
    articleType: input.articleType ?? "CONCEPT",
    featured: input.featured,
    readingTime: readingTime(input.content),
    seoTitle: input.seoTitle?.trim() || null,
    seoDescription: input.seoDescription?.trim() || null,
    seoKeywords: input.seoKeywords?.trim() || null,
  };
}

/** Nguồn từ form về dạng ghi CSDL; `retractedAt` không bao giờ lấy từ form. */
function normaliseSource(source: ArticleSourceInput) {
  return {
    title: source.title.trim(),
    url: source.url?.trim() || null,
    publisher: source.publisher?.trim() || null,
    year: source.year ? Number(source.year) : null,
    tier: Number(source.tier),
    doi: source.doi?.trim() || null,
  };
}

type GateCandidate = {
  slug: string;
  content: string;
  contentEn: string | null;
  coverImage: string | null;
  entityId: string | null;
  factCheck: string;
  reviewedById: string | null;
  sources: { title: string; tier: number; retractedAt: Date | null }[];
};

/**
 * Chạy cổng xuất bản với ngữ cảnh kho thật: slug đã publish (link ra có
 * resolve không) và link vào từ bài đã publish. `excludeId` là chính bài
 * đang xét khi nó đã nằm trong kho publish.
 */
async function gateBlocks(
  candidate: GateCandidate,
  excludeId?: string,
): Promise<string[]> {
  const corpus = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { slug: true, content: true },
  });
  const inboundCount = corpus.filter((other) =>
    internalLinkSlugs(other.content, other.slug).includes(candidate.slug),
  ).length;

  return publishGateBlocks({
    ...candidate,
    publishedSlugs: new Set(corpus.map((a) => a.slug)),
    inboundCount,
  });
}

function gateFailure(blocks: string[]): ActionResult<never> {
  return {
    ok: false,
    error: `Chưa qua cổng xuất bản: ${blocks.join("; ")}`,
    fieldErrors: { status: blocks },
  };
}

/** Entity/reviewer gửi lên phải tồn tại; reviewer phải là EDITOR/ADMIN. */
async function validateGateRefs(data: {
  entityId: string | null;
  reviewedById: string | null;
}): Promise<ActionResult<never> | null> {
  if (data.entityId) {
    const entity = await prisma.entity.findUnique({
      where: { id: data.entityId },
      select: { id: true },
    });
    if (!entity) {
      return {
        ok: false,
        error: "INVALID_INPUT",
        fieldErrors: { entityId: ["Entity không tồn tại"] },
      };
    }
  }
  if (data.reviewedById) {
    const reviewer = await prisma.user.findUnique({
      where: { id: data.reviewedById },
      select: { role: true },
    });
    if (!reviewer || reviewer.role === "USER") {
      return {
        ok: false,
        error: "INVALID_INPUT",
        fieldErrors: {
          reviewedById: ["Người duyệt phải là tài khoản EDITOR hoặc ADMIN"],
        },
      };
    }
  }
  return null;
}

export async function createArticle(
  raw: ArticleInput,
): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const user = await requireRole("EDITOR");

    const parsed = articleSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: "INVALID_INPUT",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<
          string,
          string[]
        >,
      };
    }

    const base = normalise(parsed.data);
    const refFailure = await validateGateRefs(base);
    if (refFailure) return refFailure;

    const sources = (parsed.data.sources ?? []).map(normaliseSource);
    if (base.status === "PUBLISHED") {
      const blocks = await gateBlocks({
        ...base,
        sources: sources.map((s) => ({ ...s, retractedAt: null })),
      });
      if (blocks.length > 0) return gateFailure(blocks);
    }

    /* Dán URL ảnh ngoài thì kéo về R2 ngay trong lượt lưu — xem
       `src/lib/cover-intake.ts`. Hỏng thì vẫn lưu, chỉ là bìa còn trỏ ra
       ngoài cho tới lượt `covers:mirror` kế tiếp. */
    const intaken = await intakeCover(base, {
      prefix: "articles",
      name: base.slug,
    });
    /* Ô alt còn trống thì nhờ mô hình nhìn ảnh mà điền — SAU `intakeCover`, để
       tả bản đã nằm trên R2. Hỏng thì vẫn lưu với ô trống. */
    const data = await fillCoverAlt(intaken, { submittedCover: base.coverImage });

    const article = await prisma.article.create({
      data: {
        ...data,
        authorId: user.id,
        publishedAt: data.status === "PUBLISHED" ? new Date() : null,
        reviewedAt: data.reviewedById ? new Date() : null,
        sources: { create: sources },
        tags: {
          create: parsed.data.tagIds.map((tagId) => ({ tagId })),
        },
        revisions: {
          // Chụp đủ song ngữ + nguồn ngay từ bản đầu (P3) — xem
          // src/lib/revision-snapshot.ts.
          create: {
            ...buildRevisionSnapshot(
              data,
              sources.map((source) => ({
                ...source,
                accessedAt: null,
                retractedAt: null,
              })),
            ),
            note: "Tạo mới",
            editorId: user.id,
          },
        },
      },
      include: syncInclude,
    });

    await syncArticle(article);
    revalidateArticles([article.slug]);

    return { ok: true, data: { id: article.id, slug: article.slug } };
  } catch (error) {
    return toFailure(error);
  }
}

/**
 * `stampCleared` báo cho form biết lượt lưu này vừa gỡ dấu duyệt, để nó nói ra
 * thay vì để biên tập viên tình cờ phát hiện trên trang.
 */
export async function updateArticle(
  id: string,
  raw: ArticleInput,
): Promise<ActionResult<{ id: string; slug: string; stampCleared: boolean }>> {
  try {
    const user = await requireRole("EDITOR");

    const parsed = articleSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        error: "INVALID_INPUT",
        fieldErrors: parsed.error.flatten().fieldErrors as Record<
          string,
          string[]
        >,
      };
    }

    const existing = await prisma.article.findUnique({
      where: { id },
      select: {
        slug: true,
        status: true,
        publishedAt: true,
        title: true,
        titleEn: true,
        summary: true,
        summaryEn: true,
        content: true,
        contentEn: true,
        coverImage: true,
        coverImageAlt: true,
        coverImageAltEn: true,
        entityId: true,
        reviewedById: true,
        reviewedAt: true,
        factCheck: true,
        sources: {
          select: {
            id: true,
            title: true,
            url: true,
            publisher: true,
            year: true,
            tier: true,
            doi: true,
            accessedAt: true,
            retractedAt: true,
          },
        },
      },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    const base = normalise(parsed.data);
    /* Khách API cũ không gửi các trường gate: giữ nguyên giá trị trong CSDL
       thay vì lặng lẽ xoá entity/reviewer/factCheck/nguồn của bài. Form
       luôn gửi đủ (chuỗi rỗng = xoá có chủ ý). */
    if (parsed.data.entityId === undefined) base.entityId = existing.entityId;
    if (parsed.data.reviewedById === undefined) {
      base.reviewedById = existing.reviewedById;
    }
    if (parsed.data.factCheck === undefined) base.factCheck = existing.factCheck;

    const refFailure = await validateGateRefs(base);
    if (refFailure) return refFailure;

    /* Thân bài đổi thì gỡ dấu duyệt — `src/lib/review-stamp.ts`. Đặt TRƯỚC
       cổng xuất bản để cổng xét đúng trạng thái sắp ghi, không phải dấu cũ
       form gửi lại. */
    const review = reviewAfterSave(existing, base);
    base.reviewedById = review.reviewedById;
    base.factCheck = review.factCheck;

    /* Nguồn gửi lên: hàng có `id` thuộc bài này thì cập nhật tại chỗ (giữ
       retractedAt/accessedAt), id lạ bị coi là hàng mới — không bao giờ
       chạm nguồn của bài khác. Không gửi `sources` = giữ nguyên. */
    const existingSourceById = new Map(existing.sources.map((s) => [s.id, s]));
    const submittedSources = parsed.data.sources?.map((source) => ({
      id:
        source.id && existingSourceById.has(source.id) ? source.id : undefined,
      data: normaliseSource(source),
      retractedAt:
        source.id && existingSourceById.has(source.id)
          ? existingSourceById.get(source.id)!.retractedAt
          : null,
      accessedAt:
        source.id && existingSourceById.has(source.id)
          ? existingSourceById.get(source.id)!.accessedAt
          : null,
    }));

    // Gate chỉ khi CHUYỂN sang PUBLISHED — xem chú thích đầu file.
    if (base.status === "PUBLISHED" && existing.status !== "PUBLISHED") {
      const blocks = await gateBlocks(
        {
          ...base,
          sources: submittedSources
            ? submittedSources.map((s) => ({ ...s.data, retractedAt: s.retractedAt }))
            : existing.sources,
        },
        id,
      );
      // Form còn hiện PASSED + người duyệt; không nói lý do thì lỗi khó hiểu.
      if (review.cleared) {
        blocks.unshift(
          "thân bài vừa đổi nên dấu duyệt cũ hết hiệu lực — lưu bản nháp trước, " +
            "đọc lại rồi chọn người duyệt và PASSED",
        );
      }
      if (blocks.length > 0) return gateFailure(blocks);
    }

    /* Dán URL ảnh ngoài thì kéo về R2 ngay trong lượt lưu — xem
       `src/lib/cover-intake.ts`. Hỏng thì vẫn lưu, chỉ là bìa còn trỏ ra
       ngoài cho tới lượt `covers:mirror` kế tiếp. */

    const intaken = await intakeCover(base, {
      prefix: "articles",
      name: base.slug,
    });
    /* Điền ô alt trống; ảnh bìa đổi mà alt gửi lên còn là alt cũ trong CSDL
       thì alt ấy tả ảnh cũ — tạo lại. Quy tắc: `altFieldsToFill`. */
    const data = await fillCoverAlt(intaken, {
      submittedCover: base.coverImage,
      previous: existing,
    });

    // Chỉ đặt publishedAt lần đầu xuất bản — giữ nguyên ở các lần sửa sau
    const publishedAt =
      data.status === "PUBLISHED"
        ? (existing.publishedAt ?? new Date())
        : existing.publishedAt;

    /* Dấu duyệt: đổi người duyệt (hoặc lần đầu có người duyệt) thì đóng dấu
       thời điểm lượt lưu này — đó là lời chứng của biên tập viên đang đăng
       nhập. Giữ nguyên người duyệt cũ thì giữ nguyên reviewedAt cũ; xoá
       người duyệt thì xoá cả dấu. */
    const reviewedAt = !data.reviewedById
      ? null
      : data.reviewedById === existing.reviewedById && existing.reviewedAt
        ? existing.reviewedAt
        : new Date();

    /* Ảnh chụp phiên bản đầy đủ (P3): trường song ngữ sắp ghi + tập
       nguồn sắp ghi (gửi lên thì lấy bản gửi kèm retractedAt/accessedAt
       giữ nguyên của hàng cũ, không gửi thì giữ nguyên tập hiện có).
       Chỉ chụp khi thật sự có gì đổi — xem snapshotChanged. */
    const nextSnapshot = buildRevisionSnapshot(
      data,
      submittedSources
        ? submittedSources.map((s) => ({
            ...s.data,
            accessedAt: s.accessedAt,
            retractedAt: s.retractedAt,
          }))
        : existing.sources,
    );
    const revisionNeeded = snapshotChanged(
      buildRevisionSnapshot(existing, existing.sources),
      nextSnapshot,
    );

    const article = await prisma.article.update({
      where: { id },
      data: {
        ...data,
        publishedAt,
        reviewedAt,
        ...(submittedSources
          ? {
              sources: {
                deleteMany: {
                  id: {
                    notIn: submittedSources
                      .map((s) => s.id)
                      .filter((sid): sid is string => Boolean(sid)),
                  },
                },
                update: submittedSources
                  .filter((s) => s.id)
                  .map((s) => ({ where: { id: s.id! }, data: s.data })),
                create: submittedSources
                  .filter((s) => !s.id)
                  .map((s) => s.data),
              },
            }
          : {}),
        tags: {
          deleteMany: {},
          create: parsed.data.tagIds.map((tagId) => ({ tagId })),
        },
        // Chỉ lưu bản sửa khi trường song ngữ hoặc nguồn thực sự thay đổi
        ...(revisionNeeded
          ? {
              revisions: {
                create: { ...nextSnapshot, editorId: user.id },
              },
            }
          : {}),
      },
      include: syncInclude,
    });

    await syncArticle(article);
    revalidateArticles([article.slug, existing.slug]);

    return {
      ok: true,
      data: { id: article.id, slug: article.slug, stampCleared: review.cleared },
    };
  } catch (error) {
    return toFailure(error);
  }
}

export async function deleteArticle(id: string): Promise<ActionResult> {
  try {
    await requireRole("ADMIN");

    const article = await prisma.article.delete({
      where: { id },
      select: { id: true, slug: true },
    });

    await removeArticle(article.id);
    revalidateArticles([article.slug]);

    return { ok: true, data: undefined };
  } catch (error) {
    return toFailure(error);
  }
}

/** Bật/tắt xuất bản nhanh từ bảng danh sách. */
export async function toggleArticleStatus(
  id: string,
): Promise<ActionResult<{ status: string }>> {
  try {
    await requireRole("EDITOR");

    const current = await prisma.article.findUnique({
      where: { id },
      select: {
        slug: true,
        status: true,
        publishedAt: true,
        content: true,
        contentEn: true,
        coverImage: true,
        entityId: true,
        factCheck: true,
        reviewedById: true,
        sources: { select: { title: true, tier: true, retractedAt: true } },
      },
    });
    if (!current) return { ok: false, error: "NOT_FOUND" };

    const nextStatus = current.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";

    // Bật nhanh cũng là chuyển sang PUBLISHED: qua cùng cổng (P0-1).
    if (nextStatus === "PUBLISHED") {
      const blocks = await gateBlocks(current, id);
      if (blocks.length > 0) return gateFailure(blocks);
    }

    const article = await prisma.article.update({
      where: { id },
      data: {
        status: nextStatus,
        publishedAt:
          nextStatus === "PUBLISHED"
            ? (current.publishedAt ?? new Date())
            : current.publishedAt,
      },
      include: syncInclude,
    });

    await syncArticle(article);
    revalidateArticles([article.slug]);

    return { ok: true, data: { status: nextStatus } };
  } catch (error) {
    return toFailure(error);
  }
}
