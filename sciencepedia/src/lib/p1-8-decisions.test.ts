import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

/**
 * Kiểm toán kiến trúc 2026-12-14, P1-8 — ba trạng thái nửa vời đã
 * chốt (xem `docs/decisions/` ở gốc repo):
 *
 * 1. continue-explore: gỡ điểm ghi mồ côi (rail trang chủ đã bị chủ
 *    sản phẩm ra lệnh gỡ 2026-12-09; không gắn lại bề mặt trái lệnh).
 * 2. Theme: giao diện tối là chính thức duy nhất.
 * 3. ⌘K: khôi phục lối tắt bàn phím, gắn thật trong layout.
 *
 * Test quét mã này khoá cả ba để chúng không lặng lẽ quay lại trạng
 * thái nửa vời: ghi mà không đọc, palette không ai đổi được, comment
 * khẳng định tính năng sống trong khi không nơi nào gắn.
 */

const root = process.cwd();
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts"))
      out.push(full);
  }
  return out;
}

const allSource = sourceFiles(path.join(root, "src"))
  .map((file) => readFileSync(file, "utf8"))
  .join("\n");

test("P1-8/1: không còn điểm ghi tiến độ mồ côi continue-explore", () => {
  for (const rel of [
    "src/lib/progress.ts",
    "src/lib/continue-explore.ts",
    "src/components/article/mark-article-read.tsx",
  ]) {
    assert.equal(existsSync(path.join(root, rel)), false, `${rel} phải gỡ`);
  }
  for (const needle of [
    "markAtlasSystemVisited",
    "markArticleRead",
    "atlas-systems-visited",
    "articles-read",
    "useProgressSnapshot",
  ]) {
    assert.equal(allSource.includes(needle), false, `còn sót ${needle}`);
  }
});

test("P1-8/2: giao diện tối duy nhất — không plumbing đổi theme", () => {
  assert.equal(
    existsSync(path.join(root, "src/components/layout/theme-toggle.tsx")),
    false,
  );
  // Nhắc tên trong comment lịch sử thì được; import thì không.
  assert.equal(/from "next-themes"/.test(allSource), false);
  assert.equal(allSource.includes("ThemeToggle"), false);
  const layout = read("src/app/[locale]/layout.tsx");
  assert.ok(layout.includes("`dark ${"), "lớp dark gắn tĩnh trên <html>");
  const globals = read("src/app/globals.css");
  assert.equal(/^\.dark \{/m.test(globals), false, "không còn palette .dark");
  assert.ok(globals.includes("color-scheme: dark"));
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.equal(messages.common.theme, undefined);
    assert.equal(messages.common.themeLight, undefined);
  }
});

test("P1-8/3: ⌘K gắn thật trong layout, không chỉ trong comment", () => {
  const layout = read("src/app/[locale]/layout.tsx");
  assert.ok(layout.includes("<SearchCommandMount />"));
  const mount = read("src/components/search/search-command-mount.tsx");
  assert.ok(mount.includes("isSearchCommandShortcut"));
  assert.ok(mount.includes('addEventListener("keydown"'));
});
