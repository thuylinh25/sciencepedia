import assert from "node:assert/strict";
import { test } from "node:test";

import {
  EPIC_MANIFEST_MAX_AGE_MS,
  epicImageUrl,
  epicThumbUrl,
  latestDayOnly,
  mirrorKey,
  readManifest,
  type EpicImage,
} from "./epic";

const shot = (date: string, extra: Partial<EpicImage> = {}): EpicImage => ({
  identifier: date.replace(/\D/g, ""),
  caption: "",
  image: `epic_1b_${date.replace(/\D/g, "")}`,
  date,
  version: "04",
  ...extra,
});
const now = Date.parse("2026-12-25T06:00:00Z");
const at = (age: number) => new Date(now - age).toISOString();

test("bản kê mới thì dùng; quá hai ngày, rỗng hay sai dạng thì bỏ để quay về NASA", () => {
  const images = [shot("2026-12-22 00:36:34", { key: "earth-live/a.webp" })];
  assert.deepEqual(readManifest({ checkedAt: at(3_600_000), images }, now), images);
  assert.equal(readManifest({ checkedAt: at(EPIC_MANIFEST_MAX_AGE_MS + 1), images }, now), null);
  assert.equal(readManifest({ checkedAt: "hỏng", images }, now), null);
  assert.equal(readManifest({ checkedAt: at(0), images: [] }, now), null);
  assert.equal(readManifest(null, now), null);
});

test("bản kê không trỏ được ra ngoài thư mục earth-live", () => {
  for (const bad of [{ key: "https://evil.example/a.webp" }, { thumb: "javascript:1" }, { image: "../x" }]) {
    const images = [shot("2026-12-22 00:36:34", bad)];
    assert.equal(readManifest({ checkedAt: at(0), images }, now), null);
  }
});

test("chỉ giữ ngày mới nhất, theo giờ chụp", () => {
  const picked = latestDayOnly([
    shot("2026-12-22 05:00:00"),
    shot("2026-12-21 23:00:00"),
    shot("2026-12-22 01:00:00"),
  ]);
  assert.deepEqual(picked.map((i) => i.date), ["2026-12-22 01:00:00", "2026-12-22 05:00:00"]);
});

test("ảnh có khoá R2 lấy từ R2, không có thì từ NASA; xử lý lại thì đổi khoá", () => {
  const raw = shot("2026-12-22 00:36:34");
  assert.equal(
    epicImageUrl(raw),
    "https://epic.gsfc.nasa.gov/archive/natural/2026/12/22/jpg/epic_1b_20261222003634.jpg",
  );
  assert.match(epicThumbUrl(raw), /\/thumbs\/epic_1b_20261222003634\.jpg$/);
  assert.equal(mirrorKey(raw), "earth-live/epic_1b_20261222003634-v04.webp");
  assert.notEqual(mirrorKey(raw), mirrorKey({ ...raw, version: "05" }));
  assert.match(epicImageUrl({ ...raw, key: mirrorKey(raw) }), /\/earth-live\/epic_1b_20261222003634-v04\.webp$/);
});
