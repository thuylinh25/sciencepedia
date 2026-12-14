import { test } from "node:test";
import assert from "node:assert/strict";

import {
  distribution,
  distributionByRootCategory,
  pct,
  renderCoverageReport,
  type StaticCoverage,
} from "./coverage";

test("pct: một chữ số thập phân, mẫu số 0 thì gạch ngang chứ không bịa", () => {
  assert.equal(pct(3, 4), "75,0%");
  assert.equal(pct(0, 10), "0,0%");
  assert.equal(pct(5, 0), "—");
});

test("distribution: đếm và sắp giảm dần, hoà thì theo tên", () => {
  assert.deepEqual(distribution(["b", "a", "b", "c", "a", "b"], (x) => x), [
    { key: "b", count: 3 },
    { key: "a", count: 2 },
    { key: "c", count: 1 },
  ]);
});

test("phân bố theo lĩnh vực: bài ở category con tính về gốc, category lạ không biến mất", () => {
  const categories = [
    { id: "root1", slug: "vu-tru", name: "Vũ trụ", parentId: null },
    { id: "child1", slug: "he-mat-troi", name: "Hệ Mặt Trời", parentId: "root1" },
    { id: "root2", slug: "sinh-hoc", name: "Sinh học", parentId: null },
  ];
  const rows = distributionByRootCategory(categories, [
    "child1",
    "child1",
    "root1",
    "root2",
    "khong-ton-tai",
  ]);
  assert.deepEqual(rows, [
    { slug: "vu-tru", name: "Vũ trụ", count: 3 },
    { slug: "(không rõ)", name: "(không rõ)", count: 1 },
    { slug: "sinh-hoc", name: "Sinh học", count: 1 },
  ]);
  // Tổng các dòng bằng tổng bài — không bài nào rơi mất.
  assert.equal(rows.reduce((n, r) => n + r.count, 0), 5);
});

const STATIC: StaticCoverage = {
  microModels: {
    total: 32,
    live: 32,
    soon: 0,
    withArticleMatch: 18,
    byGroup: [{ key: "molecules", count: 8 }],
  },
  cellTypes: 31,
  tools: { total: 13, byField: [{ key: "astronomy", count: 6 }] },
  glossarySeed: {
    total: 75,
    withTermEn: 75,
    withShortDefEn: 75,
    withFullDefEn: 75,
    withSources: 75,
    verdictPass: 75,
    withUsedIn: 73,
    byCategory: [{ key: "Thiên văn học", count: 21 }],
  },
  entityPlan: {
    entities: 54,
    relationships: 93,
    backlinks: 15,
    unmatched: 3,
    entitiesByType: [{ key: "CONCEPT", count: 20 }],
    relationshipsByType: [{ key: "IS_A", count: 30 }],
  },
};

test("báo cáo không có CSDL: nói rõ không đo được, không điền số thay", () => {
  const md = renderCoverageReport({
    generatedAt: "2026-12-14",
    static: STATIC,
    db: null,
    dbNote: "thiếu DATABASE_URL",
  });
  assert.match(md, /Không đo được CSDL/);
  assert.match(md, /thiếu DATABASE_URL/);
  assert.match(md, /Mô hình Thế giới vi mô: \*\*32\*\*/);
  assert.doesNotMatch(md, /Bài đã PUBLISHED/);
});

test("báo cáo có CSDL: %entity/%PASSED/%EN và phân bố lĩnh vực từ số đếm thật", () => {
  const md = renderCoverageReport({
    generatedAt: "2026-12-14",
    static: STATIC,
    db: {
      articlesByStatus: [
        { key: "PUBLISHED", count: 100 },
        { key: "DRAFT", count: 5 },
      ],
      published: {
        total: 100,
        withEntity: 60,
        factCheckPassed: 80,
        passedWithReviewer: 75,
        withContentEn: 57,
        withTitleEn: 57,
      },
      publishedByRootCategory: [
        { slug: "vu-tru", name: "Vũ trụ", count: 76 },
        { slug: "sinh-hoc", name: "Sinh học", count: 24 },
      ],
      entitiesTotal: 54,
      entitiesByType: [{ key: "CONCEPT", count: 20 }],
      relationshipsByType: [{ key: "IS_A", count: 30 }],
      glossaryTerms: { total: 75, withEntity: 0, withReviewer: 50, withShortDefEn: 75 },
    },
  });
  assert.match(md, /Có entity \(`entityId`\) \| 60 \| 60,0%/);
  assert.match(md, /Fact-check PASSED \| 80 \| 80,0%/);
  assert.match(md, /Có bản Anh \(`contentEn`\) \| 57 \| 57,0%/);
  assert.match(md, /Vũ trụ \(`vu-tru`\) \| 76 \| 76,0%/);
});
