import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import {
  GLOBAL_CLIENT_NAMESPACES,
  pickClientMessages,
} from "./client-messages";

/**
 * PERF-01 — messages xuống client phải cắt theo route, và việc cắt
 * không được làm mất bản dịch.
 *
 * Test quét đồ thị import tĩnh từ từng `page.tsx` dưới
 * `src/app/[locale]`: một tệp là Client Component nếu có
 * `"use client"`, và mọi tệp nó import (trực tiếp/gián tiếp) cũng
 * vào bundle client kể cả khi không tự khai directive. Namespace
 * của mọi `useTranslations("…")` với tới được theo cách đó phải
 * nằm trong `GLOBAL_CLIENT_NAMESPACES` hoặc được khai ở
 * `layout.tsx` của một segment tổ tiên của trang.
 *
 * Giới hạn đã biết: import động qua biến/registry không tĩnh thì
 * quét không thấy — thêm đường như vậy phải khai namespace tay và
 * ghi chú tại chỗ gọi.
 */

const ROOT = process.cwd();
const APP_LOCALE = path.join(ROOT, "src/app/[locale]");

function resolveImport(spec: string, fromFile: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = path.join(ROOT, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  for (const candidate of [
    `${base}.tsx`,
    `${base}.ts`,
    path.join(base, "index.tsx"),
    path.join(base, "index.ts"),
    base,
  ]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

type FileInfo = {
  isClient: boolean;
  namespaces: Set<string>;
  imports: string[];
};

const infoCache = new Map<string, FileInfo>();

function fileInfo(file: string): FileInfo {
  const cached = infoCache.get(file);
  if (cached) return cached;
  const source = readFileSync(file, "utf8");
  const namespaces = new Set<string>();
  for (const match of source.matchAll(/useTranslations\(\s*"([^"]+)"/g)) {
    namespaces.add(match[1].split(".")[0]);
  }
  const imports: string[] = [];
  for (const match of source.matchAll(
    /(?:from\s+|import\(\s*)"([^"]+)"/g,
  )) {
    const resolved = resolveImport(match[1], file);
    if (resolved && resolved.includes(`${path.sep}src${path.sep}`)) {
      imports.push(resolved);
    }
  }
  const info: FileInfo = {
    isClient: source.slice(0, 300).includes('"use client"'),
    namespaces,
    imports,
  };
  infoCache.set(file, info);
  return info;
}

/** Namespace client với tới được từ một tệp trang/layout. */
function reachableClientNamespaces(start: string): Set<string> {
  const found = new Set<string>();
  const seen = new Set<string>();
  const stack: Array<[string, boolean]> = [[start, false]];
  while (stack.length > 0) {
    const [file, inClient] = stack.pop()!;
    const info = fileInfo(file);
    const nowClient = inClient || info.isClient;
    const key = `${file}:${nowClient ? "client" : "server"}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (nowClient) for (const ns of info.namespaces) found.add(ns);
    for (const imported of info.imports) stack.push([imported, nowClient]);
  }
  return found;
}

function walkPages(dir: string): string[] {
  const pages: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) pages.push(...walkPages(full));
    else if (entry.name === "page.tsx") pages.push(full);
  }
  return pages;
}

/** Namespace khai ở các layout tổ tiên của trang (không tính layout gốc). */
function segmentNamespaces(pageFile: string): Set<string> {
  const declared = new Set<string>();
  let dir = path.dirname(pageFile);
  while (dir.startsWith(APP_LOCALE) && dir !== APP_LOCALE) {
    const layout = path.join(dir, "layout.tsx");
    if (existsSync(layout)) {
      const source = readFileSync(layout, "utf8");
      for (const match of source.matchAll(/namespaces=\{\[([^\]]*)\]\}/g)) {
        for (const ns of match[1].matchAll(/"([^"]+)"/g)) declared.add(ns[1]);
      }
    }
    dir = path.dirname(dir);
  }
  return declared;
}

test("pickClientMessages chỉ giữ namespace được khai", () => {
  const messages = { nav: { a: "1" }, admin: { b: "2" }, nightSky: {} };
  assert.deepEqual(pickClientMessages(messages, ["nav"]), {
    nav: { a: "1" },
  });
  assert.deepEqual(pickClientMessages(messages, []), {});
});

test("namespace toàn cục tồn tại ở cả hai ngôn ngữ", () => {
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(
      readFileSync(path.join(ROOT, "messages", `${locale}.json`), "utf8"),
    ) as Record<string, unknown>;
    for (const ns of GLOBAL_CLIENT_NAMESPACES) {
      assert.ok(ns in messages, `${locale}.json thiếu namespace ${ns}`);
    }
  }
});

test("layout gốc chỉ gửi namespace toàn cục xuống client (PERF-01)", () => {
  const layout = readFileSync(path.join(APP_LOCALE, "layout.tsx"), "utf8");
  // DELTA-A6: prop locale tường minh là bắt buộc (không locale thì
  // getMessages đọc headers() và kéo mọi trang xuống dynamic); điều
  // bất biến PERF-01 khoá là không prop `namespaces` ở layout gốc.
  assert.ok(
    layout.includes("<ClientMessagesProvider locale={locale}>"),
    "layout gốc phải dùng ClientMessagesProvider locale tường minh, không prop namespace",
  );
  assert.ok(
    !layout.includes("NextIntlClientProvider"),
    "layout gốc không được quay lại provider gửi toàn bộ messages",
  );
  const needed = reachableClientNamespaces(path.join(APP_LOCALE, "layout.tsx"));
  for (const ns of needed) {
    assert.ok(
      (GLOBAL_CLIENT_NAMESPACES as readonly string[]).includes(ns),
      `layout cần namespace "${ns}" nhưng chưa có trong GLOBAL_CLIENT_NAMESPACES`,
    );
  }
});

test("mọi trang khai đủ namespace client với tới được", () => {
  const global = new Set<string>(GLOBAL_CLIENT_NAMESPACES);
  const problems: string[] = [];
  for (const page of walkPages(APP_LOCALE)) {
    const allowed = new Set([...global, ...segmentNamespaces(page)]);
    for (const ns of reachableClientNamespaces(page)) {
      if (!allowed.has(ns)) {
        problems.push(
          `${path.relative(APP_LOCALE, page)}: thiếu namespace "${ns}" ` +
            `(khai ở layout.tsx của segment hoặc GLOBAL_CLIENT_NAMESPACES)`,
        );
      }
    }
  }
  assert.deepEqual(problems, []);
});
