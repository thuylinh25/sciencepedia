import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MICRO_MODELS } from "../src/lib/micro-world";
import {
  computePrereqGaps,
  renderPrereqGapReport,
  type GapEntity,
  type GapRelationship,
} from "../src/lib/prereq-gaps";

/**
 * Báo cáo lỗ hổng tiên quyết cho biên tập (kiểm toán kiến trúc
 * 2026-12-14, P3): entity/bài nào có tiên quyết chưa có bài, xếp thành
 * hàng đợi viết bài.
 *
 *   npm run report:prereq-gaps
 *   npm run report:prereq-gaps -- --out ../docs/reports/prereq-gaps-2026-12-14.md
 *   DATABASE_URL=... npm run report:prereq-gaps -- --db
 *
 * Mặc định CHỈ đọc repo (`docs/content/entity-plan*.json` + registry mô
 * hình vi mô): không nạp `.env`, không kết nối CSDL — chạy được từ bản
 * clone sạch và trong CI. Số ở chế độ này là số của kế hoạch tại ngày
 * `meta.generatedAt`, không phải số đo CSDL hiện tại; báo cáo nói rõ
 * điều đó ở đầu trang.
 *
 * `--db` là opt-in tường minh: đọc `DATABASE_URL` từ môi trường shell
 * (script cố ý không dùng `--env-file-if-exists=.env` như các script
 * ghi, để một lượt chạy báo cáo không lặng lẽ chạm CSDL production) và
 * chỉ chạy truy vấn đọc: entity + cạnh tiên quyết + bài PUBLISHED gắn
 * entity. Không một lệnh ghi nào.
 */

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..");

type EntityPlan = {
  meta?: { generatedAt?: string; existingEntities?: string[] };
  entities?: GapEntity[];
  relationships?: GapRelationship[];
};

function fromRepo(): {
  entities: GapEntity[];
  relationships: GapRelationship[];
  knownExisting: string[];
  sourceNote: string;
} {
  const entities: GapEntity[] = [];
  const relationships: GapRelationship[] = [];
  const knownExisting: string[] = [];
  const planDates: string[] = [];
  for (const file of [
    "docs/content/entity-plan.json",
    "docs/content/entity-plan-2026-09-25.json",
  ]) {
    const plan = JSON.parse(
      readFileSync(path.join(repoRoot, file), "utf8"),
    ) as EntityPlan;
    entities.push(...(plan.entities ?? []));
    relationships.push(...(plan.relationships ?? []));
    knownExisting.push(...(plan.meta?.existingEntities ?? []));
    if (plan.meta?.generatedAt) planDates.push(plan.meta.generatedAt);
  }
  return {
    entities,
    relationships,
    knownExisting,
    sourceNote:
      `Nguồn: kế hoạch entity trong repo (\`docs/content/entity-plan*.json\`` +
      `${planDates.length ? `, chụp ${planDates.join(" và ")}` : ""}) + registry mô hình vi mô. ` +
      `"Chưa có bài" = entity không khai \`articleSlug\` trong kế hoạch; bài viết sau ngày chụp ` +
      `không hiện ở đây. Muốn số đo CSDL hiện tại: chạy lại với \`--db\` (chỉ đọc).`,
  };
}

async function fromDb(): Promise<{
  entities: GapEntity[];
  relationships: GapRelationship[];
  knownExisting: string[];
  sourceNote: string;
}> {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "--db cần DATABASE_URL trong môi trường shell (script không tự nạp .env).",
    );
  }
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const [entities, relationships] = await Promise.all([
      prisma.entity.findMany({
        select: {
          slug: true,
          canonicalName: true,
          articles: {
            where: { status: "PUBLISHED" },
            select: { slug: true },
            take: 1,
          },
        },
        orderBy: { slug: "asc" },
      }),
      prisma.relationship.findMany({
        select: {
          relType: true,
          weight: true,
          note: true,
          fromEntity: { select: { slug: true } },
          toEntity: { select: { slug: true } },
        },
      }),
    ]);
    return {
      entities: entities.map((e) => ({
        slug: e.slug,
        canonicalName: e.canonicalName,
        articleSlug: e.articles[0]?.slug ?? null,
      })),
      relationships: relationships.map((r) => ({
        from: r.fromEntity.slug,
        to: r.toEntity.slug,
        relType: r.relType,
        weight: r.weight,
        why: r.note ?? undefined,
      })),
      knownExisting: [],
      sourceNote:
        "Nguồn: CSDL (truy vấn chỉ-đọc qua `--db`). \"Đã có bài\" = entity có ít nhất một bài PUBLISHED gắn vào.",
    };
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const outIndex = argv.indexOf("--out");
  const out = outIndex !== -1 ? argv[outIndex + 1] : undefined;
  const source = argv.includes("--db") ? await fromDb() : fromRepo();
  const report = computePrereqGaps({
    entities: source.entities,
    relationships: source.relationships,
    knownExisting: source.knownExisting,
    models: MICRO_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      entitySlug: m.entitySlug,
    })),
  });
  const markdown = renderPrereqGapReport(report, {
    generatedAt: new Date().toISOString().slice(0, 10),
    sourceNote: source.sourceNote,
  });
  if (out) {
    writeFileSync(path.resolve(process.cwd(), out), markdown);
    console.log(`Đã ghi ${out}`);
  } else {
    console.log(markdown);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
