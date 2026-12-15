import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import React, { createElement, Fragment, type ReactElement } from "react";

// tsconfig để `jsx: preserve` cho Next; tsx chạy test biên dịch JSX
// theo runtime cổ điển nên cần React trong phạm vi toàn cục trước khi
// nạp component.
(globalThis as { React?: typeof React }).React = React;
type BoundaryCore = typeof import("./scene-error-boundary").SceneErrorBoundaryCore;
let corePromise: Promise<BoundaryCore> | undefined;
function loadCore(): Promise<BoundaryCore> {
  corePromise ??= import("./scene-error-boundary").then(
    (mod) => mod.SceneErrorBoundaryCore,
  );
  return corePromise;
}

/**
 * Audit kiến trúc P1-6 — error boundary + WebGLGate nhất quán cho
 * 10 Canvas R3F. Trước đợt này 0/10 Canvas có boundary: lỗi render
 * trong cảnh nổi lên `error.tsx` của route và thay cả trang, mất luôn
 * ghi công/chú thích nằm ngoài khung 3D.
 *
 * Ba lớp khoá:
 * 1. Boundary thật sự bắt lỗi và nút tải lại dựng lại cây con (key đổi).
 * 2. Mọi `<Canvas>` trong `src/` đều được bọc sát bởi
 *    `SceneErrorBoundary` — thêm Canvas thứ 11 mà quên bọc là test đỏ.
 * 3. Không tệp nào tự chép lại hàm kiểm tra WebGL ngoài shell kit.
 */

type Props = Record<string, unknown>;

async function makeBoundary(silent = false) {
  const SceneErrorBoundaryCore = await loadCore();
  const boundary = new SceneErrorBoundaryCore({
    name: "test",
    errorLabel: "Cảnh 3D gặp sự cố",
    reloadLabel: "Tải lại cảnh",
    silent,
    children: createElement("canvas"),
  });
  // Không có DOM/renderer trong test node: thay setState bằng gán thẳng
  // state như React sẽ làm, để kiểm tra logic bắt lỗi/tải lại.
  boundary.setState = ((updater: unknown) => {
    const patch =
      typeof updater === "function"
        ? (updater as (s: typeof boundary.state) => object)(boundary.state)
        : (updater as object);
    boundary.state = { ...boundary.state, ...patch };
  }) as typeof boundary.setState;
  return boundary;
}

/** Gom mọi chuỗi chữ và nút bấm trong cây phần tử fallback. */
function collect(node: unknown, texts: string[], buttons: Props[]) {
  if (typeof node === "string") texts.push(node);
  if (Array.isArray(node)) node.forEach((n) => collect(n, texts, buttons));
  if (node && typeof node === "object" && "props" in node) {
    const el = node as ReactElement<Props>;
    if (el.type === "button") buttons.push(el.props);
    collect(el.props.children, texts, buttons);
  }
}

test("boundary bắt lỗi render và hiện fallback song ngữ có nút tải lại", async () => {
  const boundary = await makeBoundary();
  const SceneErrorBoundaryCore = await loadCore();
  assert.deepEqual(SceneErrorBoundaryCore.getDerivedStateFromError(), {
    failed: true,
  });

  boundary.state = { ...boundary.state, failed: true };
  const texts: string[] = [];
  const buttons: Props[] = [];
  collect(boundary.render(), texts, buttons);
  assert.ok(texts.includes("Cảnh 3D gặp sự cố"), "thiếu dòng báo lỗi");
  assert.ok(texts.includes("Tải lại cảnh"), "thiếu nhãn nút tải lại cảnh");
  assert.equal(buttons.length, 1, "fallback phải có đúng một nút tải lại");
  assert.equal(typeof buttons[0].onClick, "function");
});

test("tải lại cảnh xoá cờ lỗi và đổi key để Canvas dựng lại từ đầu", async () => {
  const boundary = await makeBoundary();
  const before = boundary.render() as ReactElement;
  assert.equal(before.type, Fragment);
  assert.equal(before.key, "0");

  boundary.state = { ...boundary.state, failed: true };
  const texts: string[] = [];
  const buttons: Props[] = [];
  collect(boundary.render(), texts, buttons);
  (buttons[0].onClick as () => void)();

  assert.equal(boundary.state.failed, false);
  const after = boundary.render() as ReactElement;
  assert.equal(after.type, Fragment);
  assert.equal(after.key, "1", "key phải đổi để cây con (Canvas) remount");
});

test("bản silent (thẻ hub trang trí) sập thì không hiện gì", async () => {
  const boundary = await makeBoundary(true);
  boundary.state = { ...boundary.state, failed: true };
  assert.equal(boundary.render(), null);
});

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

const srcDir = path.join(process.cwd(), "src");
const allTsx = tsxFiles(srcDir).map((file) => ({
  rel: path.relative(process.cwd(), file),
  text: readFileSync(file, "utf8"),
}));

test("mọi Canvas R3F đều được SceneErrorBoundary bọc sát", () => {
  // Tệp boundary tự nhắc `<Canvas>` trong comment — không phải Canvas thật.
  const canvasFiles = allTsx.filter(
    ({ rel, text }) =>
      !rel.endsWith("components/tools/scene-error-boundary.tsx") &&
      /<Canvas[\s>]/.test(text),
  );
  assert.ok(canvasFiles.length > 0, "không tìm thấy Canvas nào — quét hỏng?");
  for (const { rel, text } of canvasFiles) {
    const canvases = text.match(/<Canvas[\s>]/g)?.length ?? 0;
    const wrapped =
      text.match(/<SceneErrorBoundary[^>]*>\s*<Canvas[\s>]/g)?.length ?? 0;
    assert.equal(
      wrapped,
      canvases,
      `${rel}: ${canvases} Canvas nhưng chỉ ${wrapped} được SceneErrorBoundary bọc sát`,
    );
    assert.ok(
      text.includes('from "@/components/tools/scene-error-boundary"'),
      `${rel} phải import SceneErrorBoundary từ components/tools`,
    );
  }
});

test("không tệp nào tự chép hàm kiểm tra WebGL ngoài shell kit", () => {
  for (const { rel, text } of allTsx) {
    if (rel.endsWith("components/tools/shell-kit.tsx")) continue;
    assert.ok(
      !/function supportsWebGL/.test(text),
      `${rel} tự chép supportsWebGL — dùng useWebGLSupport/WebGLGate của shell kit`,
    );
  }
});

test("nhãn fallback có đủ hai ngôn ngữ trong messages", () => {
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(
      readFileSync(path.join(process.cwd(), `messages/${locale}.json`), "utf8"),
    ) as { common: Record<string, string> };
    assert.ok(messages.common.sceneError, `${locale}: thiếu common.sceneError`);
    assert.ok(
      messages.common.reloadScene,
      `${locale}: thiếu common.reloadScene`,
    );
  }
});

test("nút tải lại cảnh đạt sàn chạm 44px (TOOL-04)", async () => {
  const boundary = await makeBoundary();
  boundary.state = { ...boundary.state, failed: true };
  const texts: string[] = [];
  const buttons: Props[] = [];
  collect(boundary.render(), texts, buttons);
  assert.equal(buttons.length, 1);
  assert.match(
    String(buttons[0].className),
    /min-h-11/,
    "nút thử lại trong khung lỗi phải cao tối thiểu 44px",
  );
});
