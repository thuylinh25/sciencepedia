import assert from "node:assert/strict";
import test from "node:test";

import {
  EDGE_STALE_WINDOW_SECONDS,
  EDGE_STALE_IF_ERROR_SECONDS,
  isEdgeCacheExcludedPath,
  isOgImagePath,
  isPublicApiPath,
  sMaxAgeSeconds,
  withEdgeCachePolicy,
} from "./edge-cache.mjs";

const ISR = "s-maxage=300, stale-while-revalidate=31535700";

test("đường riêng tư/động bị loại khỏi edge cache", () => {
  for (const path of [
    "/api/auth/session",
    "/api/articles/abc/view",
    "/api/glossary/atom/explain",
    "/api/bookmarks",
    "/vi/admin",
    "/vi/admin/users",
    "/en/profile",
    "/vi/bookmarks",
    "/en/login",
  ]) {
    assert.equal(isEdgeCacheExcludedPath(path), true, path);
  }
  for (const path of ["/vi", "/en/micro-world", "/vi/periodic-table", "/vi/articles/x"]) {
    assert.equal(isEdgeCacheExcludedPath(path), false, path);
  }
});

test("sMaxAgeSeconds đọc đúng s-maxage", () => {
  assert.equal(sMaxAgeSeconds(ISR), 300);
  assert.equal(sMaxAgeSeconds("public, max-age=60, s-maxage=3600"), 3600);
  assert.equal(sMaxAgeSeconds("private, no-store"), null);
  assert.equal(sMaxAgeSeconds(null), null);
});

test("trang ISR công khai nhận max-age + SWR + stale-if-error ở tầng CDN", () => {
  const response = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/vi"),
    new Response("<html>", { headers: { "cache-control": ISR } }),
  );
  assert.equal(
    response.headers.get("cloudflare-cdn-cache-control"),
    `public, max-age=300, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`,
  );
  // Cache-Control gốc giữ nguyên cho trình duyệt/Vercel.
  assert.equal(response.headers.get("cache-control"), ISR);
});

test("đường loại trừ bị ép no-store kể cả khi lỡ có s-maxage", () => {
  const response = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/vi/profile"),
    new Response("<html>", { headers: { "cache-control": ISR } }),
  );
  assert.equal(response.headers.get("cloudflare-cdn-cache-control"), "no-store");
});

test("private/no-store, Set-Cookie, lỗi, POST, asset tĩnh giữ nguyên", () => {
  const cases = [
    [
      new Request("https://sciencepedia.example/vi"),
      new Response("x", { headers: { "cache-control": "private, no-store" } }),
    ],
    [
      new Request("https://sciencepedia.example/vi"),
      new Response("x", {
        headers: { "cache-control": ISR, "set-cookie": "a=b" },
      }),
    ],
    [
      new Request("https://sciencepedia.example/vi"),
      new Response("x", { status: 503, headers: { "cache-control": ISR } }),
    ],
    [
      new Request("https://sciencepedia.example/vi", { method: "POST" }),
      new Response("x", { headers: { "cache-control": ISR } }),
    ],
    [
      new Request("https://sciencepedia.example/_next/static/chunks/a.js"),
      new Response("x", {
        headers: { "cache-control": "public, max-age=31536000, immutable" },
      }),
    ],
  ];
  for (const [request, response] of cases) {
    assert.equal(
      withEdgeCachePolicy(request, response).headers.get(
        "cloudflare-cdn-cache-control",
      ),
      null,
    );
  }
});

test("ảnh OG là ngoại lệ trong /api/: đệm edge và gỡ Vary RSC", () => {
  assert.equal(isOgImagePath("/api/og"), true);
  assert.equal(isOgImagePath("/api/og/x"), true);
  assert.equal(isOgImagePath("/api/ogx"), false);
  assert.equal(isEdgeCacheExcludedPath("/api/og"), false);
  const response = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/api/og?title=Sciencepedia"),
    new Response("png", {
      headers: {
        "cache-control":
          "public, immutable, no-transform, max-age=31536000, s-maxage=31536000",
        vary: "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch",
      },
    }),
  );
  assert.equal(
    response.headers.get("cloudflare-cdn-cache-control"),
    `public, max-age=31536000, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`,
  );
  assert.equal(response.headers.get("vary"), null);
});

