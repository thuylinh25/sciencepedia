// Chặn/canonical hoá request công khai trước khi nạp Next.
//
// Production 23/12/2026: bot probe /wp-login.php, /.env, /favicon.ico
// đều render trang 404 Next ~128KB (BYPASS, 2,3–4,1s qua proxy đo),
// còn link chia sẻ kèm utm_*/fbclid tạo khóa Workers Cache riêng cho
// cùng một HTML. Lớp này trả lời các đường chắc chắn không tồn tại
// bằng phản hồi nhỏ có thể đệm edge, và đưa URL công khai về một dạng
// canonical duy nhất (bỏ tham số tracking, sắp xếp query) để tăng hit.

const TRACKING_PARAM =
  /^(?:utm_.+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|igshid|_hsenc|_hsmi)$/i;

const PRIVATE_PATH =
  /^\/(?:api(?:\/|$)|(?:vi|en)\/(?:admin|profile|bookmarks|login|random)(?:\/|$))/;

const PUBLIC_API_PATH =
  /^\/api\/(?:articles|search|feed\/verified|glossary\/[^/]+|og(?:\/.*)?|auth\/providers)$/;

const PROBE_PATH =
  /^\/(?:wp-admin|wp-content|wp-includes|wp-login\.php|xmlrpc\.php|phpmyadmin|pma|adminer|cgi-bin|vendor\/phpunit|\.env(?:\..*)?|\.git(?:\/.*)?|\.aws(?:\/.*)?|\.svn(?:\/.*)?|config\.php|configuration\.php|settings\.php|backup\.(?:sql|zip|tar|gz)|db\.sql|dump\.sql)(?:\/|$)/i;

const PROBE_EXTENSION = /\.(?:php\d?|aspx?|jsp|jspx|cgi|pl|py|rb|sh|sql|bak|old|swp)$/i;

export function isProbePath(pathname) {
  return PROBE_PATH.test(pathname) || PROBE_EXTENSION.test(pathname);
}

export function canonicalPublicUrl(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  const publicApi = PUBLIC_API_PATH.test(url.pathname);
  if (!publicApi && PRIVATE_PATH.test(url.pathname)) return null;
  if (isProbePath(url.pathname)) return null;

  const entries = [...url.searchParams.entries()]
    .filter(([key]) => !TRACKING_PARAM.test(key))
    .sort(([aKey, aValue], [bKey, bValue]) =>
      aKey === bKey ? aValue.localeCompare(bValue) : aKey.localeCompare(bKey),
    );
  const search = new URLSearchParams(entries).toString();
  const nextSearch = search ? `?${search}` : "";
  if (nextSearch === url.search) return null;
  url.search = nextSearch;
  return url;
}

export function earlyPublicResponse(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);

  if (url.pathname === "/favicon.ico") {
    url.pathname = "/favicon-v2.png";
    url.search = "";
    return Response.redirect(url, 308);
  }
  if (url.pathname === "/apple-touch-icon.png" || url.pathname === "/apple-touch-icon-precomposed.png") {
    url.pathname = "/apple-touch-icon-v2.png";
    url.search = "";
    return Response.redirect(url, 308);
  }
  if (!isProbePath(url.pathname)) return null;

  return new Response("Not found\n", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=86400",
      "cloudflare-cdn-cache-control":
        "public, max-age=86400, stale-while-revalidate=86400, stale-if-error=86400",
      "x-robots-tag": "noindex",
    },
  });
}
