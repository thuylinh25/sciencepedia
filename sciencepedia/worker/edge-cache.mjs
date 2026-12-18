// Workers Cache (cache.enabled trong wrangler.jsonc) đứng TRƯỚC Worker:
// hit thì Cloudflare trả bản đệm, Worker không chạy — đây là lớp cứu
// trần CPU 10ms/request của gói Free (Error 1102, 2026-12-18).
// Cache API caches.default KHÔNG dùng được ở đây: tài liệu Cloudflare
// ghi rõ thao tác Cache API trên *.workers.dev không có tác dụng,
// trong khi Workers Cache đi theo Worker nên chạy cả trên workers.dev.
//
// Lớp này chỉ chỉnh header cho Workers Cache đọc, qua
// `cloudflare-cdn-cache-control` (Cloudflare tiêu thụ và gỡ khỏi phản
// hồi gửi khách; Cache-Control trình duyệt thấy giữ nguyên, Vercel
// không bị ảnh hưởng vì wrapper này chỉ chạy trên Cloudflare):
//
// 1. Trang công khai ISR (Cache-Control có s-maxage): đổi thành
//    max-age=<s-maxage> + stale-while-revalidate + stale-if-error.
//    Lý do: Workers Cache không phục vụ stale cho phản hồi mang
//    s-maxage dù có stale-while-revalidate — hết TTL là miss và
//    Worker render lại đồng bộ (đúng khoảnh khắc dễ 1102 nhất).
//    Với max-age + SWR, hết tươi vẫn trả bản cũ ngay và làm mới nền;
//    stale-if-error trả bản cũ khi lượt làm mới lỗi (1102/5xx).
//    TTL tươi giữ nguyên ý định s-maxage của Next, không kéo dài.
// 2. Đường riêng tư/động (/api/, admin, profile, bookmarks, login,
//    search): ép no-store ở tầng CDN làm lớp phòng thủ thứ hai, kể
//    cả khi một route lỡ trả s-maxage. Các route này hiện đã trả
//    `private, no-store` (đo production 2026-12-18) nên Workers
//    Cache tự bypass; header này khóa chặt thêm.
//
// Không đụng: phản hồi không 200, method khác GET/HEAD, phản hồi có
// Set-Cookie, Cache-Control private/no-store (đã bypass sẵn), asset
// bất biến /_next/static/* (cache-headers.mjs lo, max-age một năm).

export const EDGE_STALE_WINDOW_SECONDS = 86400;

const EXCLUDED_PATH =
  /^\/(?:api(?:\/|$)|(?:vi|en)\/(?:admin|profile|bookmarks|login|search)(?:\/|$))/;

export function isEdgeCacheExcludedPath(pathname) {
  return EXCLUDED_PATH.test(pathname);
}

/** TTL tươi (giây) từ s-maxage của Cache-Control, hoặc null. */
export function sMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return null;
  const match = /(?:^|,)\s*s-maxage=(\d+)/.exec(cacheControl);
  return match ? Number(match[1]) : null;
}

function withCdnCacheControl(response, value) {
  const headers = new Headers(response.headers);
  headers.set("cloudflare-cdn-cache-control", value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function withEdgeCachePolicy(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (response.status !== 200) return response;
  if (response.headers.has("set-cookie")) return response;

  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/_next/static/")) return response;

  if (isEdgeCacheExcludedPath(pathname)) {
    return withCdnCacheControl(response, "no-store");
  }

  const cacheControl = response.headers.get("cache-control") ?? "";
  if (/\b(?:private|no-store)\b/.test(cacheControl)) return response;

  const ttl = sMaxAgeSeconds(cacheControl);
  if (ttl === null) return response;

  return withCdnCacheControl(
    response,
    `public, max-age=${ttl}, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_WINDOW_SECONDS}`,
  );
}
