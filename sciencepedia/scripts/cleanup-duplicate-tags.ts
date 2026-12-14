import { PrismaClient } from "@prisma/client";

import { DUPLICATE_CATEGORY_TAG_SLUGS } from "../src/lib/taxonomy-cleanup";

/**
 * Dọn thẻ trùng slug danh mục (kiểm toán kiến trúc 2026-12-14, P2-2).
 *
 *   npm run tags:cleanup              # in kế hoạch, KHÔNG ghi gì
 *   npm run tags:cleanup -- --write   # gỡ ArticleTag + xoá Tag trùng
 *
 * Bốn thẻ seed (`vat-ly`, `vu-tru-hoc`, `tien-hoa`, `co-the-nguoi`)
 * trùng slug của danh mục thật, tạo hai cửa vào song song cho cùng một
 * chủ đề. Seed không còn tạo chúng và tầng query đã lọc chúng khỏi mọi
 * danh sách thẻ hiển thị; script này là bước dọn CSDL còn lại, do chủ
 * kho chạy — mặc định chạy khô theo lệ của các script taxonomy khác.
 *
 * Chỉ xoá thẻ khi slug của nó THẬT SỰ trùng một danh mục đang tồn tại
 * trong CSDL (không tin danh sách ghim cứng một mình): danh mục đã bị
 * đổi tên/xoá thì thẻ cùng slug không còn là thẻ trùng nữa.
 * Bài viết không bị đụng tới ngoài hàng ArticleTag của thẻ trùng —
 * danh mục của bài giữ nguyên, nên không bài nào mất cửa vào chính.
 */
const prisma = new PrismaClient();

async function main() {
  const write = process.argv.includes("--write");

  const [tags, categories] = await Promise.all([
    prisma.tag.findMany({
      where: { slug: { in: [...DUPLICATE_CATEGORY_TAG_SLUGS] } },
      include: { _count: { select: { articles: true } } },
      orderBy: { slug: "asc" },
    }),
    prisma.category.findMany({
      where: { slug: { in: [...DUPLICATE_CATEGORY_TAG_SLUGS] } },
      select: { slug: true, name: true },
    }),
  ]);
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c.name]));

  console.log(write ? "=== THỰC THI ===" : "=== CHẠY KHÔ (thêm --write để ghi) ===");
  console.log();

  let removed = 0;
  for (const slug of DUPLICATE_CATEGORY_TAG_SLUGS) {
    const tag = tags.find((candidate) => candidate.slug === slug);
    if (!tag) {
      console.log(`  ${slug}: không có thẻ — đã sạch`);
      continue;
    }
    const categoryName = categoryBySlug.get(slug);
    if (!categoryName) {
      console.log(
        `  ${slug}: có thẻ (${tag._count.articles} bài) nhưng KHÔNG có danh mục trùng slug — giữ nguyên, không phải thẻ trùng nữa`,
      );
      continue;
    }
    console.log(
      `  ${slug}: thẻ "${tag.name}" (${tag._count.articles} bài) trùng danh mục "${categoryName}"`,
    );
    if (write) {
      await prisma.articleTag.deleteMany({ where: { tagId: tag.id } });
      await prisma.tag.delete({ where: { id: tag.id } });
      removed += 1;
      console.log("    đã gỡ gắn thẻ + xoá thẻ");
    } else {
      console.log("    sẽ gỡ gắn thẻ + xoá thẻ");
    }
  }

  console.log();
  if (write) {
    console.log(`Xong. Đã xoá ${removed} thẻ trùng.`);
    console.log("Chạy `npm run search:reindex` nếu Meilisearch đang bật.");
  } else {
    console.log("Chưa ghi gì. Thêm --write để thực thi.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
