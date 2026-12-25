import { test } from "node:test";
import assert from "node:assert/strict";

import cellData from "./cell/cell-types.json";
import {
  ASSET_MIME,
  MODEL_BUDGET,
  MODEL_KEY_OVERRIDES,
  cacheControlForKey,
  checkModelBudgets,
  formatBytes,
  hashedModelKey,
  isHashedModelKey,
  isModelKey,
  modelAssetKey,
} from "./glb-assets";
import { MICRO_MODELS } from "./micro-world";

test(".glb có MIME model/gltf-binary — 7 mô hình trên R2 từng mang Content-Type undefined", () => {
  assert.equal(ASSET_MIME[".glb"], "model/gltf-binary");
  // Thiếu dòng này thì assets:upload lặng lẽ bỏ qua video.
  assert.equal(ASSET_MIME[".mp4"], "video/mp4");
});

test("khoá có dấu vân: đúng dạng, đệm immutable; khoá trơn đệm một ngày", () => {
  const hashed = hashedModelKey("dna", "0123456789abcdef".repeat(4));
  assert.equal(hashed, "models/dna.0123456789.glb");
  assert.equal(isHashedModelKey(hashed), true);
  assert.equal(isModelKey(hashed), true);
  assert.equal(isModelKey("models/dna.glb"), true);
  assert.equal(isModelKey("covers/dna.webp"), false);
  assert.equal(
    cacheControlForKey(hashed),
    "public, max-age=31536000, immutable",
  );
  assert.equal(cacheControlForKey("models/dna.glb"), "public, max-age=86400");
  // Biến thể ảnh có dấu vân vẫn immutable qua cờ truyền vào.
  assert.equal(
    cacheControlForKey("sky/m31.3f2a9c1e-640.webp", true),
    "public, max-age=31536000, immutable",
  );
});

test("mọi mô hình vi mô suy ra đúng một khoá GLB hợp lệ, không trùng", () => {
  const keys = MICRO_MODELS.map((m) => modelAssetKey(m.id));
  assert.equal(new Set(keys).size, keys.length);
  for (const key of keys) assert.equal(isModelKey(key), true, key);
});

test("cell-types.json và MODEL_KEY_OVERRIDES khớp nhau — hai nơi ghi khoá không được lệch", () => {
  const types = (cellData as { types: { id: string; model: string }[] }).types;
  for (const type of types) {
    assert.equal(isModelKey(type.model), true, type.model);
    assert.equal(
      type.model,
      modelAssetKey(type.id),
      `${type.id}: cell-types ghi ${type.model}, resolver cho ${modelAssetKey(type.id)}`,
    );
  }
  for (const [id, key] of Object.entries(MODEL_KEY_OVERRIDES)) {
    assert.equal(isHashedModelKey(key), true, `${id} → ${key}`);
  }
});

test("ngân sách: dưới mục tiêu thì yên, vượt mục tiêu CẢNH, vượt trần CHẶN", () => {
  const ok = checkModelBudgets([{ key: "models/a.glb", bytes: 500 * 1024 }]);
  assert.deepEqual(ok.findings, []);
  assert.equal(ok.totalBytes, 500 * 1024);

  const warn = checkModelBudgets([
    { key: "models/a.glb", bytes: MODEL_BUDGET.perModelTargetBytes + 1 },
  ]);
  assert.equal(warn.findings.length, 1);
  assert.equal(warn.findings[0].level, "CẢNH");

  const block = checkModelBudgets([
    { key: "models/a.glb", bytes: MODEL_BUDGET.perModelMaxBytes + 1 },
  ]);
  assert.equal(block.findings[0].level, "CHẶN");
});

test("ngân sách tổng: cộng dồn qua nhiều mô hình nhỏ vẫn bị bắt", () => {
  const many = Array.from({ length: 40 }, (_, i) => ({
    key: `models/m${i}.glb`,
    bytes: 900 * 1024,
  }));
  const { totalBytes, findings } = checkModelBudgets(many);
  assert.equal(totalBytes, 40 * 900 * 1024);
  assert.ok(findings.some((f) => f.level === "CẢNH" && f.message.includes("Tổng")));
});

test("formatBytes đọc được ở cả ba thang", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(551 * 1024), "551 KB");
  assert.equal(formatBytes(3392100), "3.23 MiB");
});
