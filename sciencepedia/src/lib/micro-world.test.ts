import assert from "node:assert/strict";
import { test } from "node:test";

import {
  MICRO_GROUPS,
  MICRO_MODELS,
  microModelsInGroup,
  microModelStation,
} from "./micro-world";
import { TOOL_ARTICLE_MATCH } from "./related-tools";

/**
 * Slug danh mục/thẻ có bằng chứng trong repo: seed-data (cosmos/health/
 * other), scripts/seed-taxonomy.ts (tầng 2 Sinh học/Trái Đất/Vật lý),
 * scripts/seed-health-groups.ts (co-the-nguoi) và các thẻ seed còn lại
 * sau đợt dọn P2-2. articleMatch khai slug ngoài danh sách này là khai
 * vào hư không — khối Đọc thêm sẽ im lặng không bao giờ hiện, đúng
 * dạng lỗi "khớp giả" mà triết lý khớp-thật-mới-hiện cấm.
 */
const KNOWN_CATEGORIES = new Set([
  "vu-tru",
  "he-mat-troi",
  "sao-va-thien-ha",
  "kham-pha-khong-gian",
  "vu-tru-hoc",
  "quan-sat-bau-troi",
  "lich-su-thien-van",
  "suc-khoe",
  "giac-ngu",
  "dinh-duong",
  "mien-dich",
  "co-the-nguoi",
  "vat-ly",
  "co-hoc",
  "nhiet-va-nang-luong",
  "dien-tu-va-anh-sang",
  "vat-ly-hien-dai",
  "sinh-hoc",
  "te-bao-va-phan-tu",
  "di-truyen",
  "tien-hoa",
  "sinh-ly-va-trao-doi-chat",
  "trai-dat-va-khi-hau",
  "dia-chat",
  "khi-quyen-va-thoi-tiet",
  "dai-duong",
  "khi-hau-va-bien-doi",
  "hoa-hoc",
  "cong-nghe-va-ky-thuat",
]);

const KNOWN_TAGS = new Set([
  "hanh-tinh",
  "mat-troi",
  "ho-den",
  "thien-van",
  "nasa",
  "ngoi-sao",
  "chom-sao",
  "quan-sat",
  "nao-bo",
  "vi-sinh-vat",
  "y-hoc",
  "van-dong",
  "luong-tu",
  "khi-hau",
  "dna",
]);

test("mọi articleMatch chỉ khai slug danh mục/thẻ có thật", () => {
  const specs = [
    ...MICRO_MODELS.flatMap((model) =>
      model.articleMatch ? [{ id: model.id, spec: model.articleMatch }] : [],
    ),
    ...Object.entries(TOOL_ARTICLE_MATCH).map(([id, spec]) => ({ id, spec })),
  ];
  assert.ok(specs.length > 0);
  for (const { id, spec } of specs) {
    assert.ok(
      spec.categories.length + spec.tags.length > 0,
      `${id}: articleMatch rỗng`,
    );
    for (const slug of spec.categories) {
      assert.ok(KNOWN_CATEGORIES.has(slug), `${id}: danh mục lạ "${slug}"`);
    }
    for (const slug of spec.tags) {
      assert.ok(KNOWN_TAGS.has(slug), `${id}: thẻ lạ "${slug}"`);
    }
  }
});

test("P2-4: 31/53 mô hình khai khớp, 22 mô hình cố ý chưa khai", () => {
  const unmatched = MICRO_MODELS.filter((model) => !model.articleMatch).map(
    (model) => model.id,
  );
  // Kho bài chưa có bài đủ gần cho chín mô hình này (đông máu, xương, mạch máu,
  // tiểu đường/insulin, quang hợp, mỡ, chất nhầy) — khai danh mục rộng sẽ hiện bài
  // lạc đề. Có bài thật thì khai và sửa danh sách này trong cùng PR.
  assert.deepEqual(unmatched.sort(), [
    "adipocyte",
    "cell-nucleus",
    "chlamydomonas",
    "chlorophyll-a",
    "chloroplast",
    "cyanobacterium",
    "endoplasmic-reticulum",
    "endothelial-cell",
    "goblet-cell",
    "golgi-apparatus",
    "guard-cells",
    "insulin",
    "lysosome",
    "mitochondrion",
    "osteoblast",
    "osteocyte",
    "plant-cell",
    "platelet",
    "pollen-grain",
    "ribosome-80s",
    "root-hair-cell",
    "xylem-vessel",
  ]);
  assert.equal(MICRO_MODELS.length, 53);
});

test("cụm hoá học + earth-climate đều khai khớp cho chiều công cụ → bài", () => {
  for (const href of [
    "/periodic-table",
    "/reaction-lab",
    "/electron-configuration",
    "/earth-climate",
  ]) {
    assert.ok(TOOL_ARTICLE_MATCH[href], `${href} chưa khai articleMatch`);
  }
});

test("trạm hành trình: phân tử thuộc trạm DNA, tế bào thuộc trạm Tế bào", () => {
  // Nhóm phân tử (2–25 nm) — trước đây trừ DNA đều bị ghi trạm Tế bào.
  for (const id of [
    "dna",
    "hemoglobin",
    "insulin",
    "antibody",
    "spike-protein",
    "ribosome",
    "atp-synthase",
    "nucleosome",
    "chlorophyll-a",
  ]) {
    assert.equal(microModelStation(id), "dna", id);
  }
  // Cỡ µm và virus herpes (150–200 nm, phía Tế bào của điểm giữa log).
  for (const id of [
    "animal-cell",
    "red-blood-cell",
    "neuron",
    "plant-cell",
    "chloroplast",
    "adipocyte",
    "goblet-cell",
    "bacterium",
    "herpes-simplex-virus",
  ]) {
    assert.equal(microModelStation(id), "cell", id);
  }
  // Mọi mô hình trong registry đều cho trạm có thật trong chuỗi.
  for (const model of MICRO_MODELS) {
    assert.ok(["dna", "cell"].includes(microModelStation(model.id)), model.id);
  }
});

