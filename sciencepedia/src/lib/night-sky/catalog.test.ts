import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import { SKY_TARGETS } from "../sky-data";
import { asAstronomy, starReport } from "./astro";
import {
  SKY_CATALOG,
  findCatalogEntry,
  searchCatalog,
} from "./catalog";

/**
 * Kiểm thử 8 thiên thể sâu của danh mục mô phỏng (PR-C, 2026-12-08):
 * đủ dữ kiện để thẻ câu chuyện dựng được, toạ độ khớp CHÍNH các đích
 * tương ứng bên Bản đồ bầu trời sâu (hai danh mục lệch nhau là panel
 * chỉ một nơi còn ảnh hiện một nơi khác), và vị trí tính bằng engine
 * thật neo ở một mốc kiểm chứng được bằng hình học.
 */

const APPROVED_DSO_IDS = [
  "dso-m31",
  "dso-m42",
  "dso-m45",
  "dso-m13",
  "dso-m51",
  "dso-m104",
  "dso-m1",
  "dso-m87",
] as const;

test("danh mục có đúng 8 thiên thể sâu đã duyệt, không thừa không thiếu", () => {
  const dsos = SKY_CATALOG.filter((e) => e.type === "dso");
  assert.deepEqual(
    dsos.map((e) => e.id).sort(),
    [...APPROVED_DSO_IDS].sort(),
  );
});

test("mọi thiên thể sâu đều có đủ dữ kiện tra cứu đã nạp", () => {
  for (const id of APPROVED_DSO_IDS) {
    const entry = findCatalogEntry(id);
    assert.ok(entry, `${id}: không tìm thấy trong danh mục`);
    assert.ok(
      entry.raHours !== undefined && entry.raHours >= 0 && entry.raHours < 24,
      `${id}: RA ngoài miền`,
    );
    assert.ok(
      entry.decDeg !== undefined && entry.decDeg >= -90 && entry.decDeg <= 90,
      `${id}: Dec ngoài miền`,
    );
    assert.ok(
      entry.magnitude !== undefined && entry.magnitude > 0 && entry.magnitude < 12,
      `${id}: cấp sao ngoài miền hợp lệ`,
    );
    assert.ok(
      entry.distanceLy !== undefined && entry.distanceLy > 0,
      `${id}: khoảng cách`,
    );
    assert.equal(entry.distanceApprox, true, `${id}: khoảng cách phải gắn cờ gần đúng`);
    assert.ok(entry.dsoKind, `${id}: thiếu loại hình`);
    assert.ok(
      entry.angularSizeArcmin !== undefined && entry.angularSizeArcmin > 0,
      `${id}: kích thước biểu kiến`,
    );
    // Chòm chứa phải tra được trong cùng danh mục — panel hiện nó
    // trong thẻ, tra hụt là thẻ mất một ô mà không ai hay.
    assert.ok(entry.constellationId, `${id}: thiếu chòm chứa`);
    assert.equal(
      findCatalogEntry(entry.constellationId)?.type,
      "constellation",
      `${id}: chòm chứa ${entry.constellationId} không tra được`,
    );
    // Đoạn kể song ngữ là điều kiện để thẻ câu chuyện hiện — thiếu
    // một ngôn ngữ là thẻ câm ở ngôn ngữ đó.
    assert.ok(
      entry.descriptionVi && entry.descriptionVi.length > 80,
      `${id}: thiếu đoạn kể tiếng Việt`,
    );
    assert.ok(
      entry.descriptionEn && entry.descriptionEn.length > 80,
      `${id}: thiếu đoạn kể tiếng Anh`,
    );
  }
});

/** Đổi chuỗi RA/Dec dạng "05 35 16.8" / "-05 23 15" của sky-data.ts
    sang (giờ, độ) thập phân để đối chiếu hai danh mục. */
