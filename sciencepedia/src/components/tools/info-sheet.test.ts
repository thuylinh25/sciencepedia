import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Kiểm toán UX di động 2026-12-09, §4/§5/§13.5 + H-3 (Medium #2 phần 1):
 * thẻ vật thể đã chọn của mọi sân khấu 3D phải sống trong MỘT InfoSheet
 * dùng chung hai nấc (peek 72px / expanded 55dvh), chỉ dưới lg — thay
 * cho thẻ nổi mỗi trang một vị trí (Dải Ngân Hà nổi trên đầu, Bản đồ vũ
 * trụ nổi đáy với nút đóng ~24px). Các test này khoá khuôn đó ở mức
 * class/cấu trúc: ai thêm nấc thứ ba, bỏ sàn kéo, hay dựng lại thẻ nổi
 * di động ở hai trang đã di trú là test đỏ.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const sheet = read("src/components/tools/info-sheet.tsx");

test("InfoSheet: đúng hai nấc peek 72px / expanded 55dvh, chỉ dưới lg", () => {
  assert.ok(sheet.includes('"peek" | "expanded"'), "type nấc chỉ gồm peek/expanded");
  assert.ok(sheet.includes("h-[4.5rem]"), "peek cao 4.5rem = 72px");
  assert.ok(sheet.includes("h-[min(55dvh,20rem)]"), "expanded cao 55dvh");
  assert.ok(sheet.includes("lg:hidden"), "sheet chỉ hiện dưới lg");
  assert.ok(
    !sheet.includes('"half"') && !sheet.includes('"full"'),
    "không có nấc half/full kiểu sheet night-sky",
  );
});

test("InfoSheet: kéo tay cầm chuyển nấc, kéo xuống quá peek thì đóng", () => {
  assert.ok(sheet.includes("onPointerDown"), "có bắt cử chỉ kéo");
  assert.ok(sheet.includes("onPointerMove"), "có theo dõi kéo");
  assert.ok(sheet.includes("touch-none"), "vùng kéo không bị trình duyệt giành cuộn");
  assert.ok(sheet.includes("onClose()"), "kéo xuống quá peek gọi onClose");
  assert.ok(sheet.includes("setPointerCapture"), "bắt pointer như sheet night-sky");
});

test("InfoSheet: tôn trọng reduced-motion + nội dung expanded cuộn độc lập", () => {
  assert.ok(sheet.includes("usePrefersReducedMotion"), "dùng hook reduced-motion chung");
  assert.ok(sheet.includes("overflow-y-auto"), "nội dung expanded cuộn được");
  assert.ok(sheet.includes("aria-expanded"), "nút đầu sheet khai báo trạng thái mở");
});

test("Milky Way + Universe + Solar: thẻ đã chọn di trú vào InfoSheet, thẻ nổi chỉ còn desktop", () => {
  for (const rel of [
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
    "src/components/solar/planet-panel.tsx",
  ]) {
    const src = read(rel);
    assert.ok(src.includes("InfoSheet"), `${rel} phải dùng InfoSheet`);
    assert.ok(src.includes("peekFact"), `${rel} phải truyền dữ kiện peek`);
    assert.ok(src.includes("onClose"), `${rel} phải nối onClose với bỏ chọn`);
    assert.ok(
      src.includes("max-lg:hidden"),
      `${rel}: thẻ nổi cũ phải ẩn dưới lg (chỉ còn desktop)`,
    );
  }
});

test("Solar: offset bottom-24 của panel cũ đã gỡ hẳn (L-4), peek là đường kính", () => {
  const panel = read("src/components/solar/planet-panel.tsx");
  assert.ok(
    !panel.includes("bottom-24"),
    "panel không còn offset bottom-24 bù thanh điều khiển cũ",
  );
  assert.ok(
    panel.includes("resetKey"),
    "đổi hành tinh phải đưa sheet về peek qua resetKey",
  );
  assert.ok(
    panel.includes("rows[0]"),
    "peekFact lấy hàng số đo đầu tiên (đường kính) như quy ước facts[0] của Dải Ngân Hà",
  );
});

test("InfoSheet: nhãn mở/thu gọn có ở cả hai messages (parity)", () => {
  const vi = JSON.parse(read("messages/vi.json")) as {
    common: Record<string, string>;
  };
  const en = JSON.parse(read("messages/en.json")) as {
    common: Record<string, string>;
  };
  assert.ok(vi.common.expandDetails && en.common.expandDetails);
  assert.ok(vi.common.collapseDetails && en.common.collapseDetails);
});
