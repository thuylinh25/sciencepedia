import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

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

test("đúng một phía gửi thư nhắc bầu trời", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const owner = /"CRON_OWNER":\s*"(\w+)"/.exec(read("../wrangler.jsonc"))?.[1];
  const vercelSends = (JSON.parse(read("../vercel.json")).crons ?? []).some(
    (cron) => cron.path === "/api/cron/sky-reminders",
  );
  assert.ok(owner === "cloudflare" || owner === "vercel", `CRON_OWNER lạ: ${owner}`);
  assert.equal(vercelSends, owner === "vercel");
});
