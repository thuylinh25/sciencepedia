import assert from "node:assert/strict";
import { test } from "node:test";

import { createHeadingIdDeduper, extractHeadings } from "./utils";

test("heading trùng tên nhận hậu tố -2, -3 theo thứ tự (CONT-03)", () => {
  const headings = extractHeadings(
    ["## Ví dụ", "nội dung", "## Ví dụ", "## Kết luận", "### Ví dụ"].join("\n"),
  );
  assert.deepEqual(
    headings.map((h) => h.id),
    ["vi-du", "vi-du-2", "ket-luan", "vi-du-3"],
  );
});

test("h1 trùng tên vẫn chiếm một lượt đếm nhưng không vào mục lục", () => {
  const headings = extractHeadings("# Ví dụ\n\n## Ví dụ\n");
  assert.deepEqual(
    headings.map((h) => h.id),
    ["vi-du-2"],
  );
});

test("deduper: lần đầu giữ nguyên, các lần sau thêm hậu tố", () => {
  const dedupe = createHeadingIdDeduper();
  assert.equal(dedupe("a"), "a");
  assert.equal(dedupe("b"), "b");
  assert.equal(dedupe("a"), "a-2");
  assert.equal(dedupe("a"), "a-3");
});
