import assert from "node:assert/strict";
import test from "node:test";

import { KEEP_BUILDS, pruneOldBuilds } from "./prune-builds.mjs";

/** R2 giả: đủ list(prefix, delimiter, limit) và delete(keys). */
function fakeBucket(builds) {
  const store = new Map();
  for (const [id, { day, files }] of Object.entries(builds)) {
    for (let i = 0; i < files; i++) store.set(`incremental-cache/${id}/${i}.cache`, new Date(2026, 0, day));
  }
  return {
    store,
    async list({ prefix, delimiter, limit = 1000 }) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix));
      if (delimiter) {
        const heads = keys.map((k) => prefix + k.slice(prefix.length).split(delimiter)[0] + delimiter);
        return { objects: [], delimitedPrefixes: [...new Set(heads)] };
      }
      return {
        objects: keys.slice(0, limit).map((key) => ({ key, uploaded: store.get(key) })),
        delimitedPrefixes: [],
        truncated: keys.length > limit,
      };
    },
    async delete(keys) {
      for (const key of keys) store.delete(key);
    },
  };
}
const left = (bucket) => [...new Set([...bucket.store.keys()].map((k) => k.split("/")[1]))].sort();

test("giữ đúng số bản mới nhất, xoá hết tệp của bản cũ", async () => {
  // Tên cố ý không theo thứ tự ngày: build ID là chuỗi ngẫu nhiên.
  const bucket = fakeBucket({
    a: { day: 7, files: 3 }, b: { day: 1, files: 1217 }, c: { day: 6, files: 3 },
    d: { day: 5, files: 3 }, e: { day: 2, files: 3 }, f: { day: 4, files: 3 }, g: { day: 3, files: 3 },
  });
  const result = await pruneOldBuilds(bucket);
  assert.deepEqual(left(bucket), ["a", "c", "d", "f", "g"]);
  assert.equal(left(bucket).length, KEEP_BUILDS);
  assert.equal(result.objects, 1220);
});

test("chưa quá số bản cần giữ thì không xoá gì, dù bản cũ tới đâu", async () => {
  const bucket = fakeBucket({ a: { day: 1, files: 2 }, b: { day: 2, files: 2 } });
  assert.deepEqual((await pruneOldBuilds(bucket)).removed, []);
  assert.deepEqual(left(bucket), ["a", "b"]);
});
