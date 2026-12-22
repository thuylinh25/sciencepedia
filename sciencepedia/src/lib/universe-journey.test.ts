import assert from "node:assert/strict";
import { test } from "node:test";

import { COSMIC_LANDMARKS, landmarkPosition } from "./universe-data";
import {
  IDLE_JOURNEY,
  UNIVERSE_JOURNEY_STOPS,
  journeyHomeRotation,
  journeyLandmark,
  journeyReducer,
  journeyRegionMarker,
  journeyTarget,
} from "./universe-journey";

test("mọi chặng trỏ vào mốc có thật trong cảnh hoặc là chặng toàn cảnh", () => {
  const landmarkIds = new Set(COSMIC_LANDMARKS.map((item) => item.id));
  for (const stop of UNIVERSE_JOURNEY_STOPS) {
    if (stop.landmarkId !== null) {
      assert.ok(
        landmarkIds.has(stop.landmarkId),
        `chặng ${stop.id} trỏ tới mốc không tồn tại: ${stop.landmarkId}`,
      );
      assert.deepEqual(
        journeyTarget(stop),
        landmarkPosition(journeyLandmark(stop)!),
      );
    } else {
      assert.ok(stop.target, `chặng ${stop.id} thiếu điểm ngắm`);
    }
  }
  // Các mốc gắn tên chính đều được ghé (Andromeda gộp vào Cụm địa phương)
  const visited = new Set(
    UNIVERSE_JOURNEY_STOPS.map((stop) => stop.landmarkId),
  );
  for (const id of ["milky-way", "local-group", "virgo", "coma", "great-attractor"]) {
    assert.ok(visited.has(id), `chưa ghé mốc ${id}`);
  }
});

test("lời dẫn song ngữ đầy đủ, khoảng cách camera hợp lệ", () => {
  const ids = new Set<string>();
  for (const stop of UNIVERSE_JOURNEY_STOPS) {
    assert.ok(!ids.has(stop.id), `trùng id chặng ${stop.id}`);
    ids.add(stop.id);
    for (const text of [stop.name, stop.nameEn, stop.caption, stop.captionEn]) {
      assert.ok(text.trim().length > 0, `chặng ${stop.id} thiếu chữ`);
    }
    assert.ok(stop.distance >= 2 && stop.distance <= 70);
    assert.ok(stop.height >= 0);
  }
});

test("chặng giả lập tự khai giả lập trong lời dẫn", () => {
  // Cảnh là dữ liệu giả lập: ít nhất chặng sợi + toàn cảnh phải nói rõ,
  // không trình bày vị trí nút như số đo.
  for (const id of ["filament", "cosmic-web"]) {
    const stop = UNIVERSE_JOURNEY_STOPS.find((item) => item.id === id)!;
    assert.match(stop.caption, /giả lập/);
    assert.match(stop.captionEn, /simulat/i);
  }
});

test("máy trạng thái: bắt đầu, tạm dừng, kéo tay, tiếp/lùi, thoát", () => {
  let state = journeyReducer(IDLE_JOURNEY, {
    type: "start",
    playingBefore: false,
  });
  assert.deepEqual(state, {
    active: true,
    step: 0,
    paused: false,
    playingBefore: false,
  });

  state = journeyReducer(state, { type: "user-drag" });
  assert.equal(state.paused, true);
  state = journeyReducer(state, { type: "resume" });
  assert.equal(state.paused, false);
  state = journeyReducer(state, { type: "toggle-pause" });
  assert.equal(state.paused, true);

  state = journeyReducer(state, { type: "next" });
  assert.equal(state.step, 1);
  state = journeyReducer(state, { type: "prev" });
  assert.equal(state.step, 0);
  // Lùi ở chặng đầu: đứng yên, không âm
  assert.equal(journeyReducer(state, { type: "prev" }).step, 0);

  state = journeyReducer(state, { type: "goto", step: 99 });
  assert.equal(state.step, UNIVERSE_JOURNEY_STOPS.length - 1);

  // Thoát giữ lại trạng thái quay trước chuyến bay để khôi phục
  state = journeyReducer(state, { type: "exit" });
  assert.deepEqual(state, { ...IDLE_JOURNEY, playingBefore: false });
});

test("hết chặng cuối thì chuyến bay kết thúc; hành động khi nghỉ là no-op", () => {
  let state = journeyReducer(IDLE_JOURNEY, {
    type: "start",
    playingBefore: true,
  });
  for (let i = 0; i < UNIVERSE_JOURNEY_STOPS.length; i++) {
    state = journeyReducer(state, { type: "advance" });
  }
  assert.equal(state.active, false);
  assert.equal(state.playingBefore, true);

  for (const action of [
    { type: "pause" },
    { type: "next" },
    { type: "prev" },
    { type: "advance" },
    { type: "exit" },
  ] as const) {
    assert.equal(journeyReducer(IDLE_JOURNEY, action), IDLE_JOURNEY);
  }
});

test("mọi chặng du hành đều có nhãn chỉ đích: mốc tự chỉ, toàn cảnh khoanh vùng", () => {
  for (const stop of UNIVERSE_JOURNEY_STOPS) {
    const region = journeyRegionMarker(stop);
    if (stop.landmarkId) {
      assert.equal(region, null, `${stop.id} có mốc thì mốc tự mang nhãn`);
    } else {
      assert.ok(region && region.ringRadius > 0 && region.labelHeight > 0);
    }
  }
  // Mạng vũ trụ trượt về bội số 2π gần nhất khi du hành bắt đầu.
  assert.equal(journeyHomeRotation(0.4), 0);
  assert.equal(journeyHomeRotation(Math.PI * 2 - 0.4), Math.PI * 2);
});
