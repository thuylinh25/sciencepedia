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
import {
  isImmutableStaticPath,
  withImmutableStaticCache,
} from "./cache-headers.mjs";
import { withEdgeCachePolicy } from "./edge-cache.mjs";
import { wwwRedirectUrl } from "./host-redirect.mjs";
import { pruneOldBuilds } from "./prune-builds.mjs";
import {
  anonymousSessionResponse,
  isAnonymousSessionRequest,
} from "./anonymous-session.mjs";
import {
  canonicalPublicUrl,
  earlyPublicResponse,
} from "./request-guard.mjs";

export default {
  // DELTA-A2: gắn cache bất biến cho `/_next/static/*` (asset mang dấu
  // vân nội dung) — lý do không sửa được ở next.config/_headers nằm ở
  // cache-headers.mjs. Mọi phản hồi khác đi qua nguyên vẹn.
  async fetch(request, env, ctx) {
    // www -> apex 308 trước mọi xử lý (host-redirect.mjs).
    const redirect = wwwRedirectUrl(request.url);
    if (redirect) return Response.redirect(redirect, 308);
    // Bot probe/favicon: trả lời nhỏ ngay, không render 404 Next.
    const early = earlyPublicResponse(request);
    if (early) return early;
    // Link chia sẻ kèm tracking/query đảo thứ tự về một khóa cache.
    const canonical = canonicalPublicUrl(request);
    if (canonical) return Response.redirect(canonical, 308);
    // Khách chưa đăng nhập: session chắc chắn null, không nạp Next.
    if (isAnonymousSessionRequest(request)) return anonymousSessionResponse();
    // wrangler run_worker_first đưa /_next/static/* vào Worker trước
    // Static Assets: tự phục vụ qua binding ASSETS (Next handler
    // không giữ file tĩnh trong bundle server) rồi gắn header.
    const { pathname } = new URL(request.url);
    if (isImmutableStaticPath(pathname) && env?.ASSETS?.fetch) {
      const asset = await env.ASSETS.fetch(request);
      return withImmutableStaticCache(request, asset);
    }
    const response = await handler.fetch(request, env, ctx);
    // Workers Cache (cache.enabled) đọc cloudflare-cdn-cache-control
    // lớp này gắn: trang ISR công khai được đệm ở edge kèm SWR/
    // stale-if-error, đường riêng tư ép no-store. Xem edge-cache.mjs.
    return withEdgeCachePolicy(
      request,
      withImmutableStaticCache(request, response),
    );
  },

  async scheduled(_event, env, ctx) {
    // Trước cổng CRON_OWNER: dọn kho cache là việc riêng của Cloudflare,
    // không liên quan phía nào gửi thư nhắc.
    if (env?.NEXT_INC_CACHE_R2_BUCKET) {
      ctx.waitUntil(
        pruneOldBuilds(env.NEXT_INC_CACHE_R2_BUCKET, env.NEXT_INC_CACHE_R2_PREFIX)
          .then((result) => console.log("[cache] dọn bản build cũ:", JSON.stringify(result)))
          .catch((error) => console.error("[cache] dọn bản build cũ lỗi:", error)),
      );
    }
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

// Durable Objects của OpenNext: hàng đợi dựng lại + tag cache (open-next.config.ts).
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "../.open-next/worker.js";
