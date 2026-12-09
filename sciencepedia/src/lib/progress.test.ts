import { test } from "node:test";
import assert from "node:assert/strict";

import {
  ARTICLES_READ_KEY,
  ARTICLES_READ_LIMIT,
  ATLAS_SYSTEMS_KEY,
  buildProgressSnapshot,
  emptyProgressSnapshot,
  liveModelTotal,
  loadArticlesRead,
  loadAtlasSystemsVisited,
  parseTimedVisits,
  recordArticleRead,
  recordAtlasSystemVisit,
  recordTimedVisit,
  type TimedVisit,
} from "./progress";
import { initialLearnProgress } from "./night-sky/learn-progress";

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

test("parse: chưa có gì / JSON hỏng / sai hình đều về danh sách rỗng", () => {
  assert.deepEqual(parseTimedVisits(null), []);
  assert.deepEqual(parseTimedVisits(""), []);
  assert.deepEqual(parseTimedVisits("{hỏng"), []);
  assert.deepEqual(parseTimedVisits('{"không":"phải mảng"}'), []);
  assert.deepEqual(parseTimedVisits("[1, 2, 3]"), []);
});

test("parse: lọc mục sai hình, giữ mục đúng", () => {
  const visits = parseTimedVisits(
    JSON.stringify([
      { id: "skeletal", at: 100 },
      { id: 42, at: 200 },
      { id: "nervous" },
      { id: "", at: 300 },
      { id: "muscular", at: "không phải số" },
      null,
      { id: "cardiac", at: 50 },
    ]),
  );
  assert.deepEqual(visits, [
    { id: "skeletal", at: 100 },
    { id: "cardiac", at: 50 },
  ]);
});

test("parse: trùng id giữ mốc MỚI NHẤT và sắp mới nhất trước", () => {
  const visits = parseTimedVisits(
    JSON.stringify([
      { id: "a", at: 10 },
      { id: "b", at: 30 },
      { id: "a", at: 99 },
      { id: "a", at: 5 },
    ]),
  );
  assert.deepEqual(visits, [
    { id: "a", at: 99 },
    { id: "b", at: 30 },
  ]);
});

test("record: xem mới đứng đầu; xem lại chỉ cập nhật mốc, không trùng", () => {
  let visits: TimedVisit[] = [];
  visits = recordTimedVisit(visits, "skeletal", 100);
  visits = recordTimedVisit(visits, "nervous", 200);
  assert.deepEqual(visits, [
    { id: "nervous", at: 200 },
    { id: "skeletal", at: 100 },
  ]);
  visits = recordTimedVisit(visits, "skeletal", 300);
  assert.deepEqual(visits, [
    { id: "skeletal", at: 300 },
    { id: "nervous", at: 200 },
  ]);
});

test("record: trần cắt mục CŨ NHẤT trước", () => {
  let visits: TimedVisit[] = [];
  visits = recordTimedVisit(visits, "a", 1, 2);
  visits = recordTimedVisit(visits, "b", 2, 2);
  visits = recordTimedVisit(visits, "c", 3, 2);
  assert.deepEqual(
    visits.map((v) => v.id),
    ["c", "b"],
  );
});

test("bài viết: trần ARTICLES_READ_LIMIT (50) khi ghi liên tiếp", () => {
  let visits: TimedVisit[] = [];
  for (let i = 0; i < ARTICLES_READ_LIMIT + 5; i += 1) {
    visits = recordArticleRead(visits, `bai-${i}`, i + 1);
  }
  assert.equal(visits.length, ARTICLES_READ_LIMIT);
  assert.equal(visits[0].id, `bai-${ARTICLES_READ_LIMIT + 4}`);
  assert.equal(visits[visits.length - 1].id, "bai-5");
});

test("Atlas: ghi/đọc qua kho với đúng key, làm tròn một vòng", () => {
  const storage = fakeStorage();
  const visits = recordAtlasSystemVisit(
    loadAtlasSystemsVisited(storage),
    "skeletal",
    123,
  );
  storage.setItem(ATLAS_SYSTEMS_KEY, JSON.stringify(visits));
  assert.deepEqual(loadAtlasSystemsVisited(storage), [
    { id: "skeletal", at: 123 },
  ]);
  // Key lạ trong kho không làm hai loader lẫn nhau.
  storage.map.set(ARTICLES_READ_KEY, JSON.stringify([{ id: "x", at: 1 }]));
  assert.deepEqual(loadAtlasSystemsVisited(storage), [
    { id: "skeletal", at: 123 },
  ]);
  assert.deepEqual(loadArticlesRead(storage), [{ id: "x", at: 1 }]);
});

test("snapshot rỗng: mọi đếm bằng 0, mọi 'gần nhất' đều null", () => {
  const snap = emptyProgressSnapshot();
  assert.equal(snap.models.count, 0);
  assert.equal(snap.models.mostRecentId, null);
  assert.equal(snap.models.total, liveModelTotal());
  assert.ok(snap.models.total > 0);
  assert.deepEqual(
    { done: snap.lessons.done, total: snap.lessons.total },
    { done: 0, total: 12 },
  );
  assert.equal(snap.lessons.current, null);
  assert.equal(snap.lessons.nextLessonId, "orientation");
  assert.equal(snap.atlasSystems.count, 0);
  assert.equal(snap.atlasSystems.mostRecent, null);
  assert.equal(snap.articles.count, 0);
  assert.equal(snap.articles.mostRecent, null);
});

test("snapshot: gộp bốn loại — đếm, gần nhất, bài dở và bài kế tiếp", () => {
  const snap = buildProgressSnapshot({
    modelIds: ["animal-cell", "neuron"],
    learn: {
      completed: ["orientation", "ursa-major"],
      current: { lessonId: "cassiopeia", beat: 2 },
    },
    atlasSystems: [
      { id: "skeletal", at: 100 },
      { id: "nervous", at: 500 },
    ],
    articles: [
      { id: "bai-cu", at: 10 },
      { id: "bai-moi", at: 900 },
    ],
  });
  assert.equal(snap.models.count, 2);
  assert.equal(snap.models.mostRecentId, "neuron");
  // orientation là bài mở đầu (không đánh số): done chỉ tính ursa-major.
  assert.equal(snap.lessons.done, 1);
  assert.equal(snap.lessons.total, 12);
  assert.deepEqual(snap.lessons.current, { lessonId: "cassiopeia", beat: 2 });
  // Đang dở bài nào thì gợi ý học tiếp chính bài đó.
  assert.equal(snap.lessons.nextLessonId, "cassiopeia");
  assert.equal(snap.atlasSystems.count, 2);
  assert.deepEqual(snap.atlasSystems.mostRecent, { id: "nervous", at: 500 });
  assert.equal(snap.articles.count, 2);
  assert.deepEqual(snap.articles.mostRecent, { id: "bai-moi", at: 900 });
});

test("snapshot: không có bài dở thì gợi ý bài chưa học đầu tiên", () => {
  const snap = buildProgressSnapshot({
    modelIds: [],
    learn: { ...initialLearnProgress(), completed: ["orientation"] },
    atlasSystems: [],
    articles: [],
  });
  assert.equal(snap.lessons.nextLessonId, "ursa-major");
});
