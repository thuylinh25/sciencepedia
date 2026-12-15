import assert from "node:assert/strict";
import { test } from "node:test";

import { computePrereqGaps, renderPrereqGapReport } from "./prereq-gaps";

const ENTITIES = [
  { slug: "a", canonicalName: "A", articleSlug: "bai-a" },
  { slug: "b", canonicalName: "B", articleSlug: "bai-b" },
  { slug: "c", canonicalName: "C", articleSlug: null },
  { slug: "d", canonicalName: "D", articleSlug: null },
  { slug: "e", canonicalName: "E", articleSlug: null },
];

const RELATIONSHIPS = [
  { from: "c", to: "a", relType: "PREREQUISITE_OF", weight: 1 },
  { from: "c", to: "b", relType: "PREREQUISITE_OF", weight: 0.5 },
  { from: "d", to: "a", relType: "PREREQUISITE_OF", weight: 1 },
  { from: "d", to: "e", relType: "PREREQUISITE_OF", weight: 1 },
  // Quan hệ khác loại không phải tiên quyết — không được tính vào lỗ hổng.
  { from: "e", to: "a", relType: "PART_OF" },
  // Tiên quyết đã có bài: không phải lỗ hổng.
  { from: "a", to: "b", relType: "PREREQUISITE_OF" },
  // Đã tồn tại ngoài kế hoạch: không phải lỗ hổng, không phải ref lạ.
  { from: "san-co", to: "a", relType: "PREREQUISITE_OF" },
  // Ref lạ hẳn: phải báo, không suy đoán.
  { from: "la", to: "a", relType: "PREREQUISITE_OF" },
];

test("lỗ hổng tiên quyết xếp theo số bài đang dựa vào", () => {
  const report = computePrereqGaps({
    entities: ENTITIES,
    relationships: RELATIONSHIPS,
    knownExisting: ["san-co"],
    models: [
      { id: "m1", name: "M1" },
      { id: "m2", name: "M2", entitySlug: "a" },
    ],
  });
  assert.equal(report.entityCount, 5);
  assert.equal(report.withArticle, 2);
  assert.equal(report.prereqEdgeCount, 7);
  assert.deepEqual(
    report.gaps.map((g) => g.slug),
    ["c", "d"],
  );
  assert.equal(report.gaps[0].blocksWithArticle, 2);
  assert.equal(report.gaps[1].blocksWithArticle, 1);
  assert.deepEqual(report.articlesOnMissingPrereq, [
    { slug: "a", missingPrereqs: ["c", "d"] },
    { slug: "b", missingPrereqs: ["c"] },
  ]);
  assert.deepEqual(report.undefinedRefs, ["la"]);
  assert.deepEqual(
    report.modelsWithoutEntity.map((m) => m.id),
    ["m1"],
  );
});

test("không lỗ hổng thì báo cáo nói rõ thay vì để bảng trống", () => {
  const report = computePrereqGaps({
    entities: [{ slug: "a", canonicalName: "A", articleSlug: "bai-a" }],
    relationships: [],
    models: [],
  });
  const markdown = renderPrereqGapReport(report, {
    generatedAt: "2026-12-14",
    sourceNote: "Nguồn: test.",
  });
  assert.match(markdown, /Không có lỗ hổng tiên quyết/);
  assert.match(markdown, /0\/0/);
});
