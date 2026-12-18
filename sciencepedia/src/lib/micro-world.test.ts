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
