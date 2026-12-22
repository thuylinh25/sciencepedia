import assert from "node:assert/strict";
import { test } from "node:test";

import {
  finishModelBytes,
  getModelLoadState,
  reportModelBytes,
} from "./model-load-progress";

test("tiến độ theo byte tăng dần, không kẹt 0% rồi nhảy 100%", () => {
  reportModelBytes("a.glb", 0, 1000);
  assert.equal(getModelLoadState().active, true);
  assert.equal(getModelLoadState().progress, 0);
  reportModelBytes("a.glb", 250, 1000);
  assert.equal(getModelLoadState().progress, 25);
  reportModelBytes("a.glb", 999, 1000);
  assert.equal(getModelLoadState().progress, 99);
  finishModelBytes("a.glb");
  assert.equal(getModelLoadState().active, false);
});

test("hai mô hình song song cộng byte; xong một cái vẫn còn tiến độ", () => {
  reportModelBytes("a.glb", 500, 1000);
  reportModelBytes("b.glb", 500, 3000);
  assert.equal(getModelLoadState().progress, 25);
  finishModelBytes("a.glb");
  assert.equal(getModelLoadState().active, true);
  assert.equal(getModelLoadState().progress, 16);
  finishModelBytes("b.glb");
  assert.equal(getModelLoadState().active, false);
});
