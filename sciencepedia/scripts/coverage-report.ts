import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CELL_TYPES } from "../src/lib/cell/cell-types";
import {
  distribution,
  distributionByRootCategory,
  renderCoverageReport,
  type DbCoverage,
  type StaticCoverage,
} from "../src/lib/coverage";
import { MICRO_MODELS } from "../src/lib/micro-world";
import { SITE_TOOLS } from "../src/lib/site-tools";

/**
 * Báo cáo độ phủ nội dung — CHỈ ĐỌC (kiểm toán kiến trúc 2026-12-14, P1-3).
 *
 *   npm run report:coverage                 # in Markdown ra stdout
 *   npm run report:coverage -- --out ../docs/reports/coverage-2026-12-14.md
 *   npm run report:coverage -- --static     # bỏ qua CSDL dù có DATABASE_URL
 *   npm run report:coverage -- --require-db # không đo được CSDL thì thoát lỗi
 *
 * Hai phần độc lập:
 *
 * 1. **Tĩnh trong repo** — luôn chạy, không cần cấu hình: mô hình vi mô,
 *    công cụ, seed thuật ngữ, kế hoạch entity. Đây là phần chạy được từ
 *    một bản clone sạch và trong CI.
 * 2. **CSDL** — chỉ khi `DATABASE_URL` có mặt: tổng bài theo trạng thái,
 *    %entity / %PASSED / %EN của bài PUBLISHED, phân bố theo lĩnh vực
 *    (danh mục gốc), entity/quan hệ/thuật ngữ đã seed. Mọi truy vấn là
 *    count/groupBy/findMany chọn trường tối thiểu; không một lệnh ghi nào.
 *
 * Không đo được CSDL thì báo cáo NÓI RÕ điều đó và để trống phần ấy —
 * không điền số cũ trong tài liệu vào. Quy trình chạy định kỳ:
 * `docs/process/content-coverage-report.md`.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");
const appRoot = path.resolve(here, "..");

type GlossarySeedEntry = {
  termEn?: string;
  shortDefEn?: string;
  fullDefEn?: string;
  sources?: unknown[];
  verdict?: string;
  usedIn?: unknown[];
  category?: string;
};

type EntityPlan = {
  entities?: { entityType: string }[];
  relationships?: { relType: string }[];
  backlinks?: unknown[];
  unmatched?: unknown[];
};

function staticCoverage(): StaticCoverage {
  const glossary = JSON.parse(
    readFileSync(path.join(appRoot, "prisma/seed-data/glossary.json"), "utf8"),
  ) as GlossarySeedEntry[];
  const plan = JSON.parse(
    readFileSync(path.join(repoRoot, "docs/content/entity-plan.json"), "utf8"),
  ) as EntityPlan;

  const entities = plan.entities ?? [];
  const relationships = plan.relationships ?? [];

  return {
    microModels: {
      total: MICRO_MODELS.length,
      live: MICRO_MODELS.filter((m) => m.status === "live").length,
      soon: MICRO_MODELS.filter((m) => m.status === "soon").length,
      withArticleMatch: MICRO_MODELS.filter((m) => m.articleMatch).length,
      byGroup: distribution(MICRO_MODELS, (m) => m.group ?? "(thẻ mở đầu)"),
    },
    cellTypes: CELL_TYPES.length,
    tools: {
      total: SITE_TOOLS.length,
      byField: distribution(SITE_TOOLS, (t) => t.field),
    },
    glossarySeed: {
      total: glossary.length,
      withTermEn: glossary.filter((g) => g.termEn).length,
      withShortDefEn: glossary.filter((g) => g.shortDefEn).length,
      withFullDefEn: glossary.filter((g) => g.fullDefEn).length,
      withSources: glossary.filter((g) => (g.sources?.length ?? 0) > 0).length,
      verdictPass: glossary.filter((g) => g.verdict === "PASS").length,
      withUsedIn: glossary.filter((g) => (g.usedIn?.length ?? 0) > 0).length,
      byCategory: distribution(glossary, (g) => g.category ?? "(không nhãn)"),
    },
    entityPlan: {
      entities: entities.length,
      relationships: relationships.length,
      backlinks: plan.backlinks?.length ?? 0,
      unmatched: plan.unmatched?.length ?? 0,
      entitiesByType: distribution(entities, (e) => e.entityType),
      relationshipsByType: distribution(relationships, (r) => r.relType),
    },
  };
}

/**
 * Phần CSDL. `@prisma/client` nạp động để lượt chạy tĩnh không cần
 * client đã generate. Chỉ count/groupBy/findMany — tính chỉ-đọc là
 * điều kiện để script được chạy định kỳ không cần hỏi.
 */
