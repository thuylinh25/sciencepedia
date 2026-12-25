import { defineCloudflareConfig, getCloudflareContext } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

import { sendInBackground, serveStaleOnRevalidatedTag } from "./worker/serve-stale.mjs";

/**
 * OpenNext → Cloudflare Workers.
 *
 * Trước 2026-12-25 là `defineCloudflareConfig({})`: mọi lớp cache là "dummy",
 * nên trang đã dựng sẵn lúc build vẫn bị dựng lại ở mỗi lượt edge cache trống
 * và chạm trần 10 ms CPU gói Free → 503.
 *
 * - R2 giữ trang dựng sẵn + kết quả `unstable_cache`; `wrangler deploy` tự nạp.
 * - Cache interception trả trang từ R2 mà không khởi động Next. Đòi PPR tắt.
 * - Hàng đợi dựng lại nền qua Durable Object; thiếu nó thì trang hết hạn rơi
 *   về dựng đồng bộ.
 * - Tag cache để `revalidateArticles()` làm hết hạn được bản trong R2.
 */
const tagCache = doShardedTagCache({ baseShardSize: 4 });

const config = defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: doQueue,
  tagCache,
  enableCacheInterception: true,
});

// Chỉ lớp trả trang; `default.override` (server) giữ nguyên — xem serve-stale.mjs.
if (config.middleware?.external) {
  config.middleware.override = {
    ...config.middleware.override,
    incrementalCache: () => serveStaleOnRevalidatedTag(r2IncrementalCache, tagCache),
    queue: () => sendInBackground(doQueue, () => getCloudflareContext().ctx),
  };
}

export default config;
