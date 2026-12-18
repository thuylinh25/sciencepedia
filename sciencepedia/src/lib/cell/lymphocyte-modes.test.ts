import { test } from "node:test";
import assert from "node:assert/strict";

import { cellTypeById } from "./cell-types";
import type { Localized } from "./organelles";
import {
  isLymphocyteModeId,
  LYMPHOCYTE_CD_TABLE,
  LYMPHOCYTE_MARKER_GROUPS,
  LYMPHOCYTE_MARKER_PARTS,
  LYMPHOCYTE_MODES,
  LYMPHOCYTE_MODE_IDS,
} from "./lymphocyte-modes";

/**
 * Dữ liệu ba chế độ Lympho B/T/NK (mockup Linh duyệt 2026-12-17):
 * khoá song ngữ đầy đủ, huy hiệu CD đúng từng dòng, số lượng/màu/seed
 * nhóm dấu, phần của mỗi chế độ phân giải được, và ghi chú trung
 * thực nhắc đủ CD19/CD20 + CD3 + CD56 ở cả hai ngôn ngữ.
 */

function assertBilingual(field: Localized, label: string) {
  assert.ok(field.vi.trim().length > 0, `${label}.vi rỗng`);
  assert.ok(field.en.trim().length > 0, `${label}.en rỗng`);
}

test("ba chế độ đủ nội dung song ngữ", () => {
  assert.deepEqual(LYMPHOCYTE_MODE_IDS, ["b", "t", "nk"]);
  for (const id of LYMPHOCYTE_MODE_IDS) {
    const mode = LYMPHOCYTE_MODES[id];
    assert.equal(mode.id, id);
    assertBilingual(mode.name, `${id}.name`);
    assertBilingual(mode.subtitle, `${id}.subtitle`);
    assertBilingual(mode.switchLabel, `${id}.switchLabel`);
    assertBilingual(mode.body, `${id}.body`);
    assertBilingual(mode.fact, `${id}.fact`);
    assert.ok(mode.cdBadges.length >= 2, `${id} thiếu huy hiệu CD`);
    mode.cdBadges.forEach((badge, i) =>
      assertBilingual(badge, `${id}.cdBadges[${i}]`),
    );
    assert.ok(mode.legend.length >= 1, `${id} thiếu chú thích dấu`);
    mode.legend.forEach((item, i) =>
      assertBilingual(item.label, `${id}.legend[${i}]`),
    );
  }
  assert.ok(isLymphocyteModeId("b"));
  assert.ok(isLymphocyteModeId("t"));
  assert.ok(isLymphocyteModeId("nk"));
  assert.ok(!isLymphocyteModeId("x"));
  assert.ok(!isLymphocyteModeId(null));
});

test("huy hiệu CD đúng từng dòng: B CD19/CD20, T CD3, NK CD56 không CD3", () => {
  const badges = (id: "b" | "t" | "nk", lang: "vi" | "en") =>
    LYMPHOCYTE_MODES[id].cdBadges.map((b) => b[lang]).join(" ");
  for (const lang of ["vi", "en"] as const) {
    assert.ok(badges("b", lang).includes("CD19"), lang);
    assert.ok(badges("b", lang).includes("CD20"), lang);
    assert.ok(badges("t", lang).includes("CD3"), lang);
    assert.ok(badges("t", lang).includes("CD4"), lang);
    assert.ok(badges("t", lang).includes("CD8"), lang);
    assert.ok(badges("nk", lang).includes("CD56"), lang);
  }
  assert.ok(badges("nk", "vi").includes("không CD3"));
  assert.ok(badges("nk", "en").includes("no CD3"));
});

