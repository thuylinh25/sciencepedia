import { test } from "node:test";
import assert from "node:assert/strict";

import {
  completeLearnLesson,
  constellationLearned,
  initialLearnProgress,
  loadLearnProgress,
  numberedProgress,
  persistLearnProgress,
  setLearnBeat,
  startLearnLesson,
  suggestedNextLesson,
  type LearnProgressState,
} from "./learn-progress";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    map,
  };
}

test("trạng thái đầu: chưa học gì, gợi ý là bài mở đầu", () => {
  const state = initialLearnProgress();
  assert.deepEqual(numberedProgress(state), { done: 0, total: 12 });
  assert.equal(suggestedNextLesson(state), "orientation");
});

test("học xong bài mở đầu thì gợi ý chuyển sang Bài 1", () => {
  const state = completeLearnLesson(initialLearnProgress(), "orientation");
  assert.equal(suggestedNextLesson(state), "ursa-major");
  assert.deepEqual(numberedProgress(state), { done: 0, total: 12 });
  assert.equal(constellationLearned(state, "const-ursa-minor"), true);
});

test("bài đang dở được gợi ý trước, và hoàn thành thì dọn dở", () => {
  let state = startLearnLesson(initialLearnProgress(), "orion");
  state = setLearnBeat(state, 3);
  assert.equal(suggestedNextLesson(state), "orion");
  assert.equal(state.current?.beat, 3);
  state = completeLearnLesson(state, "orion");
  assert.equal(state.current, null);
  assert.ok(state.completed.includes("orion"));
  assert.deepEqual(numberedProgress(state), { done: 1, total: 12 });
});

test("gợi ý tôn trọng bài neo: Xử Nữ không được gợi ý trước Mục Phu", () => {
  // Học hết trừ bootes và virgo: gợi ý phải là bootes (neo của virgo).
  const allBut = [
    "orientation", "ursa-major", "ursa-minor", "cassiopeia", "orion",
    "taurus", "gemini", "canis-major", "leo", "scorpius", "summer-triangle",
  ];
  const state: LearnProgressState = { completed: allBut, current: null };
  assert.equal(suggestedNextLesson(state), "bootes");
});

test("học hết 13 bài thì không còn gợi ý", () => {
  const state = completeLearnLesson(
    {
      completed: [
        "orientation", "ursa-major", "ursa-minor", "cassiopeia", "orion",
        "taurus", "gemini", "canis-major", "leo", "bootes", "virgo",
        "scorpius",
      ],
      current: null,
    },
    "summer-triangle",
  );
  assert.equal(suggestedNextLesson(state), null);
  assert.deepEqual(numberedProgress(state), { done: 12, total: 12 });
  assert.equal(constellationLearned(state, "const-cygnus"), true);
  assert.equal(constellationLearned(state, "const-pegasus"), false);
});

test("ghi rồi đọc lại qua kho giả: nguyên vẹn; bài lạ bị lọc bỏ", () => {
  const storage = fakeStorage();
  const state = completeLearnLesson(
    startLearnLesson(initialLearnProgress(), "leo"),
    "orion",
  );
  persistLearnProgress(storage, state);
  const loaded = loadLearnProgress(storage);
  assert.deepEqual(loaded.completed, ["orion"]);
  assert.deepEqual(loaded.current, { lessonId: "leo", beat: 0 });

  const dirty = fakeStorage({
    "night-sky-learn-v1": JSON.stringify({
      completed: ["orion", "khong-ton-tai"],
      current: { lessonId: "khong-ton-tai", beat: 2 },
    }),
  });
  const cleaned = loadLearnProgress(dirty);
  assert.deepEqual(cleaned.completed, ["orion"]);
  assert.equal(cleaned.current, null);
});

test("kho hỏng hoặc trống thì coi như chưa học, không sập", () => {
  assert.deepEqual(loadLearnProgress(fakeStorage()), initialLearnProgress());
  const broken = fakeStorage({ "night-sky-learn-v1": "{không phải json" });
  assert.deepEqual(loadLearnProgress(broken), initialLearnProgress());
  const wrongShape = fakeStorage({
    "night-sky-learn-v1": JSON.stringify({ completed: "orion" }),
  });
  assert.deepEqual(loadLearnProgress(wrongShape), initialLearnProgress());
});
