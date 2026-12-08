import { test } from "node:test";
import assert from "node:assert/strict";

import { SITE_TOOLS } from "./site-tools";
import { TOOL_SITEMAP_ENTRIES } from "./sitemap-tools";

/**
 * Kiểm toán 2026-12-08 (C4): `/night-sky` vắng mặt trong sitemap dù là công
 * cụ flagship. `sitemap.ts` dựng các mục công cụ từ `TOOL_SITEMAP_ENTRIES`,
 * và danh sách đó suy ra từ `SITE_TOOLS` — test này giữ phép suy ra nguyên
 * vẹn: mọi công cụ trong registry phải có đúng một mục sitemap.
 *
 * (Không gọi thẳng `sitemap()` ở đây: module route kéo theo `server-only`
 * và Prisma, không nạp được trong test runner thường. Thứ có thể hỏng lặng
 * lẽ là phép suy ra này, nên đó là thứ test giữ.)
 */
test("mọi công cụ trong SITE_TOOLS đều có mặt trong sitemap, đúng một lần", () => {
  const hrefs = TOOL_SITEMAP_ENTRIES.map((entry) => entry.href);
  assert.equal(new Set(hrefs).size, hrefs.length, "mục sitemap trùng nhau");
  for (const tool of SITE_TOOLS) {
    assert.ok(hrefs.includes(tool.href), `thiếu ${tool.href} trong sitemap`);
  }
});

test("mục sitemap công cụ không chứa đường dẫn ngoài registry", () => {
  const known = new Set<string>(SITE_TOOLS.map((tool) => tool.href));
  for (const entry of TOOL_SITEMAP_ENTRIES) {
    assert.ok(known.has(entry.href), `${entry.href} không có trong SITE_TOOLS`);
  }
});
