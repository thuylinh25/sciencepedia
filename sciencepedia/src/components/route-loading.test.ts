import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

/**
 * DELTA-A6: `loading.tsx` không nhận params nên không biết locale.
 * Gọi next-intl server API không locale ở đó buộc đọc `headers()` —
 * dynamic API kéo mọi trang dưới segment xuống render động, HTML
 * `private, no-store`, mất prerender/ISR. Nhãn tải phải là chuỗi
 * song ngữ tĩnh (route-loading.tsx).
 */
test("DELTA-A6: loading.tsx không dùng next-intl server API", () => {
  const appDir = path.join(process.cwd(), "src/app");
  const loadingFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "loading.tsx") loadingFiles.push(full);
    }
  };
  walk(appDir);
  assert.ok(loadingFiles.length > 0);
  for (const file of loadingFiles) {
    const source = readFileSync(file, "utf8");
    assert.ok(
      !source.includes("next-intl/server"),
      `${path.relative(process.cwd(), file)} import next-intl/server — sẽ kéo segment xuống dynamic`,
    );
  }
  const routeLoading = readFileSync(
    path.join(process.cwd(), "src/components/route-loading.tsx"),
    "utf8",
  );
  assert.ok(!routeLoading.includes("next-intl/server"));
});
