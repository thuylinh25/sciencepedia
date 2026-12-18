import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { immersiveKeyAction } from "./immersive-chrome-state";

/**
 * Mẫu "pill kính + ẩn giao diện" (Linh duyệt 2026-12-14, tham khảo
 * trang thiên văn cá nhân "Khám Phá Vũ Trụ"): bốn trang nhập vai —
 * bầu trời đêm, Ngân Hà, Vũ trụ, bản đồ bầu trời — gom điều khiển
 * chính vào pill kính nổi đáy sân khấu và ẩn được mọi chrome.
 * Các test này khoá: logic phím, luật mờ ở globals.css, và việc cả
 * bốn trang thật sự dùng mẫu dùng chung (không trang nào tự chế bản
 * riêng), đồng thời ghi công ảnh bầu trời đêm KHÔNG bị ẩn theo.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("phím H luân phiên ẩn/hiện, Esc chỉ hiện lại khi đang ẩn", () => {
  assert.equal(immersiveKeyAction({ key: "h" }, false), "hide");
  assert.equal(immersiveKeyAction({ key: "H" }, true), "show");
  assert.equal(immersiveKeyAction({ key: "Escape" }, true), "show");
  // Chrome đang hiện: Esc thuộc về handler sẵn có của trang
  // (đóng lịch chọn ngày…), mẫu này không giành.
  assert.equal(immersiveKeyAction({ key: "Escape" }, false), null);
  assert.equal(immersiveKeyAction({ key: "x" }, false), null);
});

test("phím H không giành khi đang gõ chữ, gõ IME, hoặc kèm bổ trợ", () => {
  assert.equal(
    immersiveKeyAction({ key: "h", targetIsEditable: true }, false),
    null,
  );
  assert.equal(immersiveKeyAction({ key: "h", isComposing: true }, false), null);
  assert.equal(immersiveKeyAction({ key: "h", ctrlKey: true }, false), null);
  assert.equal(immersiveKeyAction({ key: "h", metaKey: true }, false), null);
  assert.equal(immersiveKeyAction({ key: "h", altKey: true }, false), null);
});

test("luật mờ chrome ở globals.css: opacity + visibility + không bắt chạm, tôn trọng reduced-motion", () => {
  const css = read("src/app/globals.css");
  assert.ok(css.includes('[data-chrome-hidden="true"] [data-chrome]'));
  assert.ok(css.includes("visibility: hidden"));
  assert.ok(css.includes("pointer-events: none !important"));
  const reduced = css.slice(css.indexOf('[data-chrome-hidden="true"]'));
  assert.ok(reduced.includes("prefers-reduced-motion: reduce"));
});

test("bốn trang nhập vai cùng dùng mẫu dùng chung, có nút ẩn + nút khôi phục", () => {
  const pages: Record<string, string> = {
    "night-sky": read("src/components/night-sky/night-sky.tsx"),
    "milky-way": read("src/components/galaxy/milky-way.tsx"),
    universe: read("src/components/universe/universe.tsx"),
    "space-map": read("src/components/sky/sky-map.tsx"),
  };
  for (const [name, source] of Object.entries(pages)) {
    assert.ok(
      source.includes("useImmersiveChrome"),
      `${name} dùng hook dùng chung`,
    );
    assert.ok(source.includes("data-chrome-hidden"), `${name} đặt cờ ẩn`);
    assert.ok(source.includes("data-chrome"), `${name} đánh dấu chrome`);
    assert.ok(source.includes("RestoreUiButton"), `${name} có nút khôi phục`);
  }
  // Nút ẩn: Ngân Hà/Vũ trụ/bản đồ nằm trong pill; bầu trời đêm nằm
  // trong sàn SkyDeck (pill sẵn có của trang) + thanh bài học.
  assert.ok(pages["milky-way"].includes("GlassPill"));
  assert.ok(pages["universe"].includes("GlassPill"));
  assert.ok(pages["space-map"].includes("GlassPill"));
  const deck = read("src/components/night-sky/sky-deck.tsx");
  assert.ok(deck.includes("glassPillClass"), "sàn bầu trời đêm là pill kính");
  assert.ok(deck.includes("HideUiButton"), "sàn mang nút ẩn giao diện");
});

test("ghi công ảnh bầu trời đêm không mang data-chrome (CC BY không được ẩn)", () => {
  const source = read("src/components/night-sky/night-sky.tsx");
  const creditIndex = source.indexOf('t("photoCredit")');
  assert.ok(creditIndex > 0);
  const before = source.slice(Math.max(0, creditIndex - 600), creditIndex);
  assert.ok(
    !before.includes("data-chrome"),
    "khối ghi công ảnh không bị đánh dấu chrome",
  );
});

test("nhãn ẩn/hiện giao diện có cả hai ngôn ngữ", () => {
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.ok(messages.common.hideUi, `${locale} có common.hideUi`);
    assert.ok(messages.common.showUi, `${locale} có common.showUi`);
  }
});

test("Ngân Hà + Vũ trụ tràn viền mẫu Hệ Mặt Trời", () => {
  for (const rel of [
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
  ]) {
    const source = read(rel);
    // Sân khấu qua StageFrame dùng chung (P2-3): công thức trừ header
    // + thanh tab di động sống ở stage-frame.tsx, không còn khung 62dvh
    assert.ok(source.includes("<StageFrame"), `${rel} dùng StageFrame`);
    assert.ok(
      !source.includes("100dvh-4rem"),
      `${rel} không chép công thức chiều cao`,
    );
    assert.ok(!source.includes("h-[62dvh]"), `${rel} bỏ khung hộp cũ`);
    assert.ok(source.includes("toggleFullscreen"), `${rel} có toàn màn hình`);
  }
  // Linh 2026-12-18: chip tiêu đề Vũ trụ chỉ còn tên như Ngân Hà;
  // nhãn giả lập vẫn ở thẻ chú giải, ghi chú đầy đủ cuối trang.
  const universe = read("src/components/universe/universe.tsx");
  assert.ok(!universe.includes('t("disclaimerShort")'));
  assert.ok(!universe.includes('t("subtitle")'));
  assert.ok(!universe.includes('t("subtitleTouch")'));
  assert.ok(universe.includes('t("kindSimulated")'));
  assert.ok(universe.includes('t("scientificLegendVoid")'));
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.equal(messages.universe.disclaimerShort, undefined);
    assert.ok(messages.universe.scientificLegendVoid);
    assert.ok(messages.universe.disclaimer.length > 50);
  }
});

test("Ngân Hà: chip tiêu đề chỉ còn tên; chế độ khoa học thấy rõ trên sân khấu", () => {
  const page = read("src/components/galaxy/milky-way.tsx");
  const scene = read("src/components/galaxy/galaxy-scene.tsx");
  // Linh 2026-12-18 bỏ dòng hướng dẫn + dòng vàng giả lập dưới tiêu đề
  assert.ok(!page.includes('t("disclaimerShort")'));
  assert.ok(!page.includes('t("subtitle")'));
  assert.ok(!page.includes('t("subtitleTouch")'));
  // Chú thích khoa học ngay trên sân khấu khi bật
  assert.ok(page.includes('t("scientificLegendPlane")'));
  assert.ok(page.includes('t("scientificLegendAmplitude"'));
  // Mặt phẳng không phụ thuộc công tắc Mặt Trời
  assert.ok(scene.includes("{settings.scientific && <GalacticPlane />}"));
  assert.ok(!scene.includes("scientific={settings.scientific}"));
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(read(`messages/${locale}.json`));
    assert.ok(messages.galaxy.scientificLegendPlane);
    assert.ok(messages.galaxy.scientificLegendAmplitude);
    assert.equal(messages.galaxy.disclaimerShort, undefined);
    // Ghi chú trung thực đầy đủ cuối trang vẫn còn
    assert.ok(messages.galaxy.disclaimer.length > 50);
  }
});
