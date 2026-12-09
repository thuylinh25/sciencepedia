import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import {
  parseLinesJson,
  projectFigure,
  starRadiusForMag,
  traceOrder,
  type FigureSegment,
} from "./learn-geometry";
import { LEARN_STARS } from "./learn-stars-data";

const require = createRequire(import.meta.url);
const linesData = JSON.parse(
  readFileSync(
    require.resolve("../../../public/night-sky/lines_latin.json"),
    "utf8",
  ),
) as unknown;

const figures = parseLinesJson(linesData);

test("lines_latin.json đọc được đủ 88 chòm", () => {
  assert.equal(figures.size, 88);
});

test("14 chòm của lộ trình đều có hình nối và đủ sao để chiếu", () => {
  for (const abbr of [
    "UMa", "UMi", "Cas", "Ori", "Tau", "Gem", "CMa",
    "Leo", "Boo", "Vir", "Sco", "Lyr", "Cyg", "Aql",
  ]) {
    const figure = figures.get(abbr);
    assert.ok(figure, `thiếu hình ${abbr}`);
    for (const hip of figure.vertexHips) {
      assert.ok(LEARN_STARS[hip], `${abbr}: thiếu sao HIP ${hip}`);
    }
    const projected = projectFigure(figure, LEARN_STARS);
    assert.equal(projected.points.size, figure.vertexHips.length);
    for (const point of projected.points.values()) {
      assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y));
      assert.ok(point.x >= 0 && point.x <= 100, `x=${point.x}`);
      assert.ok(point.y >= 0 && point.y <= projected.height);
    }
    assert.ok(projected.height >= 54 && projected.height <= 160);
  }
});

test("traceOrder giữ đủ đoạn, không trùng, không bịa", () => {
  const key = ([a, b]: FigureSegment) => `${Math.min(a, b)}-${Math.max(a, b)}`;
  for (const figure of figures.values()) {
    const ordered = traceOrder(figure.segments);
    assert.equal(ordered.length, figure.segments.length);
    assert.deepEqual(
      ordered.map(key).sort(),
      figure.segments.map(key).sort(),
    );
  }
});

test("traceOrder đi liền nét khi hình là một chuỗi (Thiên Hậu)", () => {
  const cas = figures.get("Cas")!;
  const ordered = traceOrder(cas.segments);
  // Chuỗi 8886–6686–4427–3179–746: thứ tự vẽ phải là chính chuỗi đó
  // (theo một trong hai chiều), không nhảy đoạn.
  for (let i = 1; i < ordered.length; i++) {
    const prev = new Set(ordered[i - 1]);
    assert.ok(
      prev.has(ordered[i][0]) || prev.has(ordered[i][1]),
      `đoạn ${i} không nối tiếp đoạn trước`,
    );
  }
});

test("traceOrder tham lam liên thông: đoạn mới luôn chạm phần đã vẽ khi còn đoạn nối được", () => {
  for (const abbr of ["UMa", "Ori", "CMa", "Vir"]) {
    const figure = figures.get(abbr)!;
    const ordered = traceOrder(figure.segments);
    const drawn = new Set<number>(ordered[0]);
    const remaining = [...figure.segments];
    remaining.splice(
      remaining.findIndex(
        (s) => s === ordered[0] || (s[0] === ordered[0][0] && s[1] === ordered[0][1]),
      ),
      1,
    );
    for (let i = 1; i < ordered.length; i++) {
      const segment = ordered[i];
      const touches = drawn.has(segment[0]) || drawn.has(segment[1]);
      const anyRemainingTouches = remaining.some(
        (s) => drawn.has(s[0]) || drawn.has(s[1]),
      );
      assert.ok(
        touches || !anyRemainingTouches,
        `${abbr}: đoạn ${i} nhảy trong khi vẫn còn đoạn nối được`,
      );
      drawn.add(segment[0]);
      drawn.add(segment[1]);
      const idx = remaining.indexOf(segment);
      if (idx >= 0) remaining.splice(idx, 1);
    }
  }
});

test("phép chiếu giữ hướng trời thật: sao phía đông nằm bên trái", () => {
  // Lạp Hộ: Betelgeuse (RA 88,79°) ở phía ĐÔNG so với Rigel (RA
  // 78,63°) — trên màn hình sơ đồ (như ngước nhìn trời) Betelgeuse
  // phải ở bên TRÁI Rigel; và Betelgeuse (Dec +7,4°) cao hơn Rigel
  // (Dec −8,2°) nên nằm TRÊN.
  const projected = projectFigure(figures.get("Ori")!, LEARN_STARS);
  const betelgeuse = projected.points.get(27989)!;
  const rigel = projected.points.get(24436)!;
  assert.ok(betelgeuse.x < rigel.x, "Betelgeuse phải trái Rigel");
  assert.ok(betelgeuse.y < rigel.y, "Betelgeuse phải trên Rigel");
});

test("bán kính sao giảm theo cấp sao và bị kẹp hai đầu", () => {
  assert.ok(starRadiusForMag(-1.46) > starRadiusForMag(2));
  assert.ok(starRadiusForMag(2) > starRadiusForMag(5));
  assert.ok(starRadiusForMag(-10) <= 2.6);
  assert.ok(starRadiusForMag(12) >= 0.85);
});

test("parseLinesJson chịu dữ liệu hỏng mà không sập", () => {
  assert.equal(parseLinesJson(null).size, 0);
  assert.equal(parseLinesJson({}).size, 0);
  assert.equal(parseLinesJson({ lines: "x" }).size, 0);
  assert.equal(parseLinesJson({ lines: [["Xx"]] }).size, 0);
});
