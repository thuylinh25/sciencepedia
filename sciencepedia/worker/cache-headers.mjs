// DELTA-A2 (delta audit 2026-12-15): file tĩnh `/_next/static/*` trên
// Cloudflare phục vụ qua Workers Static Assets với
// `Cache-Control: public, max-age=0, must-revalidate` — trình duyệt
// kiểm tra lại MỌI chunk ở mỗi lượt thăm, trong khi Vercel đặt
// `max-age=31536000, immutable`. Tên file trong `/_next/static/` đều
// mang dấu vân nội dung của Next (chunk/CSS/font/media đều hash), nên
// đệm bất biến một năm là an toàn: nội dung đổi thì tên file đổi.
//
// Vì sao sửa ở Worker bọc chứ không ở `next.config` headers() hay
// `public/_headers`: asset tĩnh trên Cloudflare được binding ASSETS
// phục vụ TRƯỚC khi tới Next handler, nên headers() của Next không
// chạm được vào chúng; còn `_headers` trong thư mục asset do OpenNext
// sinh ra (`.open-next/assets`) không phải file ta kiểm soát — đặt
// `public/_headers` phụ thuộc việc OpenNext có chép nó qua hay không.
// Worker bọc (`worker/index.mjs`) là điểm duy nhất chắc chắn thấy mọi
// phản hồi, và logic ở đây test được bằng node --test như cron-guard.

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
 * Gắn header cache bất biến cho phản hồi asset tĩnh thành công.
 * Chỉ GET/HEAD + status 200: lỗi 404 của một chunk cũ (deploy mới đã
 * xoá file) tuyệt đối không được đệm bất biến, và phản hồi redirect/
 * partial cũng giữ nguyên header gốc.
 */
export function withImmutableStaticCache(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (response.status !== 200) return response;
  const { pathname } = new URL(request.url);
  if (!isImmutableStaticPath(pathname)) return response;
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
