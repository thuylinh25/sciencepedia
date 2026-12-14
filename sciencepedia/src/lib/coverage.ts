/**
 * Logic thuần của báo cáo độ phủ nội dung (kiểm toán kiến trúc
 * 2026-12-14, P1-3). Script `scripts/coverage-report.ts` lo I/O — đọc
 * repo và (khi có `DATABASE_URL`) truy vấn chỉ-đọc — còn mọi phép tính
 * và dựng Markdown nằm ở đây để test được không cần CSDL.
 *
 * Vì sao cần báo cáo này: mọi quyết định nội dung trước đây dựa trên số
 * đo tháng 09–10/2026 ghi rải rác trong tài liệu (38/95 bài thiếu EN
 * ngày 2026-10-03…). Số trong tài liệu cũ đi lặng lẽ; báo cáo sinh từ
 * dữ liệu thì không.
 */

/** `pct(3, 4)` → `"75,0%"`. Mẫu số 0 → `"—"` (không bịa 0% hay 100%). */
export function pct(part: number, total: number): string {
  if (total <= 0) return "—";
  return `${((part / total) * 100).toFixed(1).replace(".", ",")}%`;
}

/** Đếm theo khoá, sắp giảm dần theo số lượng rồi theo tên cho ổn định. */
export function distribution<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): { key: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export type CategoryNode = {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
};

/**
 * Phân bố bài theo danh mục GỐC (lĩnh vực). Bài gán đúng một category
 * (có thể là category con); đi ngược `parentId` tới gốc. Category lạ
 * (không có trong danh sách) gom vào "(không rõ)" thay vì biến mất —
 * tổng các dòng phải bằng tổng bài, lệch là thấy ngay.
 */
export function distributionByRootCategory(
  categories: readonly CategoryNode[],
  articleCategoryIds: readonly string[],
): { slug: string; name: string; count: number }[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const rootOf = (id: string): CategoryNode | undefined => {
    let node = byId.get(id);
    const seen = new Set<string>();
    while (node?.parentId && !seen.has(node.id)) {
      seen.add(node.id);
      node = byId.get(node.parentId);
    }
    return node;
  };

  const counts = new Map<string, { slug: string; name: string; count: number }>();
  for (const categoryId of articleCategoryIds) {
    const root = rootOf(categoryId);
    const slug = root?.slug ?? "(không rõ)";
    const row = counts.get(slug) ?? { slug, name: root?.name ?? slug, count: 0 };
    row.count += 1;
    counts.set(slug, row);
  }
  return [...counts.values()].sort(
    (a, b) => b.count - a.count || a.slug.localeCompare(b.slug),
  );
}

/** Số liệu CSDL mà script đo được — mọi trường đều là số đếm thật. */
export type DbCoverage = {
  articlesByStatus: { key: string; count: number }[];
  published: {
    total: number;
    withEntity: number;
    factCheckPassed: number;
    passedWithReviewer: number;
    withContentEn: number;
    withTitleEn: number;
  };
  publishedByRootCategory: { slug: string; name: string; count: number }[];
  entitiesTotal: number;
  entitiesByType: { key: string; count: number }[];
  relationshipsByType: { key: string; count: number }[];
  glossaryTerms: {
    total: number;
    withEntity: number;
    withReviewer: number;
    withShortDefEn: number;
  };
};

export type StaticCoverage = {
  microModels: {
    total: number;
    live: number;
    soon: number;
    withArticleMatch: number;
    byGroup: { key: string; count: number }[];
  };
  cellTypes: number;
  tools: { total: number; byField: { key: string; count: number }[] };
  glossarySeed: {
    total: number;
    withTermEn: number;
    withShortDefEn: number;
    withFullDefEn: number;
    withSources: number;
    verdictPass: number;
    withUsedIn: number;
    byCategory: { key: string; count: number }[];
  };
  entityPlan: {
    entities: number;
    relationships: number;
    backlinks: number;
    unmatched: number;
    entitiesByType: { key: string; count: number }[];
    relationshipsByType: { key: string; count: number }[];
  };
};

function table(headers: string[], rows: string[][]): string {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
  return [head, sep, body].filter(Boolean).join("\n");
}

function distRows(
  rows: readonly { key: string; count: number }[],
  total: number,
): string[][] {
  return rows.map((r) => [r.key, String(r.count), pct(r.count, total)]);
}

/**
 * Dựng báo cáo Markdown. `db` là `null` khi không đo được CSDL —
 * `dbNote` nói rõ vì sao (thiếu DATABASE_URL / không kết nối được),
 * báo cáo không bao giờ điền số thay vào chỗ trống đó.
 */
export function renderCoverageReport(input: {
  generatedAt: string;
  static: StaticCoverage;
  db: DbCoverage | null;
  dbNote?: string;
}): string {
  const s = input.static;
  const lines: string[] = [
    `# Báo cáo độ phủ nội dung Sciencepedia`,
    ``,
    `Sinh lúc ${input.generatedAt} bằng \`npm run report:coverage\` ` +
      `(script chỉ đọc — xem \`docs/process/content-coverage-report.md\`).`,
    ``,
    `## CSDL (bài viết, entity, thuật ngữ đã seed)`,
    ``,
  ];

  if (!input.db) {
    lines.push(
      `**Không đo được CSDL trong lượt chạy này** — ${input.dbNote ?? "không rõ lý do"}. ` +
        `Các số dưới đây chỉ là phần tĩnh trong repo; không suy ra số bài/entity từ chúng.`,
      ``,
    );
  } else {
    const db = input.db;
    const p = db.published;
    lines.push(
      table(
        ["Trạng thái bài", "Số bài"],
        db.articlesByStatus.map((r) => [r.key, String(r.count)]),
      ),
      ``,
      `### Bài đã PUBLISHED (${p.total})`,
      ``,
      table(
        ["Chỉ số", "Số bài", "Tỉ lệ"],
        [
          ["Có entity (`entityId`)", String(p.withEntity), pct(p.withEntity, p.total)],
          ["Fact-check PASSED", String(p.factCheckPassed), pct(p.factCheckPassed, p.total)],
          [
            "PASSED + có người duyệt",
            String(p.passedWithReviewer),
            pct(p.passedWithReviewer, p.total),
          ],
          ["Có bản Anh (`contentEn`)", String(p.withContentEn), pct(p.withContentEn, p.total)],
          ["Có tiêu đề Anh (`titleEn`)", String(p.withTitleEn), pct(p.withTitleEn, p.total)],
        ],
      ),
      ``,
      `### Phân bố bài PUBLISHED theo lĩnh vực (danh mục gốc)`,
      ``,
      table(
        ["Lĩnh vực", "Số bài", "Tỉ lệ"],
        db.publishedByRootCategory.map((r) => [
          `${r.name} (\`${r.slug}\`)`,
          String(r.count),
          pct(r.count, p.total),
        ]),
      ),
      ``,
      `### Knowledge graph & thuật ngữ trong CSDL`,
      ``,
      `- Entity: **${db.entitiesTotal}**`,
      `- Quan hệ: **${db.relationshipsByType.reduce((n, r) => n + r.count, 0)}**`,
      `- Thuật ngữ: **${db.glossaryTerms.total}** ` +
        `(có entity ${db.glossaryTerms.withEntity} · có người duyệt ${db.glossaryTerms.withReviewer} · ` +
        `có định nghĩa Anh ${db.glossaryTerms.withShortDefEn})`,
      ``,
      table(["Loại entity", "Số lượng", "Tỉ lệ"], distRows(db.entitiesByType, db.entitiesTotal)),
      ``,
      table(
        ["Loại quan hệ", "Số lượng", "Tỉ lệ"],
        distRows(
          db.relationshipsByType,
          db.relationshipsByType.reduce((n, r) => n + r.count, 0),
        ),
      ),
      ``,
    );
  }

  const g = s.glossarySeed;
  const e = s.entityPlan;
  lines.push(
    `## Phần tĩnh trong repo (đo được không cần CSDL)`,
    ``,
    `### Mô hình & công cụ`,
    ``,
    `- Mô hình Thế giới vi mô: **${s.microModels.total}** ` +
      `(live ${s.microModels.live} · soon ${s.microModels.soon} · ` +
      `khai \`articleMatch\` ${s.microModels.withArticleMatch}/${s.microModels.total})`,
    `- Loại tế bào có dữ liệu chi tiết (\`cell-types.json\`): **${s.cellTypes}**`,
    `- Công cụ tương tác: **${s.tools.total}**`,
    ``,
    table(
      ["Nhóm mô hình vi mô", "Số mô hình", "Tỉ lệ"],
      distRows(s.microModels.byGroup, s.microModels.total),
    ),
    ``,
    table(
      ["Lĩnh vực công cụ", "Số công cụ", "Tỉ lệ"],
      distRows(s.tools.byField, s.tools.total),
    ),
    ``,
    `### Thuật ngữ (seed \`glossary.json\`)`,
    ``,
    table(
      ["Chỉ số", "Số mục", "Tỉ lệ"],
      [
        ["Tổng mục từ", String(g.total), "—"],
        ["Có tên Anh (`termEn`)", String(g.withTermEn), pct(g.withTermEn, g.total)],
        ["Có định nghĩa ngắn Anh", String(g.withShortDefEn), pct(g.withShortDefEn, g.total)],
        ["Có định nghĩa đầy đủ Anh", String(g.withFullDefEn), pct(g.withFullDefEn, g.total)],
        ["Có nguồn", String(g.withSources), pct(g.withSources, g.total)],
        ["Verdict PASS", String(g.verdictPass), pct(g.verdictPass, g.total)],
        ["Có `usedIn`", String(g.withUsedIn), pct(g.withUsedIn, g.total)],
      ],
    ),
    ``,
    table(["Nhãn ngành thuật ngữ", "Số mục", "Tỉ lệ"], distRows(g.byCategory, g.total)),
    ``,
    `### Kế hoạch entity (\`docs/content/entity-plan.json\`)`,
    ``,
    `- Entity trong kế hoạch: **${e.entities}** · quan hệ: **${e.relationships}** · ` +
      `backlink: **${e.backlinks}** · chưa khớp: **${e.unmatched}**`,
    ``,
    table(["Loại entity (kế hoạch)", "Số lượng", "Tỉ lệ"], distRows(e.entitiesByType, e.entities)),
    ``,
    table(
      ["Loại quan hệ (kế hoạch)", "Số lượng", "Tỉ lệ"],
      distRows(e.relationshipsByType, e.relationships),
    ),
    ``,
  );

  return lines.join("\n");
}
