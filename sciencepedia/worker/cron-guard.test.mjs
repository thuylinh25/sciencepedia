import { test } from "node:test";
import assert from "node:assert/strict";

import { shouldRunScheduledCron } from "./cron-guard.mjs";

// Batch 0 (delta audit A3): cron nhắc sao chỉ được chạy ở MỘT phía.
// Mặc định (chưa đặt cờ / cờ = vercel) phía Cloudflare phải no-op kể cả
// khi CRON_SECRET đã có mặt trên Worker.

test("mặc định chưa đặt CRON_OWNER thì không chạy", () => {
  assert.equal(shouldRunScheduledCron({}), false);
  assert.equal(shouldRunScheduledCron(undefined), false);
  assert.equal(
    shouldRunScheduledCron({ CRON_SECRET: "da-dat-secret" }),
    false,
  );
});

test("CRON_OWNER=vercel thì không chạy phía Cloudflare", () => {
  assert.equal(shouldRunScheduledCron({ CRON_OWNER: "vercel" }), false);
});

test("chỉ CRON_OWNER=cloudflare mới chạy", () => {
  assert.equal(shouldRunScheduledCron({ CRON_OWNER: "cloudflare" }), true);
  assert.equal(shouldRunScheduledCron({ CRON_OWNER: "Cloudflare" }), false);
  assert.equal(shouldRunScheduledCron({ CRON_OWNER: "cloudflare " }), false);
});
