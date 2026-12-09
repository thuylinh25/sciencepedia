import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { findCatalogEntry } from "./catalog";
import { CONSTELLATION_ID_BY_ABBR } from "./boundaries";
import { parseLinesJson } from "./learn-geometry";
import { LEARN_STARS } from "./learn-stars-data";
import {
  CATALOG_STAR_HIP,
  CONSTELLATION_STORIES,
  LEARN_LESSONS,
  NUMBERED_LESSONS,
  findLearnLesson,
  resolveLearnAnchor,
} from "./learn-content";
import { skyTargetForCatalogId } from "./story";
import { asAstronomy } from "./astro";
import { lessonTonight, tonightBandFor } from "./learn-tonight";

const require = createRequire(import.meta.url);
const figures = parseLinesJson(
  JSON.parse(
    readFileSync(
      require.resolve("../../../public/night-sky/lines_latin.json"),
      "utf8",
    ),
  ) as unknown,
);

const ABBR_BY_CONST_ID: Record<string, string> = Object.fromEntries(
  Object.entries(CONSTELLATION_ID_BY_ABBR).map(([abbr, id]) => [id, abbr]),
);

function wordCount(text: string): number {
  return text.trim().split(/\s+/).length;
}

test("lộ trình Phương án A: 12 bài đánh số / 14 chòm + bài mở đầu", () => {
  assert.equal(NUMBERED_LESSONS.length, 12);
  assert.deepEqual(
    NUMBERED_LESSONS.map((lesson) => lesson.number),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  const constellations = new Set(
    LEARN_LESSONS.flatMap((lesson) => lesson.constellationIds),
  );
  assert.equal(constellations.size, 14);
  assert.equal(LEARN_LESSONS.length, 13);
  assert.equal(findLearnLesson("orientation")?.number, null);
});

test("mọi chòm của lộ trình có thật trong danh mục và có hình nối", () => {
  for (const lesson of LEARN_LESSONS) {
    for (const constId of lesson.constellationIds) {
      const entry = findCatalogEntry(constId);
      assert.ok(entry, `${lesson.id}: ${constId} không có trong danh mục`);
      assert.equal(entry.type, "constellation");
      const abbr = ABBR_BY_CONST_ID[constId];
      assert.ok(abbr, `${constId} không có viết tắt IAU`);
      assert.ok(figures.get(abbr), `${constId} (${abbr}) không có hình nối`);
    }
    if (lesson.requires) {
      assert.ok(
        findLearnLesson(lesson.requires),
        `${lesson.id}: bài neo ${lesson.requires} không tồn tại`,
      );
      assert.ok(
        LEARN_LESSONS.indexOf(findLearnLesson(lesson.requires)!) <
          LEARN_LESSONS.indexOf(lesson),
        `${lesson.id}: bài neo phải đứng trước trong lộ trình`,
      );
    }
  }
});

test("14 đoạn kể song ngữ đều tồn tại, độ dài trong khung biên tập", () => {
  const ids = new Set(LEARN_LESSONS.flatMap((l) => l.constellationIds));
  assert.equal(Object.keys(CONSTELLATION_STORIES).length, 14);
  for (const constId of ids) {
    const story = CONSTELLATION_STORIES[constId];
    assert.ok(story, `thiếu đoạn kể cho ${constId}`);
    for (const lang of ["vi", "en"] as const) {
      const words = wordCount(story[lang]);
      assert.ok(
        words >= 80 && words <= 220,
        `${constId} (${lang}): ${words} từ — ngoài khung ~120–180`,
      );
    }
  }
});

test("mọi bài có đủ câu chữ song ngữ: vì sao, nhảy sao, nhiệm vụ", () => {
  for (const lesson of LEARN_LESSONS) {
    for (const field of ["whyVi", "whyEn", "hopVi", "hopEn"] as const) {
      assert.ok(
        wordCount(lesson[field]) >= 25,
        `${lesson.id}.${field} quá ngắn (${wordCount(lesson[field])} từ)`,
      );
    }
    assert.ok(lesson.tasks.length >= 1, `${lesson.id} thiếu nhiệm vụ chạm`);
    for (const task of lesson.tasks) {
      for (const field of [
        "promptVi", "promptEn", "hintVi", "hintEn", "factVi", "factEn",
      ] as const) {
        assert.ok(task[field].trim().length > 10, `${lesson.id}: ${field} rỗng`);
      }
    }
  }
});

test("sao neo giải được hết, và mọi sao neo/đích chạm là đỉnh thật của hình nối", () => {
  for (const lesson of LEARN_LESSONS) {
    for (const constId of lesson.constellationIds) {
      const refs = lesson.anchors[constId];
      assert.ok(refs?.length, `${lesson.id}: ${constId} thiếu sao neo`);
      const figure = figures.get(ABBR_BY_CONST_ID[constId])!;
      for (const ref of refs) {
        const anchor = resolveLearnAnchor(ref);
        assert.ok(anchor, `${lesson.id}: neo HIP ${ref.hip} không giải được`);
        assert.ok(
          figure.vertexHips.includes(ref.hip),
          `${lesson.id}: neo HIP ${ref.hip} không phải đỉnh của ${constId}`,
        );
        assert.ok(anchor.nameEn.length > 0 && anchor.magnitude < 4);
      }
    }
    for (const task of lesson.tasks) {
      const inSomeFigure = lesson.constellationIds.some((constId) =>
        figures
          .get(ABBR_BY_CONST_ID[constId])!
          .vertexHips.includes(task.hip),
      );
      assert.ok(
        inSomeFigure,
        `${lesson.id}: đích chạm HIP ${task.hip} không thuộc hình của bài`,
      );
    }
  }
});

test("số HIP của sao danh mục khớp toạ độ danh mục (sai lệch < 0,6°)", () => {
  for (const [starId, hip] of Object.entries(CATALOG_STAR_HIP)) {
    const entry = findCatalogEntry(starId);
    assert.ok(entry, `${starId} không có trong danh mục`);
    const star = LEARN_STARS[hip];
    assert.ok(star, `HIP ${hip} không có trong LEARN_STARS`);
    const dRa = Math.abs(star.raDeg - entry.raHours! * 15);
    const dDec = Math.abs(star.decDeg - entry.decDeg!);
    assert.ok(
      dRa < 0.6 && dDec < 0.6,
      `${starId}: lệch RA ${dRa.toFixed(2)}° / Dec ${dDec.toFixed(2)}°`,
    );
  }
});

test("đích Soi sâu của bài học ánh xạ được thật sang Bản đồ bầu trời sâu", () => {
  for (const lesson of LEARN_LESSONS) {
    for (const dsoId of lesson.deepSkyIds ?? []) {
      assert.ok(findCatalogEntry(dsoId), `${dsoId} không có trong danh mục`);
      assert.ok(
        skyTargetForCatalogId(dsoId),
        `${lesson.id}: ${dsoId} không ánh xạ được sang đích Soi sâu`,
      );
    }
  }
  // Hai bài có thiên thể sâu đã nối từ PR-C phải khai đúng.
  assert.deepEqual(findLearnLesson("orion")?.deepSkyIds, ["dso-m42"]);
  assert.deepEqual(findLearnLesson("taurus")?.deepSkyIds, ["dso-m45"]);
});

test("phân hạng tối nay theo độ cao cực đại", () => {
  assert.equal(tonightBandFor(80), "great");
  assert.equal(tonightBandFor(45), "great");
  assert.equal(tonightBandFor(44.9), "good");
  assert.equal(tonightBandFor(25), "good");
  assert.equal(tonightBandFor(24.9), "low");
  assert.equal(tonightBandFor(5.1), "low");
  assert.equal(tonightBandFor(5), "below");
  assert.equal(tonightBandFor(-10), "below");
});

const engine = asAstronomy(
  require("../../../public/night-sky/astronomy.browser.js") as unknown,
);
const HA_NOI = { lat: 21.0285, lon: 105.8542 };

test("tìm tối nay bằng engine thật: Lạp Hộ lên cao trong đêm tháng 12", () => {
  const orion = findCatalogEntry("const-orion")!;
  // 19:00 giờ Hà Nội ngày 08/12/2026.
  const tonight = lessonTonight(
    engine,
    HA_NOI.lat,
    HA_NOI.lon,
    orion.raHours!,
    orion.decDeg!,
    new Date("2026-12-08T12:00:00Z"),
  );
  assert.ok(
    tonight.maxAltDeg > 55 && tonight.maxAltDeg < 75,
    `maxAlt=${tonight.maxAltDeg}`,
  );
  assert.equal(tonight.band, "great");
  assert.ok(tonight.bestTime !== null);
});

test("tìm tối nay bằng engine thật: Thiên Yết không tìm được trong đêm tháng 12", () => {
  const scorpius = findCatalogEntry("const-scorpius")!;
  const tonight = lessonTonight(
    engine,
    HA_NOI.lat,
    HA_NOI.lon,
    scorpius.raHours!,
    scorpius.decDeg!,
    new Date("2026-12-08T12:00:00Z"),
  );
  // Thiên Yết ở gần Mặt Trời vào tháng 12: cửa sổ tối không có giờ
  // nào nó lên quá vài độ.
  assert.ok(tonight.maxAltDeg < 15, `maxAlt=${tonight.maxAltDeg}`);
  assert.ok(tonight.band === "low" || tonight.band === "below");
});
