// Worker bọc quanh OpenNext: thêm Cron Trigger cho thư nhắc bầu trời,
// còn lại chuyển thẳng cho Next handler.
//
// Lịch cron khai trong wrangler.jsonc ("0 1 * * *" = 08:00 ICT, khớp
// vercel.json). TRONG LÚC DUAL-RUN: chỉ bật cron ở MỘT phía. Vercel đang
// chạy lịch này ở production; bản Cloudflare preview giữ nguyên khai báo
// nhưng route tự từ chối khi thiếu CRON_SECRET — muốn Cloudflare nhận
// việc thì đặt CRON_SECRET ở đây VÀ gỡ crons khỏi vercel.json cùng một
// lượt deploy, nếu không người dùng nhận thư nhắc hai lần.
import handler from "../.open-next/worker.js";

export default {
  fetch: handler.fetch,

  async scheduled(_event, env, ctx) {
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
