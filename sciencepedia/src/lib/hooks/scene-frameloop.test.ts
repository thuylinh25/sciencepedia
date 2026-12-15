import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

import { resolveSceneFrameloop } from "./scene-frameloop";

/**
 * PERF-10: vòng lặp render 3D phải dừng khi canvas ngoài viewport
 * hoặc tab ẩn, và quay lại ĐÚNG nhịp nền của cảnh khi hiện lại —
 * cảnh chuyển động liên tục không được kẹt ở demand/never, cảnh tĩnh
 * demand không được bị nâng lên always (hao pin trở lại).
 */

test("hiện trên màn hình + tab đang xem: giữ nhịp nền của cảnh", () => {
  const visible = { inViewport: true, documentHidden: false };
  assert.equal(resolveSceneFrameloop("always", visible), "always");
  assert.equal(resolveSceneFrameloop("demand", visible), "demand");
  assert.equal(resolveSceneFrameloop("never", visible), "never");
});

test("ngoài viewport hoặc tab ẩn: dừng hẳn mọi nhịp nền", () => {
  for (const base of ["always", "demand", "never"] as const) {
    assert.equal(
      resolveSceneFrameloop(base, { inViewport: false, documentHidden: false }),
      "never",
    );
    assert.equal(
      resolveSceneFrameloop(base, { inViewport: true, documentHidden: true }),
      "never",
    );
  }
});

test("mọi Canvas R3F đều qua useSceneFrameloop của shell-kit", () => {
  const scenes = [
    "src/components/climate/globe-scene.tsx",
    "src/components/galaxy/galaxy-scene.tsx",
    "src/components/micro-world/dna/dna-scene.tsx",
    "src/components/micro-world/hub-card-scene.tsx",
    "src/components/model-viewer/model-scene.tsx",
    "src/components/periodic-table/atom-scene.tsx",
    "src/components/reaction-lab/lab-scene.tsx",
    "src/components/solar/globe-scene.tsx",
    "src/components/solar/scene.tsx",
    "src/components/universe/universe-scene.tsx",
  ];
  for (const rel of scenes) {
    const text = readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.ok(
      text.includes("useSceneFrameloop"),
      `${rel}: Canvas chưa qua useSceneFrameloop (PERF-10)`,
    );
    assert.ok(
      /frameloop=\{sceneLoop\.frameloop\}/.test(text),
      `${rel}: frameloop phải lấy từ sceneLoop, không ghi cứng`,
    );
    assert.ok(
      /ref=\{sceneLoop\.ref\}/.test(text),
      `${rel}: thiếu ref={sceneLoop.ref} để IntersectionObserver theo dõi canvas`,
    );
  }
});