function parseRaHours(text: string): number {
  const [h, m, s] = text.trim().split(/\s+/).map(Number);
  return h + m / 60 + s / 3600;
}
function parseDecDeg(text: string): number {
  const sign = text.trim().startsWith("-") ? -1 : 1;
  const [d, m, s] = text.trim().replace(/^[+-]/, "").split(/\s+/).map(Number);
  return sign * (d + m / 60 + s / 3600);
}

test("toạ độ và tên của thiên thể sâu khớp đích tương ứng bên bản đồ sâu", () => {
  for (const id of APPROVED_DSO_IDS) {
    const entry = findCatalogEntry(id)!;
    const target = SKY_TARGETS.find((t) => t.id === id.replace("dso-", ""));
    assert.ok(target, `${id}: không có đích tương ứng trong SKY_TARGETS`);
    assert.ok(
      Math.abs(entry.raHours! - parseRaHours(target.ra)) < 0.001,
      `${id}: RA lệch khỏi đích bản đồ sâu`,
    );
    assert.ok(
      Math.abs(entry.decDeg! - parseDecDeg(target.dec)) < 0.01,
      `${id}: Dec lệch khỏi đích bản đồ sâu`,
    );
    // Hai nơi nói khác nhau về cùng một thiên thể là lỗi — tên phải
    // trùng cả hai ngôn ngữ với tên của đích.
    assert.equal(entry.nameVi, target.name, `${id}: tên Việt lệch`);
    assert.equal(entry.nameEn, target.nameEn, `${id}: tên Anh lệch`);
  }
});

test("tìm kiếm gặp thiên thể sâu theo mã Messier, tên Anh và tên Việt", () => {
  const ids = (query: string) => searchCatalog(query).map((e) => e.id);
  assert.ok(ids("M31").includes("dso-m31"));
  assert.ok(ids("M42").includes("dso-m42"));
  assert.ok(ids("Andromeda").includes("dso-m31"));
  assert.ok(ids("Pleiades").includes("dso-m45"));
  assert.ok(ids("tinh van orion").includes("dso-m42"));
  assert.ok(ids("thien ha sombrero").includes("dso-m104"));
});

/* --- Vị trí thật bằng engine vendor, như astro.test.ts vẫn làm --- */

const require = createRequire(import.meta.url);
const engine = asAstronomy(
  require("../../../public/night-sky/astronomy.browser.js") as unknown,
);

const HA_NOI = { lat: 21.0285, lon: 105.8542 };
/** 22:30 giờ Hà Nội ngày 15/12/2026 — giữa mùa Lạp Hộ lên cao. */
const DECEMBER_LATE_EVENING = new Date("2026-12-15T15:30:00Z");

test("M42 từ Hà Nội tối tháng 12: qua kinh tuyến ở ~64° và đang lên cao", () => {
  const m42 = findCatalogEntry("dso-m42")!;
  const report = starReport(
    engine,
    m42.raHours!,
    m42.decDeg!,
    m42.distanceLy!,
    HA_NOI.lat,
    HA_NOI.lon,
    DECEMBER_LATE_EVENING,
  );
  assert.ok(report.rise instanceof Date);
  assert.ok(report.set instanceof Date);
  assert.ok(report.culmination !== null);
  // Đỉnh qua kinh tuyến ≈ 90° − |vĩ độ − xích vĩ| = 90 − |21,03 − (−5,39)|
  // ≈ 63,6° (±1,5 cho tiến động + khúc xạ, như mốc Vega trong astro.test).
  assert.ok(
    Math.abs(report.culmination.altitudeDeg - 63.6) < 1.5,
    `culmination=${report.culmination.altitudeDeg}`,
  );
  // 22:30 là sát giờ qua kinh tuyến của M42 giữa tháng 12 — độ cao
  // phải đã ở vùng cao của bầu trời, không phải sát chân trời.
  assert.ok(report.altitudeDeg > 40, `alt=${report.altitudeDeg}`);
});
