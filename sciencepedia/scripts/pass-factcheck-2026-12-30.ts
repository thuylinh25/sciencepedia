import { PrismaClient } from "@prisma/client";

/**
 * Đặt factCheck = PASSED và ký lại byline duyệt cho bài Sarcopenia sau đính chính 30/12
 * (`scripts/apply-corrections-2026-12-30.ts`, phiếu docs/content/checks/2026-12-30/).
 *
 * Chạy TAY, do con người thực hiện, sau khi đã đọc bản đã sửa. Agent không chạy script này:
 * byline khẳng định một người/tổ chức đã soi bài (docs/content-rules.md, "Byline người duyệt").
 *
 * Idempotent.
 *
 *   npx tsx --env-file-if-exists=.env scripts/pass-factcheck-2026-12-30.ts
 */
const prisma = new PrismaClient();

const SLUGS = ["chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia"];

// Tài khoản tổ chức "Ban biên tập Sciencepedia" (ADMIN).
const REVIEWER_ID = "cmti8v05z0000k5ccfg55mget";

async function main() {
  const now = new Date();
  for (const slug of SLUGS) {
    const a = await prisma.article.update({
      where: { slug },
      data: { factCheck: "PASSED", reviewedById: REVIEWER_ID, reviewedAt: now },
      select: { slug: true, status: true },
    });
    console.log(`PASSED + byline duyệt: ${a.slug} (${a.status})`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
