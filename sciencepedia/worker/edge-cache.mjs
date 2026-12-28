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

// Cửa sổ trả bản cũ kèm làm mới nền. Trước 2026-12-23 là 86400: khi lượt
// làm mới nền thất bại (chạm trần CPU/Hyperdrive), HTML cũ sống tới một
// ngày theo từng colo (đo Age 56.037s, Linh thấy bản cũ nhiều giờ sau
// deploy). 3600s: quá một giờ stale thì request kế tiếp render đồng bộ
// thay vì chờ nền mãi; stale-if-error vẫn giữ 86400 để render lỗi vẫn
// trả bản cũ thay vì 503.
export const EDGE_STALE_WINDOW_SECONDS = 7200;
export const EDGE_STALE_IF_ERROR_SECONDS = 86400;

// Trần tươi ở edge cho HTML/JSON công khai (không áp ảnh OG bất biến).
// cross_version_cache (wrangler.jsonc) giữ bản đệm qua deploy để colo
// không lạnh lại sau mỗi lần phát hành — nguyên nhân 503 chạm trần
// CPU tối 2026-12-21 — đổi lại HTML cũ có thể trỏ chunk JS đã bị
// thay. Trần 600s + SWR: quá 10 phút là trả bản cũ kèm làm mới nền,
// cửa sổ HTML cũ tối đa ~10 phút tươi + 1 giờ stale sau deploy thay vì trọn s-maxage (trần từng nâng 1800s đợt tối ưu CPU 22/12, hạ lại 600s 23/12 khi Linh chọn deploy hiện nhanh/đều; chi phí render nền bù bằng đệm truy vấn DB ở tầng query).
export const EDGE_FRESH_CAP_SECONDS = 1800;

// Trang công cụ/pháp lý/auth tĩnh có s-maxage 86400 nhưng trước đây cũng
// bị trần HTML 600s: đo production tối 23/12/2026 nhiều route Age
// 83.000–86.000s ở trạng thái EXPIRED/UPDATING, tức hết tươi + hết SWR
// 3600s từ lâu và lượt kế tiếp render đồng bộ. Nội dung các trang này
// chỉ đổi theo deploy; giữ tươi 6 giờ + SWR 2 giờ giảm mạnh render lại
// theo từng colo. Deploy xong thì deploy-refresh.mjs đánh dấu cũ các
// trang này, nên 6 giờ không còn là độ trễ của bản mới. Trang nội dung DB vẫn trần 1800s ở trên.
export const EDGE_STATIC_FRESH_CAP_SECONDS = 21600;

// Sàn tươi. Bản quá hạn lấy từ kho R2 mang `s-maxage=1` (OpenNext trả ngay và
// dựng lại ở nền); đệm đúng một giây thì mỗi giây lại chạy Worker một lượt.
export const EDGE_FRESH_FLOOR_SECONDS = 300;

const STATIC_HTML_PAGES = [
  "tools",
  "micro-world",
  "universe",
  "zoom",
  "milky-way",
  "night-sky",
  "space-map",
  "earth-live",
  "earth-climate",
  "earth-explorer",
  "earth-intelligence",
  "solar-system",
  "human-atlas",
  "periodic-table",
  "reaction-lab",
  "electron-configuration",
  "animal-cell",
  "contact",
  "privacy",
  "terms",
  "register",
  "forgot-password",
  "reset-password",
];
// Chỉ Thế giới vi mô có trang con (từng mô hình).
const STATIC_HTML_PATH = new RegExp(
  `^/(?:vi|en)/(?:${STATIC_HTML_PAGES.join("|")}|micro-world/.*)$`,
);

/**
 * Tiền tố đánh dấu cũ sau deploy (deploy-refresh.mjs): MỌI trang HTML, không
 * riêng trang công cụ. HTML cũ gọi tới tệp JS mà bản deploy mới đã xoá, nên
 * để nó sống tiếp là người xem gặp ChunkLoadError (trang chủ, 2026-12-28).
 */
export const HTML_PREFIXES = ["/vi", "/en"];

export function isStaticHtmlPath(pathname) {
  return STATIC_HTML_PATH.test(pathname);
}

const EXCLUDED_PATH =
  /^\/(?:api(?:\/|$)|(?:vi|en)\/(?:admin|profile|bookmarks|login)(?:\/|$))/;

// Trang tìm kiếm là HTML công khai (phiên đăng nhập đọc phía client,
// kết quả theo query string nằm trong khóa cache) nhưng Next trả
// private/no-store vì searchParams động — mỗi lượt tìm đều chạy
// Worker + DB. Đệm edge 900s như API tìm kiếm (2026-12-22, đợt tối
// ưu sâu sau khi Cloudflare lại báo chạm trần CPU).
export function isSearchPagePath(pathname) {
  return /^\/(?:vi|en)\/search$/.test(pathname);
}

