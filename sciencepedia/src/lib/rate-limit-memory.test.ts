import { test } from "node:test";
import assert from "node:assert/strict";

import { rateLimit } from "./rate-limit-memory";

/**
 * Rate limit RAM (audit P2-6) — backend của /api/search và các view
 * counter. Mỗi test dùng khoá riêng vì bộ đếm sống trong tiến trình.
 * Backend Postgres (`rateLimitShared`) không test ở đây: nó cần CSDL
 * thật, và khi CSDL lỗi nó hạ xuống đúng hàm này.
 */

let seq = 0;
const key = () => `test-${++seq}`;

test("cho qua đúng limit lần, remaining giảm dần về 0", () => {
  const k = key();
  assert.deepEqual(rateLimit(k, { limit: 3, windowMs: 60_000 }), {
    ok: true,
    remaining: 2,
    retryAfterMs: 0,
  });
  assert.equal(rateLimit(k, { limit: 3, windowMs: 60_000 }).remaining, 1);
  assert.equal(rateLimit(k, { limit: 3, windowMs: 60_000 }).remaining, 0);
});

test("vượt limit thì chặn, retryAfterMs dương và không vượt cửa sổ", () => {
  const k = key();
  rateLimit(k, { limit: 1, windowMs: 60_000 });
  const blocked = rateLimit(k, { limit: 1, windowMs: 60_000 });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterMs > 0);
  assert.ok(blocked.retryAfterMs <= 60_000);
});

test("khoá khác nhau đếm độc lập", () => {
  const a = key();
  const b = key();
  rateLimit(a, { limit: 1, windowMs: 60_000 });
  assert.equal(rateLimit(a, { limit: 1, windowMs: 60_000 }).ok, false);
  assert.equal(rateLimit(b, { limit: 1, windowMs: 60_000 }).ok, true);
});

test("hết cửa sổ thì bộ đếm reset", async () => {
  const k = key();
  assert.equal(rateLimit(k, { limit: 1, windowMs: 20 }).ok, true);
  assert.equal(rateLimit(k, { limit: 1, windowMs: 20 }).ok, false);
  await new Promise((resolve) => setTimeout(resolve, 30));
  const after = rateLimit(k, { limit: 1, windowMs: 20 });
  assert.equal(after.ok, true);
  assert.equal(after.remaining, 0);
});

test("mặc định limit 20/phút khi không truyền options", () => {
  const k = key();
  const first = rateLimit(k);
  assert.equal(first.ok, true);
  assert.equal(first.remaining, 19);
});
