import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Tiêu đề mục trang chủ phải bấm được khi mục có trang đích
 * (2026-12-18: "tiêu đề thế giới vi mô đang không bấm được").
 *
 * Ba tiêu đề thế giới trong lưới khám phá trỏ tới trải nghiệm chủ lực
 * của từng thế giới; `SectionHeading` có `href` thì chính tiêu đề là
 * liên kết, không chỉ dòng "Xem tất cả" bên cạnh.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("bốn tiêu đề mục trang chủ đều có href đích", () => {
  const explore = read("src/components/home/interactive-explore.tsx");
  assert.match(explore, /id: "cosmos", icon: "🌌", href: "\/solar-system"/);
  assert.match(explore, /id: "earth", icon: "🌍", href: "\/earth-live"/);
  assert.match(explore, /id: "body", icon: "🧬", href: "\/human-atlas"/);
  assert.match(explore, /id: "chemistry", icon: "⚛️", href: "\/periodic-table"/);
  // Tiêu đề render qua Link với vùng chạm tối thiểu 44px.
  assert.match(explore, /href=\{world\.href\}/);
  assert.match(explore, /min-h-11/);
});

test("SectionHeading có href thì tiêu đề là liên kết", () => {
  const heading = read("src/components/section-heading.tsx");
  assert.match(heading, /\{href \? \(/);
  assert.match(heading, /min-h-11/);
});

test("mục danh mục trang chủ trỏ tới /categories", () => {
  const home = read("src/app/[locale]/page.tsx");
  assert.match(home, /browseCategories[\s\S]{0,200}href="\/categories"/);
});