// Danh sách nhà cung cấp đăng nhập là tĩnh theo cấu hình, không chứa
// dữ liệu người dùng; đệm 1 ngày thay vì chạy NextAuth mỗi lượt mở
// trang đăng nhập.
export function isAuthProvidersPath(pathname) {
  return pathname === "/api/auth/providers";
}

// Ngoại lệ duy nhất trong /api/: ảnh OG là nội dung công khai bất biến
// theo URL (title/category), sinh Satori tốn CPU hơn trần Free nên
// PHẢI đệm edge như trang ISR. Trước 2026-12-21 đường này bị ép
// no-store cùng mọi /api/* nên Cache Rule dashboard không ăn, crawler
// thỉnh thoảng nhận 503 (Worker bị dừng vì CPU).
export function isOgImagePath(pathname) {
  return pathname === "/api/og" || pathname.startsWith("/api/og/");
}

// API GET công khai tự khai s-maxage (không auth, không cookie): đệm
// edge như trang ISR. Trước 2026-12-22 mọi /api/* bị ép no-store nên
// mỗi lượt tìm kiếm/feed/danh sách bài đều chạy Worker + truy vấn DB,
// góp phần chạm trần CPU Free (1.970/13.360 lượt exceededCpu/24h).
// Chỉ khớp đúng các đường này; /api/articles/<id>/view, /api/glossary/
// <slug>/explain và mọi API còn lại vẫn no-store.
const PUBLIC_API_PATH =
  /^\/api\/(?:articles|search|feed\/verified|glossary\/[^/]+)$/;

export function isPublicApiPath(pathname) {
  return PUBLIC_API_PATH.test(pathname);
}

export function isEdgeCacheExcludedPath(pathname) {
  if (
    isOgImagePath(pathname) ||
    isPublicApiPath(pathname) ||
    isSearchPagePath(pathname) ||
    isAuthProvidersPath(pathname)
  )
    return false;
  return EXCLUDED_PATH.test(pathname);
}

/** TTL tươi (giây) từ s-maxage của Cache-Control, hoặc null. */
export function sMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return null;
  const match = /(?:^|,)\s*s-maxage=(\d+)/.exec(cacheControl);
  return match ? Number(match[1]) : null;
}

function withCdnCacheControl(response, value, { stripVary = false } = {}) {
  const headers = new Headers(response.headers);
  headers.set("cloudflare-cdn-cache-control", value);
  // Ảnh OG không phụ thuộc header điều hướng RSC của Next; Vary chứa
  // trường không chuẩn (rsc, next-router-*) khiến tầng cache bỏ qua
  // phản hồi. Chỉ gỡ cho OG, trang HTML giữ Vary RSC nguyên vẹn.
  if (stripVary) headers.delete("vary");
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
  const forcedTtl = isSearchPagePath(pathname)
    ? 900
    : isAuthProvidersPath(pathname) || pathname === "/manifest.webmanifest"
      ? 86400
      : null;
  if (forcedTtl === null && /\b(?:private|no-store)\b/.test(cacheControl))
    return response;

  const declared = forcedTtl ?? sMaxAgeSeconds(cacheControl);
  if (declared === null) return response;
  const ttl =
    response.headers.get("x-opennext-cache") === "STALE"
      ? Math.max(declared, EDGE_FRESH_FLOOR_SECONDS)
      : declared;

  const og = isOgImagePath(pathname);
  // Trần 600s chỉ cho HTML (HTML cũ trỏ chunk đã thay sau deploy).
  // API JSON/providers/sitemap/robots không mang chunk: giữ đúng TTL
  // route đã khai (providers 3600, search API 900, sitemap 3600,
  // robots 86400) thay vì render lại nền mỗi 10 phút theo từng colo.
  const uncapped =
    og ||
    isPublicApiPath(pathname) ||
    isAuthProvidersPath(pathname) ||
    pathname === "/sitemap.xml" ||
    pathname === "/robots.txt" ||
    pathname === "/manifest.webmanifest";
  const fresh = uncapped
    ? ttl
    : Math.min(
        ttl,
        isStaticHtmlPath(pathname)
          ? EDGE_STATIC_FRESH_CAP_SECONDS
          : EDGE_FRESH_CAP_SECONDS,
      );
  return withCdnCacheControl(
    response,
    `public, max-age=${fresh}, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`,
    // JSON API công khai cũng không phụ thuộc header RSC như ảnh OG.
    {
      stripVary:
        og ||
        isPublicApiPath(pathname) ||
        isAuthProvidersPath(pathname) ||
        pathname === "/manifest.webmanifest",
    },
  );
}
