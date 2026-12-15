// Worker bọc quanh OpenNext: thêm Cron Trigger cho thư nhắc bầu trời,
// còn lại chuyển thẳng cho Next handler.
//
// Lịch cron khai trong wrangler.jsonc ("0 1 * * *" = 08:00 ICT, khớp
// vercel.json). TRONG LÚC DUAL-RUN: chỉ MỘT phía được gửi. Cổng cứng ở
// cron-guard.mjs: scheduled() no-op trừ khi biến runtime
// CRON_OWNER="cloudflare" (mặc định "vercel" trong wrangler.jsonc) —
// đặt CRON_SECRET lên Worker một mình KHÔNG còn đủ để bật gửi trùng.
// Cắt chuyển: đặt CRON_SECRET + CRON_OWNER="cloudflare" ở Worker VÀ gỡ
// crons khỏi vercel.json cùng một lượt deploy. Xem
// docs/cloudflare-migration.md.
import handler from "../.open-next/worker.js";
import { shouldRunScheduledCron } from "./cron-guard.mjs";

export default {
  fetch: handler.fetch,

  async scheduled(_event, env, ctx) {
    if (!shouldRunScheduledCron(env)) {
      console.log(
        "[cron] bỏ qua phía Cloudflare: CRON_OWNER=" +
          JSON.stringify(env?.CRON_OWNER ?? null) +
          " (Vercel đang là phía gửi thư nhắc)",
      );
      return;
    }
    const url = new URL("/api/cron/sky-reminders", "https://sciencepedia.internal");
    const request = new Request(url, {
      headers: env.CRON_SECRET
        ? { authorization: `Bearer ${env.CRON_SECRET}` }
        : {},
    });
    ctx.waitUntil(handler.fetch(request, env, ctx));
  },
};

// Durable Objects của OpenNext (nếu config bật cache/queue sau này).
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";
