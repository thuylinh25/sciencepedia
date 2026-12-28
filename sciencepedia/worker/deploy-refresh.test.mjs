import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEPLOY_REFRESH_PATH,
  MAX_PER_VERSION,
  deployRefreshResponse,
} from "./deploy-refresh.mjs";
import { HTML_PREFIXES } from "./edge-cache.mjs";

function setup({ success = true } = {}) {
  const store = new Map();
  const calls = [];
  return {
    calls,
    env: {
      CF_VERSION_METADATA: { id: "v1" },
      NEXT_INC_CACHE_R2_BUCKET: {
        get: async (k) => (store.has(k) ? { text: async () => store.get(k) } : null),
        put: async (k, v) => void store.set(k, v),
      },
    },
    ctx: {
      cache: {
        invalidate: async (o) => (calls.push(o), { success, errors: [] }),
        purge: () => assert.fail("purge làm lạnh cache, gây 503"),
      },
    },
  };
}
const post = (version, method = "POST") =>
  new Request(`https://sciencepedia.vn${DEPLOY_REFRESH_PATH}?version=${version}`, { method });

test("đường khác thì không đụng tới", async () => {
  const { env, ctx } = setup();
  assert.equal(await deployRefreshResponse(new Request("https://sciencepedia.vn/vi/zoom"), env, ctx), null);
});

test("đúng phiên bản: đánh dấu cũ mọi trang HTML hai ngôn ngữ", async () => {
  const { env, ctx, calls } = setup();
  assert.equal((await deployRefreshResponse(post("v1"), env, ctx)).status, 200);
  assert.deepEqual(calls, [{ pathPrefixes: HTML_PREFIXES }]);
  assert.deepEqual(HTML_PREFIXES, ["/vi", "/en"]);
});

test("sai phiên bản, sai method, gọi quá trần: không làm gì", async () => {
  const { env, ctx, calls } = setup();
  assert.equal((await deployRefreshResponse(post("v0"), env, ctx)).status, 409);
  assert.equal((await deployRefreshResponse(post("v1", "GET"), env, ctx)).status, 405);
  assert.equal(calls.length, 0);
  for (let i = 0; i < MAX_PER_VERSION; i += 1) await deployRefreshResponse(post("v1"), env, ctx);
  const before = calls.length;
  assert.equal((await deployRefreshResponse(post("v1"), env, ctx)).status, 429);
  assert.equal(calls.length, before);
});

test("Cloudflare từ chối hoặc thiếu binding thì báo lỗi, không im lặng", async () => {
  const bad = setup({ success: false });
  assert.equal((await deployRefreshResponse(post("v1"), bad.env, bad.ctx)).status, 502);
  assert.equal((await deployRefreshResponse(post("v1"), {}, {})).status, 501);
});
