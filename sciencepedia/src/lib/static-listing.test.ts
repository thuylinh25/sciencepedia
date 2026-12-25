import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

/**
 * Đọc `searchParams` ở trang danh mục/thẻ là cả route thành động, mỗi lượt mở
 * dựng lại trên Worker và chạm trần 10 ms CPU → 503 (88 trang, 2026-12-25).
 */
const app = path.join(import.meta.dirname, "../app/[locale]");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : full.endsWith(".tsx") ? [full] : [];
  });
}

for (const kind of ["categories", "tags"]) {
  test(`${kind}/[slug] không đọc searchParams, cookies hay headers`, () => {
    const sources = files(path.join(app, kind, "[slug]"));
    assert.ok(sources.some((file) => file.includes(path.join("page", "[page]"))));
    for (const file of sources) {
      const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      assert.doesNotMatch(code, /searchParams|cookies\(|headers\(|force-dynamic/, file);
    }
  });
}

test("/articles và /tools chỉ đọc searchParams ở route bộ lọc", () => {
  const read = (file: string) =>
    readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  const slugDir = path.join(app, "articles", "[slug]");
  const dynamic = [...files(path.join(app, "articles")), ...files(path.join(app, "tools"))]
    .filter((file) => !file.startsWith(slugDir))
    .filter((file) => /searchParams|cookies\(|headers\(|force-dynamic/.test(read(file)));
  assert.deepEqual(dynamic, [path.join(app, "articles", "filter", "page.tsx")]);
});
