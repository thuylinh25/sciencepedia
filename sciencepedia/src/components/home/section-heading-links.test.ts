import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Bốn tiêu đề mục công cụ trang chủ là text thường, không hyperlink
 * (Linh chốt 22/12/2026). `SectionHeading` có `href` thì tiêu đề vẫn
 * là liên kết ở các mục khác.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("bốn tiêu đề mục công cụ trang chủ là text thường", () => {
  const explore = read("src/components/home/interactive-explore.tsx");
  assert.match(explore, /id: "cosmos", icon: "🌌"/);
  assert.match(explore, /id: "earth", icon: "🌍"/);
  assert.match(explore, /id: "body", icon: "🧬"/);
  assert.match(explore, /id: "chemistry", icon: "⚛️"/);
  assert.doesNotMatch(explore, /href=\{world\.href\}/);
  // Thẻ công cụ vẫn bấm được.
  assert.match(explore, /<CardLink/);
});

test("SectionHeading có href thì tiêu đề là liên kết", () => {
  const heading = read("src/components/section-heading.tsx");
  assert.match(heading, /\{href \? \(/);
  assert.match(heading, /min-h-11/);
});

test("trang chủ không hiển thị mục Duyệt theo lĩnh vực", () => {
  const home = read("src/app/[locale]/page.tsx");
  assert.doesNotMatch(home, /browseCategories/);
});

test("trang Tế bào & phân tử không hiển thị mục Hành trình khám phá", () => {
  const hub = read("src/app/[locale]/micro-world/page.tsx");
  assert.doesNotMatch(hub, /JourneysRail/);
  assert.doesNotMatch(hub, /journeysTitle/);
  assert.match(hub, /<HubBrowser/);
});
