import assert from "node:assert/strict";
import { test } from "node:test";

import { buildCosmicWeb } from "./cosmic-web";

test("cosmic web: mỗi hạt có aSize riêng trong dải kẹp, hình thái deterministic", () => {
  const a = buildCosmicWeb();
  const b = buildCosmicWeb();
  for (const [geometry, min, max] of [
    [a.filamentFog, 0.16, 0.32],
    [a.galaxies, 0.035, 0.11],
    [a.nodes, 0.3, 0.85],
  ] as const) {
    const pos = geometry.getAttribute("position");
    const size = geometry.getAttribute("aSize");
    assert.ok(size, "thiếu aSize");
    assert.equal(size.count, pos.count);
    for (let i = 0; i < size.count; i += 1) {
      assert.ok(size.getX(i) >= min && size.getX(i) <= max);
    }
  }
  assert.deepEqual(a.counts, b.counts);
  assert.equal(
    a.galaxies.getAttribute("position").getX(0),
    b.galaxies.getAttribute("position").getX(0),
  );
  assert.ok(a.counts.galaxies > 10_000);
  assert.ok(a.counts.filaments > 0);
});
