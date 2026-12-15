import { test } from "node:test";
import assert from "node:assert/strict";

import { atLeast, ROLES } from "./roles";

/**
 * Ma trận quyền tối thiểu đứng sau `requireRole` (audit P2-6).
 * `rbac.ts` kéo theo auth/prisma nên không test trực tiếp ở đây;
 * phần quyết định thuần — thứ hạng USER < EDITOR < ADMIN — nằm ở
 * `roles.ts` và được khoá tại đây để đổi thứ hạng là test đỏ ngay.
 */

test("ADMIN qua mọi cổng, EDITOR qua EDITOR/USER, USER chỉ qua USER", () => {
  assert.equal(atLeast("ADMIN", "ADMIN"), true);
  assert.equal(atLeast("ADMIN", "EDITOR"), true);
  assert.equal(atLeast("ADMIN", "USER"), true);

  assert.equal(atLeast("EDITOR", "ADMIN"), false);
  assert.equal(atLeast("EDITOR", "EDITOR"), true);
  assert.equal(atLeast("EDITOR", "USER"), true);

  assert.equal(atLeast("USER", "ADMIN"), false);
  assert.equal(atLeast("USER", "EDITOR"), false);
  assert.equal(atLeast("USER", "USER"), true);
});

test("chưa đăng nhập (null/undefined) không qua cổng nào", () => {
  for (const required of ROLES) {
    assert.equal(atLeast(null, required), false);
    assert.equal(atLeast(undefined, required), false);
  }
});

test("ROLES liệt kê đủ ba vai theo thứ tự tăng dần", () => {
  assert.deepEqual(ROLES, ["USER", "EDITOR", "ADMIN"]);
});
