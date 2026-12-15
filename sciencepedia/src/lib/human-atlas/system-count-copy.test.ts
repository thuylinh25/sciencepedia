import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { REMOVED_SYSTEMS, SYSTEM_ORDER } from "./systems";

/**
 * Chữ ghi số hệ trong copy Atlas phải khớp số hệ DUYỆT ĐƯỢC thật.
 *
 * "Cơ quan cảm giác" bị gỡ khỏi bề mặt 2026-12-07 (REMOVED_SYSTEMS)
 * nhưng copy vẫn ghi "15 hệ" tới 2026-12-15, trong khi người đọc chỉ
 * duyệt được 14 hệ trong SYSTEM_ORDER. Test này suy con số từ chính
 * danh sách hệ để copy và dữ liệu không trôi khỏi nhau lần nữa: thêm/
 * gỡ một hệ khỏi bề mặt mà quên sửa chữ là test đỏ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

type AtlasMessages = {
  humanAtlas: {
    page: { intro: string };
    aboutSheet: { viewerText: string };
  };
};

test("copy Atlas: số hệ khớp SYSTEM_ORDER (hệ duyệt được), cả VI lẫn EN", () => {
  const browsable = SYSTEM_ORDER.length;
  // Hệ đã gỡ không được nằm trong thứ tự hiển thị — nếu không, con số
  // suy ra ở đây không còn là "số hệ duyệt được".
  for (const removed of REMOVED_SYSTEMS) {
    assert.ok(!SYSTEM_ORDER.includes(removed), removed);
  }

  const vi = JSON.parse(read("messages/vi.json")) as AtlasMessages;
  const en = JSON.parse(read("messages/en.json")) as AtlasMessages;

  for (const text of [vi.humanAtlas.page.intro, vi.humanAtlas.aboutSheet.viewerText]) {
    assert.ok(text.includes(`${browsable} hệ`), text);
    assert.ok(!text.includes(`${browsable + 1} hệ`), text);
  }
  for (const text of [en.humanAtlas.page.intro, en.humanAtlas.aboutSheet.viewerText]) {
    assert.ok(text.includes(`${browsable} systems`), text);
    assert.ok(!text.includes(`${browsable + 1} systems`), text);
  }
});
