import assert from "node:assert/strict";
import test from "node:test";

import {
  advanceSkyHints,
  angularDeltaDeg,
  currentSkyHint,
  initialSkyHintsState,
  loadSkyHintsState,
  persistSkyHintsDone,
  SKY_HINTS_STORAGE_KEY,
  SKY_HINT_ORDER,
  type HintFlagStorage,
} from "./hints";

function memoryStorage(seed?: Record<string, string>): HintFlagStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(seed ?? {}));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

test("chuỗi gợi ý bắt đầu ở bước kéo trời, chưa xong", () => {
  const state = initialSkyHintsState();
  assert.equal(state.done, false);
  assert.equal(currentSkyHint(state), "pan");
  assert.deepEqual([...SKY_HINT_ORDER], ["pan", "zoom", "pick"]);
});

test("thao tác khớp gợi ý đang hiện thì qua bước kế", () => {
  let state = initialSkyHintsState();
  state = advanceSkyHints(state, "pan");
  assert.equal(currentSkyHint(state), "zoom");
  state = advanceSkyHints(state, "zoom");
  assert.equal(currentSkyHint(state), "pick");
  state = advanceSkyHints(state, "pick");
  assert.equal(state.done, true);
  assert.equal(currentSkyHint(state), null);
});

test("thao tác không khớp gợi ý đang hiện không nhảy cóc", () => {
  const state = initialSkyHintsState();
  assert.equal(advanceSkyHints(state, "zoom"), state);
  assert.equal(advanceSkyHints(state, "pick"), state);
});

test("bấm gợi ý tiếp theo qua được mọi bước, kể cả bước cuối", () => {
  let state = initialSkyHintsState();
  state = advanceSkyHints(state, "next");
  assert.equal(currentSkyHint(state), "zoom");
  state = advanceSkyHints(state, "next");
  state = advanceSkyHints(state, "next");
  assert.equal(state.done, true);
});

test("tắt giữa chừng là kết thúc hẳn và giữ nguyên trạng thái sau đó", () => {
  let state = advanceSkyHints(initialSkyHintsState(), "pan");
  state = advanceSkyHints(state, "dismiss");
  assert.equal(state.done, true);
  assert.equal(advanceSkyHints(state, "zoom"), state);
  assert.equal(advanceSkyHints(state, "next"), state);
});

test("cờ đã xem trong kho làm chuỗi xong ngay từ đầu", () => {
  const storage = memoryStorage({ [SKY_HINTS_STORAGE_KEY]: "1" });
  const state = loadSkyHintsState(storage);
  assert.equal(state.done, true);
  assert.equal(currentSkyHint(state), null);
});

test("kho trống hoặc giá trị lạ thì coi như chưa xem", () => {
  assert.equal(loadSkyHintsState(memoryStorage()).done, false);
  const storage = memoryStorage({ [SKY_HINTS_STORAGE_KEY]: "yes" });
  assert.equal(loadSkyHintsState(storage).done, false);
});

test("ghi cờ xong thì lần đọc sau thấy đã xong", () => {
  const storage = memoryStorage();
  persistSkyHintsDone(storage);
  assert.equal(storage.data.get(SKY_HINTS_STORAGE_KEY), "1");
  assert.equal(loadSkyHintsState(storage).done, true);
});

test("kho ném lỗi thì đọc coi như chưa xem và ghi bỏ qua lặng lẽ", () => {
  const broken: HintFlagStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  assert.equal(loadSkyHintsState(broken).done, false);
  assert.doesNotThrow(() => persistSkyHintsDone(broken));
});

test("angularDeltaDeg đo khoảng cách góc ngắn nhất qua mốc 0/360", () => {
  assert.equal(angularDeltaDeg(10, 40), 30);
  assert.equal(angularDeltaDeg(350, 10), 20);
  assert.equal(angularDeltaDeg(0, 180), 180);
  assert.equal(angularDeltaDeg(270, 90), 180);
  assert.equal(angularDeltaDeg(45, 45), 0);
  assert.equal(angularDeltaDeg(-10, 10), 20);
});
