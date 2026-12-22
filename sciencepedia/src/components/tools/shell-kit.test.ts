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
  "Phòng thí nghiệm phản ứng": "src/components/reaction-lab/reaction-lab.tsx",
  "Hệ Mặt Trời — trang chính": "src/components/solar/solar-system.tsx",
  "Hệ Mặt Trời — quả cầu trong bài viết":
    "src/components/solar/planet-globe.tsx",
  "Trang mô hình 3D": "src/components/model-viewer/model-viewer-shell.tsx",
  "Dải Ngân Hà": "src/components/galaxy/milky-way.tsx",
  "Bản đồ vũ trụ": "src/components/universe/universe.tsx",
  // TOOL-06 (2026-12-15): hai bề mặt cuối cùng vào vỏ chung — cổng
  // WebGL2, hint cử chỉ, nút sân khấu, bảo vệ mất context đều từ kit.
  "Hành trình thu phóng": "src/components/zoom/zoom-journey.tsx",
  "DNA": "src/components/micro-world/dna/dna-experience.tsx",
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
    // TOOL-09/17: nút sân khấu, mất context.
    "StageFullscreenButton",
    "StageResetButton",
    "ContextLostGuard",
    // PERF-10: dừng vòng lặp render ngoài viewport/tab ẩn.
    "useSceneFrameloop",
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

test("cổng WebGL kiểm tra đúng WebGL2 và giải phóng context (TOOL-06)", () => {
  const kit = read("src/components/tools/shell-kit.tsx");
  assert.ok(
    kit.includes('getContext("webgl2")'),
    "supportsWebGL phải kiểm tra webgl2 (three 0.180 bỏ WebGL1)",
  );
  assert.ok(
    !kit.includes('getContext("webgl")'),
    "không còn cổng WebGL1 — máy chỉ có WebGL1 phải nhận fallback",
  );
  assert.ok(
    kit.includes("WEBGL_lose_context"),
    "context kiểm tra phải được giải phóng ngay",
  );
});

test("pill gợi ý cử chỉ đã bỏ ở mọi mô hình (Linh 2026-12-22)", () => {
  for (const rel of [
    "src/components/tools/shell-kit.tsx",
    "src/components/solar/solar-system.tsx",
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
    "src/components/climate/climate-experience.tsx",
    "src/components/reaction-lab/reaction-lab.tsx",
    "src/components/micro-world/dna/dna-experience.tsx",
    "src/components/periodic-table/atom-viewer.tsx",
    "src/components/sky/aladin-canvas.tsx",
  ]) {
    assert.ok(!read(rel).includes("GestureHint"), `${rel} còn pill gợi ý`);
    assert.ok(!read(rel).includes("gestureHint"), `${rel} còn khóa pill gợi ý`);
  }
});

test("Hệ Mặt Trời mobile mặc định tắt vệ tinh/lùn, bỏ đoạn nén tỉ lệ", () => {
  const solar = read("src/components/solar/solar-system.tsx");
  assert.ok(solar.includes("showMoons: false, showDwarfs: false"));
  assert.ok(!solar.includes("scaleEducationalNote"));
});

test("Hệ Mặt Trời: thanh một hàng desktop, chuyến bay 8 hành tinh", () => {
  const solar = read("src/components/solar/solar-system.tsx");
  assert.ok(solar.includes("lg:flex-nowrap"), "thanh desktop phải một hàng");
  assert.ok(solar.includes("tourStep"), "có trạng thái chuyến bay");
  assert.ok(solar.includes("JourneyFab"), "mobile có nút tàu");
  assert.ok(solar.includes("tourTargetId"), "nhãn đích chuyến bay");
  const bodies = read("src/components/solar/scene-bodies.tsx");
  assert.ok(bodies.includes("h-12 w-px"), "đường chỉ nhãn chạm hành tinh");
});

test("không trang nào tự chép supportsWebGL ngoài shell-kit (TOOL-06)", () => {
  for (const rel of Object.values(ON_KIT_SURFACES)) {
    assert.ok(
      !/function supportsWebGL/.test(read(rel)),
      `${rel} tự chép supportsWebGL — dùng bản của shell-kit`,
    );
  }
});