test("HTML nội dung s-maxage dài bị trần tươi 1800s ở edge, OG giữ nguyên năm", () => {
  const html = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/vi"),
    new Response("<html>", {
      headers: { "cache-control": "s-maxage=3600, stale-while-revalidate=31532400" },
    }),
  );
  assert.match(html.headers.get("cloudflare-cdn-cache-control"), /^public, max-age=1800,/);
});

test("API GET công khai tự khai s-maxage được đệm edge, gỡ Vary RSC", () => {
  for (const path of [
    "/api/articles",
    "/api/search",
    "/api/feed/verified",
    "/api/glossary/atom",
  ]) {
    assert.equal(isPublicApiPath(path), true, path);
    assert.equal(isEdgeCacheExcludedPath(path), false, path);
  }
  for (const path of ["/api/articles/abc", "/api/feed", "/api/search/x"]) {
    assert.equal(isPublicApiPath(path), false, path);
  }
  const response = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/api/search?q=atom"),
    new Response("{}", {
      headers: {
        "cache-control": "public, s-maxage=300, stale-while-revalidate=3600",
        vary: "rsc, next-router-state-tree",
      },
    }),
  );
  assert.match(
    response.headers.get("cloudflare-cdn-cache-control"),
    /^public, max-age=300,/,
  );
  assert.equal(response.headers.get("vary"), null);
});

test("trang tìm kiếm và providers được đệm edge dù Next trả no-store", () => {
  const search = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/vi/search?q=DNA"),
    new Response("<html>", {
      headers: { "cache-control": "private, no-cache, no-store" },
    }),
  );
  assert.equal(
    search.headers.get("cloudflare-cdn-cache-control"),
    `public, max-age=900, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`,
  );
  const providers = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/api/auth/providers"),
    new Response("{}", { headers: { vary: "rsc" } }),
  );
  assert.equal(
    providers.headers.get("cloudflare-cdn-cache-control"),
    `public, max-age=86400, stale-while-revalidate=${EDGE_STALE_WINDOW_SECONDS}, stale-if-error=${EDGE_STALE_IF_ERROR_SECONDS}`,
  );
  assert.equal(providers.headers.get("vary"), null);
  // Phiên đăng nhập vẫn tuyệt đối không đệm.
  assert.equal(isEdgeCacheExcludedPath("/api/auth/session"), true);
});

test("API/sitemap/robots giữ TTL đã khai, không bị trần HTML 600s", () => {
  for (const [path, ttl] of [
    ["/api/search?q=atom", 900],
    ["/sitemap.xml", 3600],
    ["/robots.txt", 86400],
  ]) {
    const response = withEdgeCachePolicy(
      new Request(`https://sciencepedia.example${path}`),
      new Response("x", {
        headers: { "cache-control": `public, s-maxage=${ttl}` },
      }),
    );
    assert.match(
      response.headers.get("cloudflare-cdn-cache-control"),
      new RegExp(`^public, max-age=${ttl},`),
      path,
    );
  }
});


test("HTML tĩnh/công cụ giữ tươi 6 giờ, manifest đệm 1 ngày", () => {
  for (const path of ["/vi/tools", "/vi/micro-world/dna", "/vi/privacy"]) {
    const response = withEdgeCachePolicy(
      new Request(`https://sciencepedia.example${path}`),
      new Response("<html>", {
        headers: { "cache-control": "s-maxage=86400, stale-while-revalidate=31449600" },
      }),
    );
    assert.match(response.headers.get("cloudflare-cdn-cache-control"), /^public, max-age=21600,/, path);
  }
  const manifest = withEdgeCachePolicy(
    new Request("https://sciencepedia.example/manifest.webmanifest"),
    new Response("{}", { headers: { "cache-control": "public, max-age=0, must-revalidate", vary: "rsc" } }),
  );
  assert.match(manifest.headers.get("cloudflare-cdn-cache-control"), /^public, max-age=86400,/);
  assert.equal(manifest.headers.get("vary"), null);
});

test("bản quá hạn từ kho R2 được đệm ít nhất 5 phút, bản tươi giữ đúng TTL", () => {
  const cdn = (state) =>
    withEdgeCachePolicy(
      new Request("https://sciencepedia.example/vi/articles/x"),
      new Response("<html>", {
        headers: { "cache-control": "s-maxage=1, stale-while-revalidate=2592000", "x-opennext-cache": state },
      }),
    ).headers.get("cloudflare-cdn-cache-control");
  assert.match(cdn("STALE"), /max-age=300,/);
  assert.match(cdn("HIT"), /max-age=1,/);
});
