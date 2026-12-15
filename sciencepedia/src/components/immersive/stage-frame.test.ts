import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Hạ tầng sân khấu dùng chung (kiểm toán §14 P2-3/P2-7): khoá ở mức
 * nguồn rằng họ tràn viền dùng MỘT StageFrame + MỘT công thức chiều
 * cao, fullscreen chỉ có một bản cài đặt, SourceNote không mang
 * data-chrome, và bốn cảnh tĩnh dùng frameloop demand có điều kiện.
 * Quyết định InfoSheet night-sky: docs/decisions/2026-12-14-p2-3-p2-7-stage-infra.md.
 */

const read = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

const FULL_BLEED = [
  "src/components/solar/solar-system.tsx",
  "src/components/galaxy/milky-way.tsx",
  "src/components/universe/universe.tsx",
  "src/components/sky/sky-map.tsx",
  "src/components/zoom/zoom-journey.tsx",
  "src/components/zoom/zoom-modes.tsx",
  "src/components/model-viewer/model-viewer-shell.tsx",
  "src/app/[locale]/night-sky/page.tsx",
  "src/app/[locale]/human-atlas/page.tsx",
];

test("StageFrame giữ công thức chiều cao duy nhất, trừ thanh tab di động", () => {
  const frame = read("src/components/immersive/stage-frame.tsx");
  assert.ok(
    frame.includes(
      "h-[calc(100dvh-4rem-3.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]",
    ),
  );
  assert.ok(frame.includes("lg:h-[calc(100dvh-5rem-env(safe-area-inset-top))]"));
  assert.ok(frame.includes("h-dvh min-h-0 lg:h-dvh"), "fullscreen trọn màn hình");
});

test("cả họ tràn viền dùng StageFrame, không trang nào chép công thức", () => {
  for (const rel of FULL_BLEED) {
    const source = read(rel);
    assert.ok(source.includes("<StageFrame"), `${rel} phải dùng StageFrame`);
    assert.ok(
      !source.includes("100dvh-4rem"),
      `${rel} không được chép công thức chiều cao`,
    );
  }
});

test("fullscreen một bản trong immersive-chrome; Aladin là ngoại lệ có ghi", () => {
  const chrome = read("src/components/immersive/immersive-chrome.tsx");
  assert.ok(chrome.includes("export function useStageFullscreen"));
  assert.ok(chrome.includes("requestFullscreen"));
  for (const rel of [
    "src/components/solar/solar-system.tsx",
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
    "src/components/model-viewer/model-viewer-shell.tsx",
    "src/components/night-sky/night-sky.tsx",
  ]) {
    const source = read(rel);
    assert.ok(source.includes("useStageFullscreen"), `${rel} dùng hook chung`);
    assert.ok(
      !source.includes("requestFullscreen"),
      `${rel} không chép bản fullscreen riêng`,
    );
  }
  // Ngoại lệ Aladin: lớp CSS thay Fullscreen API, lý do ghi trong hook.
  const aladin = read("src/hooks/use-aladin.ts");
  assert.ok(aladin.includes("aladin-fullscreen"));
  assert.ok(aladin.includes("KHÔNG dùng Fullscreen API"));
});

test("SourceNote không mang data-chrome và được dùng ở nơi ghi công", () => {
  const frame = read("src/components/immersive/stage-frame.tsx");
  const note = frame.slice(frame.indexOf("export function SourceNote"));
  assert.ok(note.includes("data-source-note"));
  assert.ok(
    !note.includes("data-chrome=") && !note.includes("data-chrome "),
    "SourceNote không được đánh dấu chrome (ẩn giao diện không ẩn ghi công)",
  );
  for (const rel of [
    "src/components/model-viewer/model-viewer-shell.tsx",
    "src/components/galaxy/milky-way.tsx",
    "src/components/universe/universe.tsx",
    "src/components/solar/solar-system.tsx",
    "src/components/night-sky/night-sky.tsx",
  ]) {
    assert.ok(read(rel).includes("<SourceNote"), `${rel} dùng SourceNote`);
  }
});

test("bốn cảnh tĩnh: frameloop demand có điều kiện + invalidate khi tương tác", () => {
  // PERF-10: biểu thức demand/always nay là nhịp NỀN truyền vào
  // useSceneFrameloop (ngoài viewport/tab ẩn hook hạ xuống never);
  // Canvas nhận frameloop={sceneLoop.frameloop}.
  const cases: Record<string, string[]> = {
    "src/components/periodic-table/atom-scene.tsx": [
      'useSceneFrameloop(!playing && !spin ? "demand" : "always")',
    ],
    "src/components/micro-world/dna/dna-scene.tsx": [
      '"demand" : "always"',
      "state.invalidate()",
    ],
    "src/components/universe/universe-scene.tsx": [
      '!settings.playing && !journey?.active ? "demand" : "always"',
      "state.invalidate()",
    ],
    // Build the Molecule đã gỡ 2026-12-15 — cảnh lab chỉ còn demand
    // khi reduced motion, invalidate qua rig khớp khung.
    "src/components/reaction-lab/lab-scene.tsx": [
      'useSceneFrameloop(reducedMotion ? "demand" : "always")',
      "state.invalidate()",
    ],
  };
  for (const [rel, pieces] of Object.entries(cases)) {
    const source = read(rel);
    for (const piece of pieces) {
      assert.ok(source.includes(piece), `${rel} thiếu ${piece}`);
    }
    assert.ok(
      source.includes("<InvalidateOnRender />"),
      `${rel} phải invalidate khi React render lại`,
    );
  }
});

test("smoothDelta một bản ở lib/three, mỗi họ cảnh một instance", () => {
  const lib = read("src/lib/three/smooth-delta.ts");
  assert.ok(lib.includes("export function createSmoothDelta"));
  const shared = read("src/components/solar/scene-shared.ts");
  assert.ok(shared.includes("createSmoothDelta()"));
  assert.ok(
    !shared.includes("smoothedDelta +="),
    "bản sao EMA trong solar phải bị xoá",
  );
  for (const rel of [
    "src/components/galaxy/galaxy-scene.tsx",
    "src/components/universe/universe-scene.tsx",
  ]) {
    assert.ok(
      read(rel).includes("const smoothDelta = createSmoothDelta();"),
      `${rel} tạo instance riêng`,
    );
  }
});
