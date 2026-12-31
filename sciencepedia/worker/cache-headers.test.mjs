import assert from "node:assert/strict";
import test from "node:test";

import {
  IMMUTABLE_STATIC_CACHE_CONTROL,
  isImmutableStaticPath,
  withImmutableStaticCache,
} from "./cache-headers.mjs";

const chunk = "https://sciencepedia.example/_next/static/chunks/app-abc123.js";

test("DELTA-A2: chỉ /_next/static/* là asset bất biến", () => {
  assert.equal(isImmutableStaticPath("/_next/static/chunks/app-abc.js"), true);
  assert.equal(isImmutableStaticPath("/_next/static/css/app-def.css"), true);
  assert.equal(isImmutableStaticPath("/_next/data/build/vi.json"), false);
  assert.equal(isImmutableStaticPath("/_next/image?url=x"), false);
  assert.equal(isImmutableStaticPath("/night-sky/engine.js"), false);
  assert.equal(isImmutableStaticPath("/vi"), false);
});

test("DELTA-A2: chunk 200 nhận cache bất biến một năm", async () => {
  const response = withImmutableStaticCache(
    new Request(chunk),
    new Response("js", {
      status: 200,
      headers: { "cache-control": "public, max-age=0, must-revalidate" },
    }),
  );
  assert.equal(
    response.headers.get("cache-control"),
    IMMUTABLE_STATIC_CACHE_CONTROL,
  );
  assert.equal(await response.text(), "js");
});

test("404 chunk không được đệm, kể cả khi _headers đã gắn immutable", () => {
  const response = withImmutableStaticCache(
    new Request(chunk),
    new Response("not found", {
      status: 404,
      headers: { "cache-control": IMMUTABLE_STATIC_CACHE_CONTROL },
    }),
  );
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("cloudflare-cdn-cache-control"), "no-store");
});

test("DELTA-A2: HTML và method khác GET/HEAD giữ nguyên header", () => {
  const html = withImmutableStaticCache(
    new Request("https://sciencepedia.example/vi"),
    new Response("<html>", {
      status: 200,
      headers: { "cache-control": "private, no-store" },
    }),
  );
  assert.equal(html.headers.get("cache-control"), "private, no-store");

  const post = withImmutableStaticCache(
    new Request(chunk, { method: "POST" }),
    new Response("js", { status: 200 }),
  );
  assert.equal(post.headers.get("cache-control"), null);
});
