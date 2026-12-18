import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { JOURNEYS, MODEL_EDGES, STEM_CELL_JOURNEY, nextModelIds } from "./journeys";
import { MICRO_MODELS } from "./micro-world";

/**
 * Đồ thị nhẹ của Thế giới vi mô (kiểm toán kiến trúc 2026-12-14, P3).
 *
 * `MODEL_EDGES` thay bản đồ tĩnh `NEXT_BY_MODEL`: cùng hành trình,
 * nhưng mỗi cạnh mang loại điều hướng. Bảng kỳ vọng dưới đây là nguyên
 * văn bản đồ cũ tại thời điểm chuyển đổi — nó khoá việc chuyển đổi
 * không làm xáo trộn thứ tự/đích của bất kỳ dải "Tiếp tục khám phá"
 * nào. Muốn đổi hành trình thật thì sửa cả cạnh lẫn bảng này trong
 * cùng một commit, để diff cho thấy rõ hành trình nào đã đổi.
 */
const EXPECTED_NEXT: Record<string, string[]> = {
  "animal-cell": [
    "plant-cell",
    "red-blood-cell",
    "dna"
  ],
  "red-blood-cell": [
    "hemoglobin",
    "platelet",
    "white-blood-cell"
  ],
  "white-blood-cell": [
    "lymphocyte",
    "macrophage",
    "antibody"
  ],
  "platelet": [
    "red-blood-cell",
    "white-blood-cell",
    "hemoglobin"
  ],
  "lymphocyte": [
    "antibody",
    "macrophage",
    "white-blood-cell"
  ],
  "monocyte": [
    "macrophage",
    "white-blood-cell",
    "lymphocyte"
  ],
  "eosinophil": [
    "white-blood-cell",
    "basophil",
    "lymphocyte"
  ],
  "basophil": [
    "eosinophil",
    "white-blood-cell",
    "platelet"
  ],
  "macrophage": [
    "bacterium",
    "lymphocyte",
    "monocyte"
  ],
  "neuron": [
    "astrocyte",
    "oligodendrocyte",
    "rod-cell"
  ],
  "astrocyte": [
    "neuron",
    "oligodendrocyte",
    "rod-cell"
  ],
  "oligodendrocyte": [
    "neuron",
    "astrocyte",
    "rod-cell"
  ],
  "rod-cell": [
    "neuron",
    "astrocyte",
    "egg-cell"
  ],
  "cardiac-muscle": [
    "skeletal-muscle",
    "smooth-muscle",
    "hemoglobin"
  ],
  "skeletal-muscle": [
    "cardiac-muscle",
    "smooth-muscle",
    "osteocyte"
  ],
  "smooth-muscle": [
    "skeletal-muscle",
    "cardiac-muscle",
    "osteocyte"
  ],
  "osteocyte": [
    "skeletal-muscle",
    "smooth-muscle",
    "cardiac-muscle"
  ],
  "sperm": [
    "egg-cell",
    "dna",
    "nucleosome"
  ],
  "egg-cell": [
    "sperm",
    "dna",
    "animal-cell"
  ],
  "mitochondrion": [
    "cell-nucleus",
    "golgi-apparatus",
    "animal-cell"
  ],
  "cell-nucleus": [
    "dna",
    "endoplasmic-reticulum",
    "golgi-apparatus"
  ],
  "golgi-apparatus": [
    "lysosome",
    "cell-nucleus",
    "animal-cell"
  ],
  "ribosome-80s": [
    "endoplasmic-reticulum",
    "ribosome",
    "dna"
  ],
  "endoplasmic-reticulum": [
    "golgi-apparatus",
    "ribosome-80s",
    "cell-nucleus"
  ],
  "lysosome": [
    "golgi-apparatus",
    "macrophage",
    "animal-cell"
  ],
  "dna": [
    "nucleosome",
    "ribosome",
    "atp-synthase"
  ],
  "hemoglobin": [
    "red-blood-cell",
    "chlorophyll-a",
    "atp-synthase"
  ],
  "insulin": [
    "atp-synthase",
    "ribosome",
    "hemoglobin"
  ],
  "antibody": [
    "lymphocyte",
    "herpes-simplex-virus",
    "spike-protein"
  ],
  "spike-protein": [
    "herpes-simplex-virus",
    "antibody",
    "ribosome"
  ],
  "ribosome": [
    "dna",
    "nucleosome",
    "atp-synthase"
  ],
  "atp-synthase": [
    "chlorophyll-a",
    "ribosome",
    "dna"
  ],
  "nucleosome": [
    "dna",
    "ribosome",
    "sperm"
  ],
  "plant-cell": [
    "chloroplast",
    "animal-cell",
    "chlorophyll-a"
  ],
  "chloroplast": [
    "chlorophyll-a",
    "plant-cell",
    "atp-synthase"
  ],
  "chlorophyll-a": [
    "chloroplast",
    "hemoglobin",
    "atp-synthase"
  ],
  "bacterium": [
    "herpes-simplex-virus",
    "ribosome",
    "macrophage"
  ],
  "herpes-simplex-virus": [
    "spike-protein",
    "antibody",
    "bacterium"
  ],
  "adipocyte": [
    "goblet-cell",
    "osteocyte",
    "insulin"
  ],
  "goblet-cell": [
    "adipocyte",
    "bacterium",
    "animal-cell"
  ],
  "endothelial-cell": [
    "goblet-cell",
    "red-blood-cell",
    "platelet"
  ]  ,
  "guard-cells": ["plant-cell", "chloroplast", "chlorophyll-a"],
  "pollen-grain": ["plant-cell", "egg-cell", "sperm"],
  "xylem-vessel": ["root-hair-cell", "plant-cell", "guard-cells"],
  "root-hair-cell": ["xylem-vessel", "plant-cell", "bacterium"],
  "chlamydomonas": ["chloroplast", "cyanobacterium", "chlorophyll-a"],
  "cyanobacterium": ["chloroplast", "chlamydomonas", "bacterium"],
  "cone-cell": ["rod-cell", "neuron", "astrocyte"],
  "schwann-cell": ["neuron", "oligodendrocyte", "astrocyte"],
  "microglia": ["astrocyte", "macrophage", "neuron"],
  "dendritic-cell": ["lymphocyte", "macrophage", "antibody"],
  "mast-cell": ["basophil", "antibody", "eosinophil"],
  "osteoblast": ["osteocyte", "golgi-apparatus", "skeletal-muscle"]
};