test("thư viện: mọi mô hình thuộc đúng một nhóm, animal-cell đầu nhóm Bào quan", () => {
  const grouped = MICRO_GROUPS.flatMap((group) =>
    microModelsInGroup(group).map((model) => ({ group, model })),
  );
  // Không mô hình nào đứng ngoài thư viện, không mô hình nào trùng nhóm.
  assert.equal(grouped.length, MICRO_MODELS.length);
  assert.equal(new Set(grouped.map(({ model }) => model.id)).size, MICRO_MODELS.length);
  for (const { group, model } of grouped) {
    assert.equal(model.group, group.id, model.id);
  }
  // Tế bào động vật tích hợp vào thư viện: thẻ đầu tiên của nhóm đầu
  // tiên (Bào quan), mang huy hiệu nổi bật — không còn thẻ mở đầu riêng.
  assert.equal(MICRO_GROUPS[0].id, "organelles");
  assert.equal(MICRO_GROUPS[0].modelIds[0], "animal-cell");
  assert.equal(microModelsInGroup(MICRO_GROUPS[0])[0].id, "animal-cell");
});

test("kiểm toán 2026-12-18: geometry khớp credit, href/ảnh/màu/EN đủ cho mọi mô hình", async () => {
  const { CELL_TYPES } = await import("./cell/cell-types");
  const byId = new Map(CELL_TYPES.map((t) => [t.id, t]));
  // 52 loại trong cell-types.json + animal-cell (trang riêng) = 53 thẻ.
  assert.equal(CELL_TYPES.length, MICRO_MODELS.length - 1);
  let schematic = 0;
  for (const model of MICRO_MODELS) {
    assert.equal(model.status, "live", model.id);
    assert.equal(model.href, `/micro-world/${model.id}`, model.id);
    assert.ok(model.image, `${model.id} thiếu ảnh thẻ`);
    for (const field of [model.nameEn, model.scaleEn, model.blurbEn]) {
      assert.ok(field.trim().length > 0, `${model.id} thiếu bản EN`);
    }
    if (model.geometry === "schematic") schematic += 1;
    const cell = byId.get(model.id);
    if (model.id === "animal-cell") {
      assert.equal(cell, undefined);
      continue;
    }
    assert.ok(cell, `${model.id} không có trong cell-types.json`);
    // Màu thẻ hub và accent panel là một: lệch nhau là hai nơi ghi một sự thật.
    assert.equal(model.color.toLowerCase(), cell.accent.toLowerCase(), model.id);
    // Sơ đồ tự dựng ⇔ credit Sciencepedia ghi rõ "Mô hình sơ đồ";
    // nguồn ngoài ⇔ credit tác giả ngoài + giấy phép + URL.
    if (model.geometry === "schematic") {
      assert.equal(cell.credit.author, "Sciencepedia", model.id);
      assert.match(cell.credit.title, /Mô hình sơ đồ/, model.id);
    } else {
      assert.notEqual(cell.credit.author, "Sciencepedia", model.id);
      assert.ok(cell.credit.license && cell.credit.url.startsWith("https://"), model.id);
    }
    // Song ngữ panel: mọi trường hiển thị đều có cả vi lẫn en.
    for (const field of [cell.name, cell.tagline, cell.where, cell.size, cell.role]) {
      assert.ok(field.vi.trim() && field.en.trim(), model.id);
    }
    for (const part of cell.parts) {
      assert.ok(part.name.vi && part.name.en && part.note.vi && part.note.en, `${model.id}/${part.id}`);
    }
    for (const fact of cell.facts) {
      assert.ok(fact.text.vi && fact.text.en && fact.source, model.id);
    }
  }
  assert.equal(schematic, 21);
});

test("chuyển động trình bày: brownian = phân tử + vi sinh, still = cấu trúc tĩnh, còn lại breathing", () => {
  // Nối dây presentation 2026-12-18: registry khai `motion` cho cả 53,
  // trang chi tiết chuyển vào ModelScene kèm accent. Khoá quy tắc theo
  // nhóm + tổng số để mô hình mới không lặng lẽ rơi về mặc định sai
  // tính cách (phân tử "thở" thay vì trôi Brown là lỗi gốc của đợt này).
  const counts = { breathing: 0, brownian: 0, still: 0 };
  for (const model of MICRO_MODELS) {
    counts[model.motion] += 1;
    if (model.group === "molecules" || model.group === "microbes-viruses") {
      assert.equal(model.motion, "brownian", model.id);
    }
    if (
      model.group === "organelles" ||
      model.group === "blood-immunity" ||
      model.group === "connective-epithelium" ||
      model.group === "nervous-sensory"
    ) {
      assert.equal(
        model.motion,
        model.group === "nervous-sensory" ? "still" : "breathing",
        model.id,
      );
    }
  }
  assert.deepEqual(counts, { breathing: 26, brownian: 11, still: 16 });
});
