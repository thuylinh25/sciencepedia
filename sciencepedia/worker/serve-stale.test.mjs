import assert from "node:assert/strict";
import test from "node:test";

import { sendInBackground, serveStaleOnRevalidatedTag } from "./serve-stale.mjs";

const page = (tags) => ({
  lastModified: 1000,
  value: { type: "app", html: "<p>cũ</p>", revalidate: 3600, meta: { headers: { "x-next-cache-tags": tags } } },
});
const wrap = (entry, revalidated) => {
  const seen = [];
  const cache = serveStaleOnRevalidatedTag(
    { name: "r2", get: async () => entry },
    {
      hasBeenRevalidated: async (tags, at) => {
        seen.push([tags, at]);
        return revalidated;
      },
    },
  );
  return { cache, seen };
};

test("tag vừa làm mới: trả bản cũ dạng quá hạn, giữ lastModified thật", async () => {
  const original = page("articles,categories");
  const { cache, seen } = wrap(original, true);
  const entry = await cache.get("k", "cache");
  assert.equal(entry.value.html, "<p>cũ</p>");
  assert.equal(entry.value.revalidate, 1);
  assert.equal(entry.lastModified, 1000);
  assert.equal(entry.shouldBypassTagCache, true);
  assert.deepEqual(seen, [[["articles", "categories"], 1000]]);
  assert.equal(original.value.revalidate, 3600);
});

test("tag chưa đổi: TTL giữ nguyên", async () => {
  const entry = await wrap(page("articles"), false).cache.get("k", "cache");
  assert.equal(entry.value.revalidate, 3600);
});

test("không có bản trong kho thì trả nguyên null, không tra tag", async () => {
  const { cache, seen } = wrap(null, true);
  assert.equal(await cache.get("k", "cache"), null);
  assert.equal(seen.length, 0);
});

test("xếp hàng không chặn phản hồi, hàng đợi hỏng không ném lỗi", async () => {
  const pending = [];
  const queue = sendInBackground(
    { name: "do", send: () => Promise.reject(new Error("bận")) },
    () => ({ waitUntil: (promise) => pending.push(promise) }),
  );
  await queue.send({});
  assert.equal(pending.length, 1);
  await assert.doesNotReject(pending[0]);
});
