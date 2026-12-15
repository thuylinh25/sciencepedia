import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Kiểm toán UX di động 2026-12-09, Major #2 — "một vỏ viewer dùng
 * chung, có cưỡng chế": mọi sân khấu 3D flagship phải lấy khung sân
 * khấu, panel, cổng WebGL và lớp phủ tải từ MỘT cửa nhập duy nhất là
 * `components/tools/shell-kit`, thay vì mỗi trang tự chép. Test này
 * khoá danh sách đó ở mức import: một trang đã di trú lén quay lại
 * tự chế, hay một ngoại lệ lén import kit nửa vời, đều làm test đỏ —
 * danh sách CHỈ được sửa cùng PR với thay đổi thật.
 *
 * Ngoại lệ khai tường minh (cũng ghi trong
 * `docs/viewer-gesture-spec.md` §7): bầu trời đêm chạy engine
 * VirtualSky, bản đồ bầu trời sâu chạy Aladin Lite, Human Atlas
 * dùng OrbitControls three.js thuần với cử chỉ riêng — cả ba KHÔNG
 * thuộc vỏ chung.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const SHELL_KIT_IMPORT = 'from "@/components/tools/shell-kit"';

/** Bề mặt ĐÃ thuộc vỏ chung: tệp trang/shell chính của từng sân khấu. */
const ON_KIT_SURFACES: Record<string, string> = {
  "Khí hậu Trái Đất": "src/components/climate/climate-experience.tsx",
  "Bảng tuần hoàn": "src/components/periodic-table/periodic-table.tsx",
  "Phòng thí nghiệm phản ứng": "src/components/reaction-lab/reaction-lab.tsx",
  "Hệ Mặt Trời — trang chính": "src/components/solar/solar-system.tsx",
  "Hệ Mặt Trời — quả cầu trong bài viết":
    "src/components/solar/planet-globe.tsx",
  "Trang mô hình 3D": "src/components/model-viewer/model-viewer-shell.tsx",
  "Dải Ngân Hà": "src/components/galaxy/milky-way.tsx",
  "Bản đồ vũ trụ": "src/components/universe/universe.tsx",
};

/** Ngoại lệ có chủ đích: engine ngoài three.js hoặc cử chỉ riêng. */
const DOCUMENTED_EXCEPTIONS: Record<string, string> = {
  "Bầu trời đêm (VirtualSky)": "src/components/night-sky/night-sky.tsx",
  "Bản đồ bầu trời sâu (Aladin Lite)": "src/components/sky/sky-map.tsx",
  "Human Atlas (three.js thuần)": "src/components/human-atlas/human-atlas.tsx",
};

test("shell-kit là cửa nhập duy nhất và còn đủ các mảnh vỏ", () => {
  const kit = read("src/components/tools/shell-kit.tsx");
  for (const piece of [
    "STAGE_DARK",
    "PANEL_DARK",
    "useWebGLSupport",
    "WebGLGate",
    "SceneLoadOverlay",
  ]) {
    assert.ok(kit.includes(piece), `shell-kit thiếu mảnh ${piece}`);
  }
});

for (const [name, rel] of Object.entries(ON_KIT_SURFACES)) {
  test(`vỏ chung: ${name} import từ shell-kit`, () => {
    assert.ok(
      read(rel).includes(SHELL_KIT_IMPORT),
      `${rel} phải import từ "@/components/tools/shell-kit"`,
    );
  });
}

for (const [name, rel] of Object.entries(DOCUMENTED_EXCEPTIONS)) {
  test(`ngoại lệ khai báo: ${name} chưa thuộc vỏ chung`, () => {
    assert.ok(
      !read(rel).includes(SHELL_KIT_IMPORT),
      `${rel} đã import shell-kit — gỡ khỏi danh sách ngoại lệ trong test này và docs/viewer-gesture-spec.md`,
    );
  });
}

test("đặc tả cử chỉ ghi đúng danh sách ngoại lệ trên", () => {
  const spec = readFileSync(
    path.join(process.cwd(), "../docs/viewer-gesture-spec.md"),
    "utf8",
  );
  for (const name of Object.keys(DOCUMENTED_EXCEPTIONS)) {
    const short = name.split(" (")[0];
    assert.ok(spec.includes(short), `đặc tả cử chỉ thiếu ngoại lệ ${short}`);
  }
  assert.ok(spec.includes("shell-kit"), "đặc tả phải nhắc vỏ shell-kit");
});

test("FLOATING_TRAY nổi trên thanh tab dưới ở mobile (TOOL-02)", () => {
  const kit = read("src/components/tools/shell-kit.tsx");
  const tray = kit.match(/FLOATING_TRAY =\s*"([^"]+)"/)?.[1] ?? "";
  // Tab bar cao 3.5rem + safe-area; khay phải cách đáy ít nhất chừng đó
  // cộng khoảng thở, và chỉ từ lg (không còn tab bar) mới về bottom-4.
  assert.ok(
    tray.includes("bottom-[calc(4.5rem+env(safe-area-inset-bottom))]"),
    "FLOATING_TRAY phải nâng trên tab bar dưới lg",
  );
  assert.ok(tray.includes("lg:bottom-4"), "desktop giữ bottom-4");
  assert.ok(
    !/(^|\s)bottom-4(\s|$)/.test(tray),
    "không còn bottom-4 trần (bị tab bar phủ)",
  );
});
