import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

import { BOOT_GUARD_SCRIPT, freshUrl, isChunkError, mayReload, withoutFreshParam } from "./chunk-reload";

function err(name: string, message: string): Error {
  const e = new Error(message);
  e.name = name;
  return e;
}

test("nhận ChunkLoadError của Chrome/webpack", () => {
  assert.equal(
    isChunkError(err("ChunkLoadError", "Loading chunk 123 failed.")),
    true,
  );
});

test("nhận lỗi import module của Safari và Firefox", () => {
  assert.equal(
    isChunkError(err("TypeError", "Importing a module script failed.")),
    true,
  );
  assert.equal(
    isChunkError(err("TypeError", "error loading dynamically imported module")),
    true,
  );
});

test("không nhận lỗi runtime thường — tải lại không chữa được chúng", () => {
  assert.equal(
    isChunkError(err("TypeError", "Cannot read properties of undefined")),
    false,
  );
  assert.equal(isChunkError(err("Error", "WebGL context lost")), false);
});

test("tải lại bằng địa chỉ khác khoá đệm, rồi trả về đúng địa chỉ cũ", () => {
  const href = "https://sciencepedia.vn/vi/zoom?mode=dual#x";
  const fresh = freshUrl(href, 1);
  assert.notEqual(fresh, href);
  assert.equal(new URL(fresh).searchParams.get("mode"), "dual");
  assert.equal(withoutFreshParam(fresh), href);
  assert.equal(withoutFreshParam(href), href);
});

test("không quay vòng tải lại, nhưng lần deploy sau vẫn tự chữa được", () => {
  assert.equal(mayReload(null, 1_000_000), true);
  assert.equal(mayReload("1000000", 1_005_000), false);
  assert.equal(mayReload("1000000", 1_100_000), true);
  // "1" là cờ kiểu cũ còn sót trong phiên đang mở.
  assert.equal(mayReload("1", 1_100_000), true);
});

/** Chạy đoạn nhúng trong một `window` giả, rồi báo lỗi tải của `target`. */
async function boot(target: object, options: { last?: string; booted?: boolean; offline?: boolean } = {}) {
  const store = new Map(options.last ? [["sciencepedia:chunk-reloaded", options.last]] : []);
  const went: string[] = [];
  let fail: (event: { target: object }) => void = () => {};
  const context: Record<string, unknown> = {
    URL,
    addEventListener: (_: string, handler: typeof fail) => (fail = handler),
    fetch: () => (options.offline ? Promise.reject(new TypeError("offline")) : Promise.resolve({ status: 404 })),
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
    location: { href: "https://sciencepedia.vn/vi/earth-explorer?place=hoang-sa", replace: (to: string) => went.push(to) },
  };
  context.window = context;
  if (options.booted) context.__spBooted = true;
  runInNewContext(BOOT_GUARD_SCRIPT, context);
  fail({ target });
  fail({ target });
  await new Promise((resolve) => setTimeout(resolve, 5));
  return went;
}

const script = { tagName: "SCRIPT", src: "https://sciencepedia.vn/_next/static/chunks/webpack-cu.js" };

test("HTML cũ gọi tệp khởi động đã mất: tải lại đúng một lần, giữ nguyên tham số", async () => {
  const went = await boot(script);
  assert.equal(went.length, 1);
  assert.equal(withoutFreshParam(went[0]), "https://sciencepedia.vn/vi/earth-explorer?place=hoang-sa");
  assert.notEqual(went[0], withoutFreshParam(went[0]));
  const css = { tagName: "LINK", rel: "stylesheet", href: "https://sciencepedia.vn/_next/static/css/cu.css" };
  assert.equal((await boot(css)).length, 1);
});

test("lưới khởi động để yên trang khi không nên tải lại", async () => {
  assert.deepEqual(await boot(script, { last: String(Date.now()) }), [], "vừa tải lại xong");
  assert.deepEqual(await boot(script, { booted: true }), [], "React đã chạy");
  assert.deepEqual(await boot(script, { offline: true }), [], "mất mạng");
  assert.deepEqual(await boot({ tagName: "IMG", src: "https://sciencepedia.vn/_next/static/media/a.png" }), []);
  assert.deepEqual(await boot({ tagName: "SCRIPT", src: "https://vi-du.vn/quang-cao.js" }), []);
});
