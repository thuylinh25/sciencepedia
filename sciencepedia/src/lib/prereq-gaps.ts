/**
 * Logic thuần của báo cáo lỗ hổng tiên quyết (kiểm toán kiến trúc
 * 2026-12-14, P3). Script `scripts/prereq-gap-report.ts` lo I/O — đọc
 * kế hoạch entity trong repo và (chỉ khi được yêu cầu thẳng bằng
 * `--db`) truy vấn chỉ-đọc — còn phép tính và dựng Markdown nằm ở đây
 * để test được không cần CSDL, cùng mẫu với `coverage.ts` (P1-3).
 *
 * Câu hỏi biên tập mà báo cáo trả lời: bài nào đang đứng trên một khái
 * niệm tiên quyết chưa có bài riêng, và viết bài nào trước thì gỡ được
 * nhiều chỗ dựa nhất? Đó là hàng đợi viết bài suy từ graph, thay vì
 * cảm tính.
 *
 * Giới hạn phải nói thẳng trong báo cáo: ở chế độ repo, "chưa có bài"
 * nghĩa là entity trong kế hoạch không khai `articleSlug` — kế hoạch
 * chụp tại ngày ghi trong `meta.generatedAt`, bài viết sau ngày đó
 * không tự hiện vào đây. Chế độ `--db` mới là số đo hiện tại.
 */

export type GapEntity = {
  slug: string;
  canonicalName: string;
  /** Slug bài trình bày entity này; null/vắng = chưa có bài theo nguồn. */
  articleSlug?: string | null;
};

export type GapRelationship = {
  from: string;
  to: string;
  relType: string;
  weight?: number;
  why?: string;
};

export type GapModel = {
  id: string;
  name: string;
  entitySlug?: string;
};

export type PrereqGap = {
  slug: string;
  canonicalName: string;
  /** Các entity coi khái niệm này là tiên quyết, theo slug. */
  blocks: string[];
  /** Trong số đó, bao nhiêu entity đã có bài (đang dựa vào chỗ trống). */
  blocksWithArticle: number;
  /** Tổng trọng số các cạnh tiên quyết — tie-break khi số lượng bằng nhau. */
  weightSum: number;
};

export type PrereqGapReport = {
  entityCount: number;
  prereqEdgeCount: number;
  withArticle: number;
  withoutArticle: GapEntity[];
  /** Tiên quyết chưa có bài, xếp theo mức chặn giảm dần. */
  gaps: PrereqGap[];
  /** Entity đã có bài nhưng ít nhất một tiên quyết trực tiếp chưa có bài. */
  articlesOnMissingPrereq: { slug: string; missingPrereqs: string[] }[];
  /** Đầu mút quan hệ không nằm trong tập entity đã biết. */
  undefinedRefs: string[];
  modelsWithoutEntity: GapModel[];
  modelCount: number;
};

export function computePrereqGaps(input: {
  entities: readonly GapEntity[];
  relationships: readonly GapRelationship[];
  models: readonly GapModel[];
  /**
   * Slug entity đã tồn tại ngoài kế hoạch (vd `meta.existingEntities`
   * trong entity-plan: đã có trong CSDL nên không nằm trong mảng
   * `entities`). Chúng không phải lỗ hổng và không phải tham chiếu lạ.
   */
  knownExisting?: readonly string[];
}): PrereqGapReport {
  const bySlug = new Map(input.entities.map((e) => [e.slug, e]));
  const knownExisting = new Set(input.knownExisting ?? []);
  const prereqEdges = input.relationships.filter(
    (r) => r.relType === "PREREQUISITE_OF",
  );

  const undefinedRefs = new Set<string>();
  for (const rel of input.relationships) {
    for (const slug of [rel.from, rel.to]) {
      if (!bySlug.has(slug) && !knownExisting.has(slug)) {
        undefinedRefs.add(slug);
      }
    }
  }

  const gapMap = new Map<string, PrereqGap>();
  const missingByArticle = new Map<string, string[]>();
  for (const edge of prereqEdges) {
    const prereq = bySlug.get(edge.from);
    // Tiên quyết ngoài kế hoạch nhưng đã biết là có thật: không phải lỗ
    // hổng đo được từ nguồn này. Tiên quyết lạ hẳn: đã ghi ở
    // undefinedRefs, không suy đoán thêm.
    if (!prereq || prereq.articleSlug) continue;
    const blocked = bySlug.get(edge.to);
    let gap = gapMap.get(edge.from);
    if (!gap) {
      gap = {
        slug: prereq.slug,
        canonicalName: prereq.canonicalName,
        blocks: [],
        blocksWithArticle: 0,
        weightSum: 0,
      };
      gapMap.set(edge.from, gap);
    }
    if (!gap.blocks.includes(edge.to)) {
      gap.blocks.push(edge.to);
      if (blocked?.articleSlug) gap.blocksWithArticle += 1;
    }
    gap.weightSum += edge.weight ?? 1;
    if (blocked?.articleSlug) {
      const list = missingByArticle.get(edge.to) ?? [];
      if (!list.includes(edge.from)) list.push(edge.from);
      missingByArticle.set(edge.to, list);
    }
  }

  const gaps = [...gapMap.values()].sort(
    (a, b) =>
      b.blocksWithArticle - a.blocksWithArticle ||
      b.blocks.length - a.blocks.length ||
      b.weightSum - a.weightSum ||
      a.slug.localeCompare(b.slug),
  );

  return {
    entityCount: input.entities.length,
    prereqEdgeCount: prereqEdges.length,
    withArticle: input.entities.filter((e) => e.articleSlug).length,
    withoutArticle: input.entities.filter((e) => !e.articleSlug),
    gaps,
    articlesOnMissingPrereq: [...missingByArticle.entries()]
      .map(([slug, missingPrereqs]) => ({ slug, missingPrereqs }))
      .sort((a, b) => a.slug.localeCompare(b.slug)),
    undefinedRefs: [...undefinedRefs].sort(),
    modelsWithoutEntity: input.models.filter((m) => !m.entitySlug),
    modelCount: input.models.length,
  };
}

