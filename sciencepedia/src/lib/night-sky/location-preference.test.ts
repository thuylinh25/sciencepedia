import { test } from "node:test";
import assert from "node:assert/strict";

import {
  customLocationFromCoordinates,
  customLocationLabel,
  distanceKm,
  loadSavedSkyLocation,
  nearestPresetWithinLabelRange,
  parseSavedSkyLocation,
  persistSkyLocation,
  resolveInitialLocation,
  SKY_LOCATION_STORAGE_KEY,
} from "./location-preference";
import { DEFAULT_LOCATION, findSkyLocation } from "./locations";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    data,
  };
}

test("mở trang: ?loc hợp lệ thắng lựa chọn đã lưu", () => {
  assert.deepEqual(
    resolveInitialLocation({
      locParam: "da-nang",
      saved: { kind: "preset", id: "hue" },
    }),
    { source: "url", id: "da-nang" },
  );
});

test("mở trang: không có ?loc thì khôi phục lựa chọn đã lưu, không xin định vị", () => {
  const saved = {
    kind: "custom" as const,
    lat: 21.3227,
    lon: 105.4024,
    tz: "Asia/Ho_Chi_Minh",
  };
  assert.deepEqual(resolveInitialLocation({ locParam: null, saved }), {
    source: "saved",
    saved,
  });
});

test("mở trang: chưa lưu gì thì xin định vị, dự phòng mặc định Hà Nội", () => {
  assert.deepEqual(
    resolveInitialLocation({ locParam: null, saved: null }),
    { source: "geolocation", fallbackId: DEFAULT_LOCATION.id },
  );
  assert.equal(DEFAULT_LOCATION.id, "ha-noi");
});

test("mở trang: ?loc lạ bị bỏ qua, rơi xuống lựa chọn đã lưu", () => {
  assert.deepEqual(
    resolveInitialLocation({
      locParam: "khong-co-noi-nay",
      saved: { kind: "preset", id: "hue" },
    }),
    { source: "saved", saved: { kind: "preset", id: "hue" } },
  );
});

test("lựa chọn thủ công và toạ độ định vị sống qua lần tải lại", () => {
  const storage = fakeStorage();
  persistSkyLocation(storage, { kind: "preset", id: "da-lat" });
  assert.deepEqual(loadSavedSkyLocation(storage), {
    kind: "preset",
    id: "da-lat",
  });

  persistSkyLocation(storage, {
    kind: "custom",
    lat: 21.3227,
    lon: 105.4024,
    tz: "Asia/Ho_Chi_Minh",
  });
  assert.deepEqual(loadSavedSkyLocation(storage), {
    kind: "custom",
    lat: 21.3227,
    lon: 105.4024,
    tz: "Asia/Ho_Chi_Minh",
  });
  assert.ok(storage.data.has(SKY_LOCATION_STORAGE_KEY));
});

test("dữ liệu đã lưu hỏng thì coi như chưa lưu", () => {
  assert.equal(parseSavedSkyLocation(null), null);
  assert.equal(parseSavedSkyLocation("{không phải json"), null);
  assert.equal(
    parseSavedSkyLocation(JSON.stringify({ kind: "preset", id: "sao-hoa" })),
    null,
  );
  assert.equal(
    parseSavedSkyLocation(
      JSON.stringify({
        kind: "custom",
        lat: 999,
        lon: 105,
        tz: "Asia/Ho_Chi_Minh",
      }),
    ),
    null,
  );
  assert.equal(
    parseSavedSkyLocation(
      JSON.stringify({ kind: "custom", lat: 21, lon: 105, tz: "Không/Có" }),
    ),
    null,
  );
});

test("Việt Trì không bị gắn nhãn Hà Nội dù Hà Nội là mục gần nhất", () => {
  // Toạ độ quanh trung tâm Việt Trì; danh mục không có Việt Trì.
  const vietTri = { lat: 21.3227, lon: 105.4024 };
  const haNoi = findSkyLocation("ha-noi");
  assert.ok(haNoi);
  assert.ok(distanceKm(vietTri, haNoi) > 55, "Việt Trì cách Hà Nội >55 km");
  assert.equal(
    nearestPresetWithinLabelRange(vietTri.lat, vietTri.lon),
    undefined,
  );
  const custom = customLocationFromCoordinates(
    vietTri.lat,
    vietTri.lon,
    "Asia/Ho_Chi_Minh",
  );
  assert.equal(custom.nearestId, undefined);
  assert.equal(
    customLocationLabel(custom, false, "Vị trí của bạn"),
    "Vị trí của bạn",
  );
  assert.equal(
    customLocationLabel(custom, true, "Your location"),
    "Your location",
  );
});

test("toạ độ thật sự trong Hà Nội thì nhãn Hà Nội, toạ độ vẫn là của người đọc", () => {
  const custom = customLocationFromCoordinates(
    21.03,
    105.85,
    "Asia/Ho_Chi_Minh",
  );
  assert.equal(custom.nearestId, "ha-noi");
  assert.equal(custom.lat, 21.03);
  assert.equal(custom.lon, 105.85);
  assert.equal(customLocationLabel(custom, false, "Vị trí của bạn"), "Hà Nội");
  assert.equal(customLocationLabel(custom, true, "Your location"), "Hanoi");
});
