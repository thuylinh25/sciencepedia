import assert from "node:assert/strict";
import { test } from "node:test";

import { shouldPauseAmbient } from "./ambient-animation-pause";

test("PERF-12: starfield trong viewport thì không dừng animation", () => {
  assert.equal(shouldPauseAmbient(true), false);
});

test("PERF-12: starfield ngoài viewport thì dừng animation", () => {
  assert.equal(shouldPauseAmbient(false), true);
});
