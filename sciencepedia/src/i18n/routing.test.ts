import assert from "node:assert/strict";
import test from "node:test";

import { routing } from "./routing";

test("DELTA-A6: locale đọc từ URL, không cookie NEXT_LOCALE", () => {
  // localePrefix "always" + localeDetection false nghĩa là cookie
  // không quyết định gì; để middleware Set-Cookie ở mọi lượt thăm đầu
  // chỉ chặn CDN đệm HTML dùng chung cho khách ẩn danh.
  assert.equal(routing.localePrefix, "always");
  assert.equal(routing.localeDetection, false);
  assert.equal(routing.localeCookie, false);
});
