import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  isEarthIntelligenceManifest,
  type EarthIntelligenceManifest,
} from "./earth-intelligence";

const manifestPath = path.join(
  process.cwd(),
  "public/data/earth-intelligence/manifest.json",
);

test("manifest Earth Intelligence là dữ liệu thật có attribution và asset tồn tại", () => {
  assert.ok(existsSync(manifestPath), "thiếu manifest AlphaEarth đã xử lý");
  const manifest = JSON.parse(
    readFileSync(manifestPath, "utf8"),
  ) as EarthIntelligenceManifest;
  assert.ok(isEarthIntelligenceManifest(manifest));
  assert.equal(
    manifest.attribution,
    "The AlphaEarth Foundations Satellite Embedding dataset is produced by Google and Google DeepMind.",
  );
  assert.match(manifest.license, /CC BY 4\.0/);
  for (const region of manifest.regions) {
    assert.ok(region.boundsWgs84[0] < region.boundsWgs84[2]);
    assert.ok(region.boundsWgs84[1] < region.boundsWgs84[3]);
    for (const year of region.years) {
      assert.ok(year.year >= 2017 && year.year <= 2025);
      assert.ok(year.validFraction >= 0 && year.validFraction <= 1);
      assert.ok(
        existsSync(path.join(process.cwd(), "public", year.embeddingImage)),
        `thiếu asset ${year.embeddingImage}`,
      );
    }
    for (const comparison of region.comparisons) {
      assert.ok(comparison.fromYear < comparison.toYear);
      assert.ok(comparison.meanCosine >= -1 && comparison.meanCosine <= 1);
      assert.ok(comparison.medianCosine >= -1 && comparison.medianCosine <= 1);
      assert.ok(comparison.validPixels > 0);
      assert.ok(
        existsSync(path.join(process.cwd(), "public", comparison.changeImage)),
        `thiếu asset ${comparison.changeImage}`,
      );
    }
  }
});
