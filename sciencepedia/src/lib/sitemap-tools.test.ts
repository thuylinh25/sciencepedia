import { test } from "node:test";
import assert from "node:assert/strict";

import { SITE_TOOLS } from "./site-tools";
import { MODEL_SITEMAP_ENTRIES, TOOL_SITEMAP_ENTRIES } from "./sitemap-tools";
import { MICRO_MODELS } from "./micro-world";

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


/**
 * Kiểm toán kiến trúc 2026-12-14 (P1-1): danh sách mô hình chép tay trong
 * `sitemap.ts` thiếu 5/32 mô hình mới nhất. Nay mục mô hình suy ra từ
 * `MICRO_MODELS` — test này giữ phép suy ra: mọi mô hình live có trang
 * phải có đúng một mục sitemap, không mục nào trỏ ra ngoài registry.
 */
test("mọi mô hình vi mô live đều có mặt trong sitemap, đúng một lần", () => {
  const hrefs = MODEL_SITEMAP_ENTRIES.map((entry) => entry.href);
  assert.equal(new Set(hrefs).size, hrefs.length, "mục sitemap mô hình trùng nhau");
  const live = MICRO_MODELS.filter((m) => m.status === "live" && m.href);
  assert.equal(hrefs.length, live.length, "số mục sitemap phải bằng số mô hình live");
  for (const model of live) {
    assert.ok(hrefs.includes(model.href as string), `thiếu ${model.href} trong sitemap`);
  }
});

test("mục sitemap mô hình không chứa đường dẫn ngoài MICRO_MODELS", () => {
  const known = new Set(
    MICRO_MODELS.filter((m) => m.href).map((m) => m.href as string),
  );
  for (const entry of MODEL_SITEMAP_ENTRIES) {
    assert.ok(known.has(entry.href), `${entry.href} không có trong MICRO_MODELS`);
  }
});
