import assert from "node:assert/strict";
import test from "node:test";

import {
  buildWarmUrls,
  extractModelPaths,
  summarize,
  warmUrls,
} from "./warm-micro-world-cache.mjs";

test("extractModelPaths giữ thứ tự registry, bỏ trùng và href ngoài hub", () => {
  const source = `
    { id: "a", href: "/micro-world/animal-cell" },
    { id: "soon" },
    { id: "b", href: "/micro-world/neuron" },
    { id: "dup", href: "/micro-world/neuron" },
    { id: "x", href: "/solar-system" },
  `;
  assert.deepEqual(extractModelPaths(source), [
    "/micro-world/animal-cell",
    "/micro-world/neuron",
  ]);
});

test("buildWarmUrls gồm hub, mô hình, trang nhiễm sắc thể, đủ hai locale", () => {
  const urls = buildWarmUrls("https://example.test/", [
    "/micro-world/animal-cell",
    "/micro-world/neuron",
  ]);
  assert.equal(urls.length, 54);
  assert.ok(urls.includes("https://example.test/vi"));
  assert.ok(urls.includes("https://example.test/vi/micro-world"));
  assert.ok(urls.includes("https://example.test/en/micro-world/neuron"));
  assert.ok(urls.includes("https://example.test/vi/micro-world/chromosome"));
  assert.ok(urls.includes("https://example.test/vi/articles"));
  assert.ok(urls.includes("https://example.test/sitemap.xml"));
  assert.ok(urls.includes("https://example.test/api/auth/providers"));
  assert.equal(new Set(urls).size, urls.length);
});

test("warmUrls retry 503 rồi thành công, không gửi cookie/authorization", async () => {
  const seenHeaders = [];
  let calls = 0;
  const fetchImpl = async (_url, init) => {
    calls += 1;
    seenHeaders.push(init.headers);
    if (calls === 1) {
      return new Response("busy", {
        status: 503,
        headers: { "retry-after": "0" },
      });
    }
    return new Response("<html>", {
      status: 200,
      headers: { "cf-cache-status": "MISS" },
    });
  };
  const results = await warmUrls(["https://example.test/vi/micro-world"], {
    fetchImpl,
    startIntervalMs: 0,
    sleepImpl: async () => {},
  });
  assert.equal(results[0].status, 200);
  assert.equal(results[0].attempts, 2);
  assert.equal(results[0].cacheStatus, "MISS");
  for (const headers of seenHeaders) {
    assert.equal(headers.cookie, undefined);
    assert.equal(headers.authorization, undefined);
  }
});

test("warmUrls fail soft khi mạng hỏng và summarize đếm đúng", async () => {
  const results = await warmUrls(
    ["https://example.test/a", "https://example.test/b"],
    {
      fetchImpl: async (url) => {
        if (url.endsWith("/a")) throw new Error("network down");
        return new Response("ok", {
          status: 200,
          headers: { "cf-cache-status": "HIT" },
        });
      },
      startIntervalMs: 0,
      maxRetries: 1,
      sleepImpl: async () => {},
    },
  );
  const summary = summarize(results);
  assert.equal(summary.total, 2);
  assert.equal(summary.byStatus[0], 1);
  assert.equal(summary.byStatus[200], 1);
  assert.equal(summary.byCacheStatus.HIT, 1);
  assert.equal(summary.failures.length, 1);
});
