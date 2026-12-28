/**
 * Sau mỗi lần deploy: đánh dấu bản đệm edge của mọi trang HTML là "đã cũ".
 *
 * Bản đệm sống qua deploy (`cross_version_cache`): trang công cụ tới 6 giờ, trang
 * nội dung tới 30 phút. Không có bước này thì người xem thấy trang cũ (/zoom), và
 * tệ hơn, trang cũ gọi tới tệp JS đã bị xoá nên hỏng hẳn (trang chủ) — cả hai đều
 * đo thật ngày 2026-12-28.
 *
 * `invalidate` chứ KHÔNG `purge`: purge xoá hẳn, mọi colo lạnh cùng lúc và lượt đầu
 * chạm trần CPU gói Free → 503, đúng sự cố 21/12. Invalidate giữ bản cũ để
 * stale-while-revalidate / stale-if-error còn cái mà trả.
 *
 * Không cần khoá bí mật: lệnh chỉ chạy khi người gọi nêu đúng mã phiên bản đang chạy
 * và tối đa MAX_PER_VERSION lần mỗi phiên bản, nên gọi bừa không làm lạnh cache được.
 * Bắt khớp phiên bản còn chặn bản CŨ (deploy lan dần) nhận lệnh rồi đệm lại trang cũ.
 */
import { HTML_PREFIXES } from "./edge-cache.mjs";

export const DEPLOY_REFRESH_PATH = "/__deploy/refresh";
export const MAX_PER_VERSION = 3;
const reply = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

/** Trả Response nếu đây là lệnh làm mới, ngược lại null. */
export async function deployRefreshResponse(request, env, ctx) {
  const url = new URL(request.url);
  if (url.pathname !== DEPLOY_REFRESH_PATH) return null;
  if (request.method !== "POST") return reply(405, { error: "chỉ nhận POST" });

  const running = env?.CF_VERSION_METADATA?.id;
  const bucket = env?.NEXT_INC_CACHE_R2_BUCKET;
  if (!running || !bucket || typeof ctx?.cache?.invalidate !== "function") {
    return reply(501, { error: "thiếu binding hoặc Workers Cache chưa bật" });
  }
  if (url.searchParams.get("version") !== running) {
    return reply(409, { error: "phiên bản đang chạy khác phiên bản được gọi" });
  }

  // Ngoài tiền tố `incremental-cache/` nên prune-builds.mjs không đụng tới.
  const key = `deploy-refresh/${running}`;
  const used = Number((await (await bucket.get(key))?.text()) ?? 0);
  if (used >= MAX_PER_VERSION) return reply(429, { error: "đã làm mới đủ số lần" });
  await bucket.put(key, String(used + 1));

  const result = await ctx.cache.invalidate({ pathPrefixes: HTML_PREFIXES });
  if (!result?.success) return reply(502, { error: "Cloudflare từ chối", errors: result?.errors ?? [] });
  return reply(200, { refreshed: HTML_PREFIXES });
}
