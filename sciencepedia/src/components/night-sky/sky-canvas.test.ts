import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * TOOL-03 (audit UX 2026-12-15): engine VirtualSky nạp/dựng hỏng thì
 * trước đây `.catch(() => {})` nuốt lỗi, `ready` không bao giờ bật và
 * chữ "đang dựng bầu trời" quay vô hạn — không thông báo, không thử
 * lại. Khoá hành vi mới ở mức nguồn + nhãn song ngữ: lỗi và quá hạn
 * chờ đều báo lên trang (`onErrorChange`), khung tự hiện lỗi + nút
 * thử lại ≥44px, và promise nạp script hỏng không bị cache (thử lại
 * phải nạp thật).
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("SkyCanvas báo lỗi engine thay vì nuốt lỗi (TOOL-03)", () => {
  const canvas = read("src/components/night-sky/sky-canvas.tsx");
  assert.ok(
    !/\.catch\(\(\) => \{\s*\/\/[^\n]*\n\s*\}\)/.test(canvas) &&
      !canvas.includes(".catch(() => {})"),
    "không được quay lại catch rỗng nuốt lỗi engine",
  );
  assert.match(canvas, /onErrorChange\?: \(failed: boolean\) => void/);
  assert.match(canvas, /ENGINE_LOAD_TIMEOUT_MS/);
  assert.match(canvas, /engineLoad = null/);
  assert.match(canvas, /role="alert"/);
  assert.match(canvas, /min-h-11/);
  assert.match(canvas, /t\("engineError"\)/);
  assert.match(canvas, /t\("engineRetry"\)/);
});

test("trang bầu trời đêm tắt chữ loading khi engine hỏng", () => {
  const page = read("src/components/night-sky/night-sky.tsx");
  assert.match(page, /onErrorChange=\{setEngineFailed\}/);
  assert.match(page, /\{!ready && !engineFailed && \(/);
});

test("nhãn lỗi/thử lại của khung trời có đủ hai ngôn ngữ", () => {
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`)) as {
      nightSky: Record<string, string>;
    };
    assert.ok(
      messages.nightSky.engineError,
      `${locale}: thiếu nightSky.engineError`,
    );
    assert.ok(
      messages.nightSky.engineRetry,
      `${locale}: thiếu nightSky.engineRetry`,
    );
  }
});