test("cạnh có kiểu giữ nguyên hành trình của NEXT_BY_MODEL cũ", () => {
  assert.equal(MODEL_EDGES.length, 159);
  for (const model of MICRO_MODELS) {
    assert.deepEqual(
      nextModelIds(model.id),
      EXPECTED_NEXT[model.id],
      `hành trình từ ${model.id} đã lệch khỏi bản đồ cũ`,
    );
  }
  assert.deepEqual(nextModelIds("khong-co-mo-hinh-nay"), []);
});

test("mọi cạnh trỏ tới mô hình live có trang, không tự vòng, không trùng", () => {
  const byId = new Map(MICRO_MODELS.map((m) => [m.id, m]));
  const seen = new Set<string>();
  for (const edge of MODEL_EDGES) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    assert.ok(from, `cạnh từ id lạ "${edge.from}"`);
    assert.ok(to, `cạnh tới id lạ "${edge.to}"`);
    assert.equal(to.status, "live", `${edge.to} chưa live mà đã là đích`);
    assert.ok(to.href, `${edge.to} chưa có trang mà đã là đích`);
    assert.notEqual(edge.from, edge.to, `cạnh tự vòng ở ${edge.from}`);
    const key = `${edge.from}->${edge.to}`;
    assert.ok(!seen.has(key), `cạnh trùng ${key}`);
    seen.add(key);
    // Nhãn loại cạnh phải khớp nhóm thật: same-topic = cùng nhóm hub,
    // bridge = khác nhóm.
    const sameGroup = Boolean(from.group) && from.group === to.group;
    assert.equal(
      edge.rel,
      sameGroup ? "same-topic" : "bridge",
      `cạnh ${key} khai rel="${edge.rel}" nhưng nhóm là ${from.group} -> ${to.group}`,
    );
  }
  // Mỗi mô hình đúng ba lối đi tiếp — dải hiển thị là lưới 3 thẻ.
  for (const model of MICRO_MODELS) {
    assert.equal(nextModelIds(model.id).length, 3, model.id);
  }
});

