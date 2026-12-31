// DELTA-A2 (delta audit 2026-12-15): file tĩnh `/_next/static/*` trên
// Cloudflare phục vụ qua Workers Static Assets với
// `Cache-Control: public, max-age=0, must-revalidate` — trình duyệt
// kiểm tra lại MỌI chunk ở mỗi lượt thăm, trong khi Vercel đặt
// `max-age=31536000, immutable`. Tên file trong `/_next/static/` đều
// mang dấu vân nội dung của Next (chunk/CSS/font/media đều hash), nên
// đệm bất biến một năm là an toàn: nội dung đổi thì tên file đổi.
//
// Đường chính là `public/_headers` (OpenNext chép vào
// `.open-next/assets`, Static Assets áp header khi phục vụ) — đo
// live sau #458 cho thấy wrapper Worker KHÔNG thấy request chunk vì
// Static Assets phục vụ trước Worker, và `run_worker_first` làm
// hỏng Workers Builds (#459). Logic ở đây giữ làm lớp dự phòng nếu
// request chunk có đi qua Worker (preview/local), và test được bằng
// node --test như cron-guard. `next.config` headers() không chạm
// được asset tĩnh trên Cloudflare.

export const IMMUTABLE_STATIC_CACHE_CONTROL =
  "public, max-age=31536000, immutable";

/**
 * Đường dẫn có phải asset tĩnh mang dấu vân nội dung của Next không.
 * Chỉ đúng tiền tố `/_next/static/` — KHÔNG áp cho `/_next/image`
 * (đã tắt), `/_next/data` (JSON theo route, đổi theo nội dung) hay
 * file trong `public/` (tên không hash, đã có luật riêng cho
 * `/night-sky/` trong next.config).
 */
export function isImmutableStaticPath(pathname) {
  return pathname.startsWith("/_next/static/");
}

/**
 * Gắn header cache bất biến cho phản hồi asset tĩnh thành công (GET/HEAD, 200);
 * phản hồi redirect/partial giữ nguyên header gốc.
 *
 * Lỗi (404 của chunk không có ở phiên bản này) phải ép `no-store`, để nguyên là
 * không đủ: luật `/_next/static/*` trong `public/_headers` áp cả cho 404, nên edge
 * và trình duyệt nhớ "không có" suốt một năm (đo live 2026-12-31). Lúc deploy lan
 * dần, HTML mới gặp Worker cũ là chunk mới bị khoá 404 luôn.
 */
export function withImmutableStaticCache(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  const { pathname } = new URL(request.url);
  if (!isImmutableStaticPath(pathname)) return response;
  if (response.status >= 400) {
    const headers = new Headers(response.headers);
    headers.set("cache-control", "no-store");
    headers.set("cloudflare-cdn-cache-control", "no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
  if (response.status !== 200) return response;
  if (
    response.headers.get("cache-control") === IMMUTABLE_STATIC_CACHE_CONTROL
  ) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("cache-control", IMMUTABLE_STATIC_CACHE_CONTROL);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