export function renderPrereqGapReport(
  report: PrereqGapReport,
  meta: { generatedAt: string; sourceNote: string },
): string {
  const lines: string[] = [
    `# Báo cáo lỗ hổng tiên quyết — ${meta.generatedAt}`,
    "",
    "Sinh bởi `npm run report:prereq-gaps` (kiểm toán kiến trúc 2026-12-14, P3).",
    meta.sourceNote,
    "",
    "## Tổng quan",
    "",
    `- Entity trong nguồn: **${report.entityCount}** — ${report.withArticle} đã có bài, ${report.withoutArticle.length} chưa.`,
    `- Cạnh tiên quyết (\`PREREQUISITE_OF\`): **${report.prereqEdgeCount}**.`,
    `- Tiên quyết chưa có bài: **${report.gaps.length}** khái niệm.`,
    `- Bài đang dựa vào tiên quyết chưa có bài: **${report.articlesOnMissingPrereq.length}**.`,
    `- Mô hình vi mô chưa nối entity: **${report.modelsWithoutEntity.length}/${report.modelCount}**.`,
    "",
    "## Hàng đợi viết bài — tiên quyết chưa có bài, xếp theo mức chặn",
    "",
    "Ưu tiên khái niệm mà nhiều bài đã xuất bản đang dựa vào nhất: viết bài",
    "cho nó là gỡ chỗ dựa trống cho mọi bài phía sau cùng lúc.",
    "",
  ];
  if (report.gaps.length === 0) {
    lines.push("Không có lỗ hổng tiên quyết nào trong nguồn này.", "");
  } else {
    lines.push(
      "| # | Khái niệm chưa có bài | Slug | Bài đang dựa vào | Entity bị chặn |",
      "|---|---|---|---|---|",
    );
    report.gaps.forEach((gap, i) => {
      lines.push(
        `| ${i + 1} | ${gap.canonicalName} | \`${gap.slug}\` | ${gap.blocksWithArticle} | ${gap.blocks.map((s) => `\`${s}\``).join(", ")} |`,
      );
    });
    lines.push("");
  }

  lines.push("## Bài đang dựa vào tiên quyết chưa có bài", "");
  if (report.articlesOnMissingPrereq.length === 0) {
    lines.push("Không có.", "");
  } else {
    for (const item of report.articlesOnMissingPrereq) {
      lines.push(
        `- \`${item.slug}\` — thiếu tiên quyết: ${item.missingPrereqs.map((s) => `\`${s}\``).join(", ")}`,
      );
    }
    lines.push("");
  }

  lines.push("## Entity chưa có bài (toàn bộ)", "");
  if (report.withoutArticle.length === 0) {
    lines.push("Không có.", "");
  } else {
    for (const entity of report.withoutArticle) {
      const isGap = report.gaps.some((g) => g.slug === entity.slug);
      lines.push(
        `- ${entity.canonicalName} (\`${entity.slug}\`)${isGap ? " — **là tiên quyết của entity khác**" : ""}`,
      );
    }
    lines.push("");
  }

  lines.push("## Mô hình vi mô chưa nối entity", "");
  lines.push(
    "Mô hình chỉ khai `entitySlug` khi entity thật sự tồn tại (P3); danh",
    "sách dưới đây là hàng đợi tạo entity qua entity-plan, không phải lỗi.",
    "",
  );
  if (report.modelsWithoutEntity.length === 0) {
    lines.push("Mọi mô hình đã nối entity.", "");
  } else {
    for (const model of report.modelsWithoutEntity) {
      lines.push(`- ${model.name} (\`${model.id}\`)`);
    }
    lines.push("");
  }

  if (report.undefinedRefs.length > 0) {
    lines.push(
      "## Tham chiếu không có trong nguồn",
      "",
      "Đầu mút quan hệ không nằm trong tập entity của nguồn và cũng không",
      "được khai là đã tồn tại — cần biên tập kiểm tra, báo cáo không suy đoán:",
      "",
      ...report.undefinedRefs.map((slug) => `- \`${slug}\``),
      "",
    );
  }

  return lines.join("\n");
}