test("phần của mỗi chế độ phân giải được; NK không chip vành bào tương", () => {
  const ly = cellTypeById("lymphocyte");
  assert.ok(ly);
  const known = new Set([
    ...ly.parts.map((p) => p.id),
    ...LYMPHOCYTE_MARKER_PARTS.map((p) => p.id),
  ]);
  for (const id of LYMPHOCYTE_MODE_IDS) {
    for (const partId of LYMPHOCYTE_MODES[id].partIds) {
      assert.ok(known.has(partId), `${id}: phần lạ ${partId}`);
    }
    for (const markerId of LYMPHOCYTE_MODES[id].markerPartIds) {
      assert.ok(
        LYMPHOCYTE_MODES[id].partIds.includes(markerId),
        `${id}: dấu ${markerId} không có chip`,
      );
    }
  }
  assert.deepEqual(LYMPHOCYTE_MODES.b.partIds, [
    "nucleus",
    "cytoplasm",
    "bcr",
  ]);
  assert.deepEqual(LYMPHOCYTE_MODES.t.partIds, [
    "nucleus",
    "cytoplasm",
    "tcr",
  ]);
  assert.deepEqual(LYMPHOCYTE_MODES.nk.partIds, [
    "nucleus",
    "granules",
    "nk-activating",
    "nk-inhibitory",
  ]);
  // Tên phần dấu đúng mockup, song ngữ.
  const part = (id: string) =>
    LYMPHOCYTE_MARKER_PARTS.find((p) => p.id === id);
  assert.equal(part("bcr")?.name.vi, "Thụ thể BCR");
  assert.equal(part("bcr")?.name.en, "BCR receptors");
  assert.equal(part("tcr")?.name.vi, "Thụ thể TCR + CD3");
  assert.equal(part("granules")?.name.vi, "Hạt độc bào tương");
  assert.equal(part("granules")?.name.en, "Cytotoxic granules");
  assert.equal(part("nk-activating")?.name.vi, "Thụ thể kích hoạt");
  assert.equal(part("nk-inhibitory")?.name.vi, "Thụ thể ức chế");
  for (const p of LYMPHOCYTE_MARKER_PARTS) {
    assertBilingual(p.name, `${p.id}.name`);
    assertBilingual(p.note, `${p.id}.note`);
  }
});

test("nhóm dấu: số lượng, màu, seed cố định theo mockup", () => {
  const byId = new Map(LYMPHOCYTE_MARKER_GROUPS.map((g) => [g.partId, g]));
  assert.equal(byId.size, 5);
  assert.deepEqual(
    LYMPHOCYTE_MARKER_GROUPS.map((g) => [g.partId, g.kind, g.count, g.color]),
    [
      ["bcr", "bcr", 90, "#F5B83D"],
      ["tcr", "tcr", 90, "#2DD4BF"],
      ["nk-activating", "nk-activating", 45, "#4ADE80"],
      ["nk-inhibitory", "nk-inhibitory", 45, "#F87171"],
      ["granules", "granule", 70, "#F9A8D4"],
    ],
  );
  // B giữ seed mặc định (phân bố BCR gốc); các nhóm còn lại seed riêng.
  assert.equal(byId.get("bcr")?.seed, undefined);
  const seeds = LYMPHOCYTE_MARKER_GROUPS.map((g) => g.seed).filter(
    (s) => s !== undefined,
  );
  assert.equal(new Set(seeds).size, 3, "TCR/NK-hồ/hạt mỗi nhóm một seed");
  assert.equal(byId.get("tcr")?.secondaryColor, "#99F6E4");
  // Kích hoạt/ức chế cắt hai nửa hồ 90 cùng seed.
  assert.deepEqual(byId.get("nk-activating")?.pool, { count: 90, offset: 0 });
  assert.deepEqual(byId.get("nk-inhibitory")?.pool, {
    count: 90,
    offset: 45,
  });
  assert.equal(
    byId.get("nk-activating")?.seed,
    byId.get("nk-inhibitory")?.seed,
  );
});

test("bảng so sánh CD song ngữ, đủ dấu CD", () => {
  assert.equal(LYMPHOCYTE_CD_TABLE.length, 3);
  assert.deepEqual(
    LYMPHOCYTE_CD_TABLE.map((r) => r.mode),
    ["b", "t", "nk"],
  );
  for (const row of LYMPHOCYTE_CD_TABLE) {
    assertBilingual(row.line, `${row.mode}.line`);
    assertBilingual(row.receptor, `${row.mode}.receptor`);
    assertBilingual(row.cd, `${row.mode}.cd`);
    assertBilingual(row.job, `${row.mode}.job`);
  }
  // Khung ghi chú dưới bảng CD đã bỏ (chủ trang 2026-12-18); dấu CD
  // vẫn đủ trong bảng so sánh.
  for (const lang of ["vi", "en"] as const) {
    const cds = LYMPHOCYTE_CD_TABLE.map((r) => r.cd[lang]).join(" ");
    for (const term of ["CD19", "CD20", "CD3", "CD56"]) {
      assert.ok(cds.includes(term), `${lang} thiếu ${term}`);
    }
  }
});
