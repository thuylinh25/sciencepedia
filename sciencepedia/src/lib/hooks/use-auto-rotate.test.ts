import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  AUTO_ROTATE_RAD_PER_SEC,
  AUTO_ROTATE_RESUME_DELAY_MS,
  AUTO_ROTATE_STOP_MS,
  resolveAutoRotate,
} from "./use-auto-rotate";

/**
 * DELTA-C1/C4 (kiểm toán delta 2026-12-15): nút tự xoay phải thật với
 * mọi người. Mặc định bật; giảm chuyển động/Save-Data thì mặc định tắt;
 * bấm tay ghi đè được cả hai chiều — không còn nút chết.
 */

test("chưa bấm: mặc định bật khi không có tín hiệu chống chuyển động", () => {
  assert.equal(
    resolveAutoRotate({ choice: null, reducedMotion: false, saveData: false }),
    true,
  );
});

test("chưa bấm: giảm chuyển động hoặc Save-Data thì mặc định tắt", () => {
  assert.equal(
    resolveAutoRotate({ choice: null, reducedMotion: true, saveData: false }),
    false,
  );
  assert.equal(
    resolveAutoRotate({ choice: null, reducedMotion: false, saveData: true }),
    false,
  );
});

test("bấm tay ghi đè giảm chuyển động và Save-Data (C1: hết nút chết)", () => {
  assert.equal(
    resolveAutoRotate({ choice: true, reducedMotion: true, saveData: true }),
    true,
  );
  assert.equal(
    resolveAutoRotate({ choice: false, reducedMotion: false, saveData: false }),
    false,
  );
});

test("hằng số C3/C4 nằm trong khoảng audit yêu cầu", () => {
  assert.equal(AUTO_ROTATE_RESUME_DELAY_MS, 4_000);
  assert.ok(AUTO_ROTATE_STOP_MS >= 45_000 && AUTO_ROTATE_STOP_MS <= 60_000);
});

/**
 * Các bề mặt tự xoay phải đi qua hook chung — quay lại mẫu
 * `choice && !reducedMotion` ở bất kỳ bề mặt nào là hồi quy C1.
 */
const SURFACES = [
  "src/components/model-viewer/model-viewer-shell.tsx",
  "src/components/micro-world/dna/dna-experience.tsx",
  "src/components/sky/aladin-canvas.tsx",
  "src/components/human-atlas/human-atlas.tsx",
];

test("mọi bề mặt tự xoay dùng useAutoRotate, không cổng reduced-motion riêng", () => {
  for (const rel of SURFACES) {
    const src = readFileSync(join(process.cwd(), rel), "utf8");
    assert.ok(src.includes("useAutoRotate"), `${rel}: thiếu useAutoRotate`);
    assert.ok(
      !/&&\s*!reducedMotion/.test(src),
      `${rel}: còn cổng && !reducedMotion làm nút chết`,
    );
  }
});

test("nhãn tự xoay nhất quán 'Tự xoay'/'Auto-rotate' và hiện trên mobile (C6)", () => {
  const vi = JSON.parse(
    readFileSync(join(process.cwd(), "messages/vi.json"), "utf8"),
  ) as Record<string, Record<string, unknown>>;
  const en = JSON.parse(
    readFileSync(join(process.cwd(), "messages/en.json"), "utf8"),
  ) as Record<string, Record<string, unknown>>;
  for (const ns of ["sky", "cell", "cellType"]) {
    assert.equal(vi[ns]?.autoRotate, "Tự xoay", `vi.${ns}.autoRotate`);
    assert.equal(en[ns]?.autoRotate, "Auto-rotate", `en.${ns}.autoRotate`);
  }
  // Nhãn chữ của nút không bị ẩn ở khổ mobile nữa.
  for (const rel of SURFACES.slice(0, 3)) {
    const src = readFileSync(join(process.cwd(), rel), "utf8");
    assert.ok(
      !/hidden (sm|xl):inline">\{[^}]*autoRotate/.test(src),
      `${rel}: nhãn Tự xoay còn ẩn trên mobile`,
    );
  }
});

test("tốc độ tự xoay êm: 0,05 rad/s, một vòng trên 2 phút (chủ trang 2026-12-18)", () => {
  assert.equal(AUTO_ROTATE_RAD_PER_SEC, 0.05);
  assert.ok((2 * Math.PI) / AUTO_ROTATE_RAD_PER_SEC > 120);
  // Ba cảnh Thế giới vi mô/DNA dùng hằng số chung, không tự khai tốc độ riêng.
  for (const rel of [
    "src/components/model-viewer/model-scene.tsx",
    "src/components/micro-world/dna/dna-scene.tsx",
    "src/components/micro-world/hub-card-scene.tsx",
  ]) {
    const src = readFileSync(join(process.cwd(), rel), "utf8");
    assert.ok(
      src.includes("AUTO_ROTATE_RAD_PER_SEC"),
      `${rel}: thiếu hằng số tốc độ dùng chung`,
    );
    assert.ok(
      !/SPIN_RAD_PER_SEC\s*=/.test(src),
      `${rel}: còn hằng số tốc độ riêng`,
    );
  }
});
