import assert from "node:assert/strict";
import test from "node:test";

import {
  canonicalPublicUrl,
  earlyPublicResponse,
  isProbePath,
} from "./request-guard.mjs";

test("bot probe nhận 404 nhỏ, đệm được ở edge", async () => {
  for (const path of ["/wp-login.php", "/.env", "/.git/config", "/xmlrpc.php", "/x.php"]) {
    assert.equal(isProbePath(path), true, path);
    const response = earlyPublicResponse(new Request(`https://sciencepedia.vn${path}`));
    assert.equal(response.status, 404, path);
    assert.match(response.headers.get("cloudflare-cdn-cache-control"), /max-age=86400/);
    assert.ok((await response.text()).length < 100);
  }
  assert.equal(earlyPublicResponse(new Request("https://sciencepedia.vn/vi")), null);
});

test("favicon/apple icon mặc định chuyển tới asset thật", () => {
  assert.equal(
    earlyPublicResponse(new Request("https://sciencepedia.vn/favicon.ico")).headers.get("location"),
    "https://sciencepedia.vn/favicon-v2.png",
  );
  assert.equal(
    earlyPublicResponse(new Request("https://sciencepedia.vn/apple-touch-icon.png")).headers.get("location"),
    "https://sciencepedia.vn/apple-touch-icon-v2.png",
  );
});

test("URL công khai bỏ tracking và sắp xếp query để chung khóa cache", () => {
  assert.equal(
    canonicalPublicUrl(
      new Request("https://sciencepedia.vn/vi?utm_source=facebook&fbclid=x"),
    ).toString(),
    "https://sciencepedia.vn/vi",
  );
  assert.equal(
    canonicalPublicUrl(
      new Request("https://sciencepedia.vn/vi/articles?sort=popular&page=2"),
    ).toString(),
    "https://sciencepedia.vn/vi/articles?page=2&sort=popular",
  );
  assert.equal(
    canonicalPublicUrl(new Request("https://sciencepedia.vn/vi/articles?page=2")),
    null,
  );
});

test("không canonical hoá đường riêng tư/động", () => {
  for (const path of [
    "/vi/login?callbackUrl=%2Fvi&utm_source=x",
    "/vi/admin?utm_source=x",
    "/api/bookmarks?utm_source=x",
    "/vi/random?utm_source=x",
  ]) {
    assert.equal(canonicalPublicUrl(new Request(`https://sciencepedia.vn${path}`)), null, path);
  }
});
