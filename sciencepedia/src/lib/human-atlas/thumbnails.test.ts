import assert from "node:assert/strict";
import { test } from "node:test";

import { THUMB_STYLE, fingerprint } from "./thumbnail-cache";
import manifest from "./thumbnails.generated.json";
import { ATLAS_VIEWS, hasCard, viewById, viewParts } from "./views";

// Chạy: npx tsx --test src/lib/human-atlas/thumbnails.test.ts
//
// Chốt chặn lệch khoá của bản kê ảnh nướng sẵn — phần kiểm được KHÔNG cần
// mạng. Hai sự cố cùng một họ: nướng xong deploy lệch nhịp (2026-10-28) và
// dấu vân tính theo cách đóng gói khối (2026-12-09) đều làm bản kê khớp
// 0/214 mà repo không hề hay biết, thư viện góc nhìn kẹt "Đang dựng ảnh…"
// tới khi người đọc kêu. Đối chiếu với dữ liệu đang phát (đoạn vân mô hình
// theo nội dung) là việc của `scripts/check-thumb-keys.ts`; ở đây chặn
// phần lỗi nằm ngay trong repo: thiếu mục, mục thừa, khoá lệch định nghĩa.

const entries = manifest as Record<string, { key: string; file: string }>;
// Cùng bộ lọc với `thumbQueue` trong anatomy-scene: góc nhìn thật sự cần ảnh.
const usable = ATLAS_VIEWS.filter((v) => hasCard(v) && !v.missing && viewParts(v.id)).map(
  (v) => v.id,
);

test("mọi góc nhìn có thẻ đều có ảnh nướng sẵn trong bản kê", () => {
  const missing = usable.filter((id) => !(id in entries));
  assert.deepEqual(missing, []);
});

test("bản kê không còn mục của góc nhìn đã gỡ khỏi registry", () => {
  const usableSet = new Set(usable);
  const orphans = Object.keys(entries).filter((id) => !usableSet.has(id));
  assert.deepEqual(orphans, []);
});

test("khoá bản kê khớp THUMB_STYLE, một dấu vân mô hình chung và dấu vân từng góc nhìn", () => {
  const prints = new Set<string>();
  for (const [id, entry] of Object.entries(entries)) {
    const segments = entry.key.split(":");
    assert.equal(segments.length, 3, `${id}: khoá phải có 3 đoạn`);
    assert.equal(segments[0], String(THUMB_STYLE), `${id}: THUMB_STYLE lệch`);
    prints.add(segments[1]);
    const def = viewById(id);
    assert.ok(def, `${id}: không có định nghĩa góc nhìn`);
    assert.equal(
      segments[2],
      fingerprint(JSON.stringify([def, viewParts(id)])),
      `${id}: dấu vân góc nhìn lệch — định nghĩa hoặc mã mảnh đã đổi, phải nướng/regen lại`,
    );
  }
  assert.equal(prints.size, 1, "mọi khoá phải dùng chung một dấu vân mô hình");
});