test("bước mô hình trong JOURNEYS đều là mô hình thật", () => {
  const ids = new Set(MICRO_MODELS.map((m) => m.id));
  for (const journey of JOURNEYS) {
    for (const step of journey.steps) {
      if (step.kind === "model") {
        assert.ok(ids.has(step.modelId), `${journey.id}: ${step.modelId}`);
      }
    }
  }
});

/** Entity do script biên tập tạo ngoài entity-plan (slug → script nguồn),
 *  cùng danh sách với `glossary-entity.test.ts`. */
const SCRIPT_ENTITIES: Record<string, string> = {
  "huyet-ap": "scripts/entity-2026-10-09.ts",
  "non-anh-sang": "scripts/republish-prep-2026-10-12-b.ts",
};

test("entitySlug của mô hình (nếu khai) trỏ tới entity có thật trong repo", () => {
  const known = new Set<string>(Object.keys(SCRIPT_ENTITIES));
  for (const planFile of [
    "../docs/content/entity-plan.json",
    "../docs/content/entity-plan-2026-09-25.json",
  ]) {
    const plan = JSON.parse(
      readFileSync(path.join(process.cwd(), planFile), "utf8"),
    ) as { entities?: { slug: string }[] };
    for (const entity of plan.entities ?? []) known.add(entity.slug);
  }
  const seen = new Set<string>();
  for (const model of MICRO_MODELS) {
    if (!model.entitySlug) continue;
    assert.ok(
      known.has(model.entitySlug),
      `${model.id} khai entitySlug "${model.entitySlug}" không có trong entity-plan/script — không bịa entity`,
    );
    assert.ok(
      !seen.has(model.entitySlug),
      `entity ${model.entitySlug} bị hai mô hình giành nhau`,
    );
    seen.add(model.entitySlug);
  }
});

test("hành trình biệt hoá tế bào gốc: nhánh trỏ mô hình thật, song ngữ đủ", () => {
  const ids = new Set(MICRO_MODELS.map((m) => m.id));
  const pending = new Set<string>();
  const seen = new Set<string>();
  assert.ok(STEM_CELL_JOURNEY.branches.length >= 4);
  for (const branch of STEM_CELL_JOURNEY.branches) {
    assert.ok(branch.title.vi && branch.title.en, branch.id);
    assert.ok(branch.source.vi && branch.source.en, branch.id);
    assert.ok(branch.modelIds.length > 0, branch.id);
    for (const id of branch.modelIds) {
      assert.ok(
        ids.has(id) || pending.has(id),
        `${branch.id}: đích lạ "${id}"`,
      );
      assert.ok(!seen.has(id), `đích trùng giữa các nhánh: ${id}`);
      seen.add(id);
    }
  }
  // Ba mức tiềm năng, song ngữ, không để trống.
  assert.equal(STEM_CELL_JOURNEY.potency.length, 3);
  for (const level of STEM_CELL_JOURNEY.potency) {
    assert.ok(level.term.vi && level.term.en && level.text.vi && level.text.en);
  }
  assert.ok(STEM_CELL_JOURNEY.intro.vi && STEM_CELL_JOURNEY.intro.en);
  assert.ok(STEM_CELL_JOURNEY.sourceNote.vi.includes("OpenStax"));
  // Sơ đồ tương tác ba chặng (2026-12-18): nhãn song ngữ đủ, và ghi
  // chú rút gọn phải nói rõ không phải một tế bào gốc sinh mọi tế bào.
  for (const stage of Object.values(STEM_CELL_JOURNEY.stages)) {
    assert.ok(stage.title.vi && stage.title.en);
    assert.ok(stage.text.vi && stage.text.en);
  }
  assert.ok(
    STEM_CELL_JOURNEY.potencyTitle.vi && STEM_CELL_JOURNEY.potencyTitle.en,
  );
  assert.ok(
    STEM_CELL_JOURNEY.selectBranch.vi && STEM_CELL_JOURNEY.selectBranch.en,
  );
  assert.ok(STEM_CELL_JOURNEY.diagramNote.vi.includes("rút gọn"));
  assert.ok(STEM_CELL_JOURNEY.diagramNote.en.includes("simplified"));
});