async function dbCoverage(): Promise<DbCoverage> {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const published = { status: "PUBLISHED" as const };
    const nonEmpty = (field: "contentEn" | "titleEn" | "shortDefEn") => ({
      AND: [{ [field]: { not: null } }, { [field]: { not: "" } }],
    });

    const [
      byStatus,
      total,
      withEntity,
      factCheckPassed,
      passedWithReviewer,
      withContentEn,
      withTitleEn,
      categories,
      publishedCategoryIds,
      entitiesTotal,
      entitiesByType,
      relationshipsByType,
      glossaryTotal,
      glossaryWithEntity,
      glossaryWithReviewer,
      glossaryWithShortDefEn,
    ] = await Promise.all([
      prisma.article.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.article.count({ where: published }),
      prisma.article.count({ where: { ...published, entityId: { not: null } } }),
      prisma.article.count({ where: { ...published, factCheck: "PASSED" } }),
      prisma.article.count({
        where: { ...published, factCheck: "PASSED", reviewedById: { not: null } },
      }),
      prisma.article.count({ where: { ...published, ...nonEmpty("contentEn") } }),
      prisma.article.count({ where: { ...published, ...nonEmpty("titleEn") } }),
      prisma.category.findMany({
        select: { id: true, slug: true, name: true, parentId: true },
      }),
      prisma.article.findMany({
        where: published,
        select: { categoryId: true },
      }),
      prisma.entity.count(),
      prisma.entity.groupBy({ by: ["entityType"], _count: { _all: true } }),
      prisma.relationship.groupBy({ by: ["relType"], _count: { _all: true } }),
      prisma.glossaryTerm.count(),
      prisma.glossaryTerm.count({ where: { entityId: { not: null } } }),
      prisma.glossaryTerm.count({ where: { reviewedById: { not: null } } }),
      prisma.glossaryTerm.count({ where: nonEmpty("shortDefEn") }),
    ]);

    const groupRows = <K extends string>(
      rows: readonly ({ _count: { _all: number } } & Record<K, string>)[],
      key: K,
    ) =>
      rows
        .map((r) => ({ key: r[key], count: r._count._all }))
        .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

    return {
      articlesByStatus: groupRows(byStatus, "status"),
      published: {
        total,
        withEntity,
        factCheckPassed,
        passedWithReviewer,
        withContentEn,
        withTitleEn,
      },
      publishedByRootCategory: distributionByRootCategory(
        categories,
        publishedCategoryIds.map((a) => a.categoryId),
      ),
      entitiesTotal,
      entitiesByType: groupRows(entitiesByType, "entityType"),
      relationshipsByType: groupRows(relationshipsByType, "relType"),
      glossaryTerms: {
        total: glossaryTotal,
        withEntity: glossaryWithEntity,
        withReviewer: glossaryWithReviewer,
        withShortDefEn: glossaryWithShortDefEn,
      },
    };
  } finally {
    await prisma.$disconnect();
  }
}

function flagValue(argv: string[], name: string): string | undefined {
  const index = argv.indexOf(`--${name}`);
  if (index !== -1 && argv[index + 1] && !argv[index + 1].startsWith("--")) {
    return argv[index + 1];
  }
  return argv
    .find((a) => a.startsWith(`--${name}=`))
    ?.split("=")
    .slice(1)
    .join("=");
}

async function main() {
  const argv = process.argv.slice(2);
  const out = flagValue(argv, "out");
  const requireDb = argv.includes("--require-db");

  let db: DbCoverage | null = null;
  let dbNote: string | undefined;
  if (argv.includes("--static")) {
    dbNote = "lượt chạy này dùng `--static`";
  } else if (!process.env.DATABASE_URL) {
    dbNote = "thiếu `DATABASE_URL` trong môi trường";
  } else {
    try {
      db = await dbCoverage();
    } catch (error) {
      // Chỉ nêu loại lỗi, không in chuỗi kết nối hay thông tin đăng nhập.
      const name = error instanceof Error ? error.name : "UnknownError";
      dbNote = `có \`DATABASE_URL\` nhưng truy vấn thất bại (${name}) — CSDL không tới được từ môi trường này`;
    }
  }
  if (!db && requireDb) {
    console.error(`Không đo được CSDL: ${dbNote}.`);
    process.exitCode = 1;
    return;
  }

  const report = renderCoverageReport({
    generatedAt: new Date().toISOString().slice(0, 10),
    static: staticCoverage(),
    db,
    dbNote,
  });

  if (out) {
    const target = path.resolve(process.cwd(), out);
    writeFileSync(target, report.endsWith("\n") ? report : `${report}\n`);
    console.log(`Đã ghi ${target}${db ? "" : " (chỉ phần tĩnh — không đo được CSDL)"}`);
  } else {
    console.log(report);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
