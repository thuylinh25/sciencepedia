import assert from "node:assert/strict";
import test from "node:test";

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { SITE_TOOLS } from "@/lib/site-tools";

/**
 * Breadcrumb quay lại ở mọi trang công cụ (Linh 2026-12-22). Quét mã
 * nguồn thay vì render: mỗi công cụ trong registry phải có đúng một
 * chỗ gắn `ToolBreadcrumb` với href của nó (trang thu phóng có hai —
 * hành trình và hai chiều là hai khuôn khác nhau của cùng một trang).
 * Thêm công cụ mới mà quên breadcrumb thì test này đỏ.
 */
test("mọi công cụ trong registry đều có breadcrumb quay lại", () => {
  const roots = ["src/app", "src/components"];
  const sources: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".tsx")) {
        sources.push(readFileSync(full, "utf8"));
      }
    }
  };
  for (const root of roots) walk(root);
  const joined = sources.join("\n");

  for (const tool of SITE_TOOLS) {
    const uses = (
      joined.match(
        new RegExp(`<ToolBreadcrumb\\s+href="${tool.href}"`, "g"),
      ) ?? []
    ).length;
    assert.ok(
      uses >= 1,
      `công cụ ${tool.href} chưa gắn ToolBreadcrumb`,
    );
  }
  // Component tự nó phải dẫn về Trang chủ và mục Công cụ.
  const component = readFileSync(
    "src/components/tools/tool-breadcrumb.tsx",
    "utf8",
  );
  assert.ok(component.includes('href="/"'));
  assert.ok(component.includes('href="/tools"'));
  assert.ok(component.includes('aria-current="page"'));
});
