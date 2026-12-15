import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// Hồi quy 2026-12-15: SceneLabel từng dùng createPortal(children, inner)
// ngay trong cây R3F. Reconciler của R3F hiểu thẻ DOM (<span>) là đối
// tượng THREE và ném "Span is not part of the THREE namespace", sập cả
// cảnh Vũ Trụ/Ngân Hà/Hệ Mặt Trời vào SceneErrorBoundary trên Cloudflare.
// Nội dung nhãn phải render bằng React root DOM riêng như drei <Html>.
test("scene-label: nhãn render bằng createRoot riêng, không createPortal trong cây R3F", () => {
  const source = readFileSync(
    new URL("./scene-label.tsx", import.meta.url),
    "utf8",
  );
  assert.ok(
    !/createPortal\s*\(/.test(source),
    "không dùng createPortal trong cây R3F",
  );
  assert.match(source, /createRoot\(inner\)/);
});
