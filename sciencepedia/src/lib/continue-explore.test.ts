import { test } from "node:test";
import assert from "node:assert/strict";

import { buildContinueCards, CONTINUE_MAX_CARDS } from "./continue-explore";
import {
  buildProgressSnapshot,
  emptyProgressSnapshot,
} from "./progress";
import { initialLearnProgress } from "./night-sky/learn-progress";

const hrefOf = (id: string) => `/micro-world/${id}`;

test("snapshot rỗng: không thẻ nào — rail không được bịa nội dung", () => {
  assert.deepEqual(buildContinueCards(emptyProgressSnapshot(), hrefOf), []);
});

test("chỉ có mô hình: đúng một thẻ mô hình, trỏ href của chính nó", () => {
  const snap = buildProgressSnapshot({
    modelIds: ["animal-cell", "neuron"],
    learn: initialLearnProgress(),
    atlasSystems: [],
    articles: [],
  });
  const cards = buildContinueCards(snap, hrefOf);
  assert.equal(cards.length, 1);
  assert.deepEqual(cards[0], {
    kind: "models",
    href: "/micro-world/neuron",
    modelId: "neuron",
    count: 2,
    total: snap.models.total,
    ratio: 2 / snap.models.total,
  });
});

test("mô hình gần nhất không còn href thật: bỏ thẻ, không link chết", () => {
  const snap = buildProgressSnapshot({
    modelIds: ["mo-hinh-da-go"],
    learn: initialLearnProgress(),
    atlasSystems: [],
    articles: [],
  });
  assert.deepEqual(buildContinueCards(snap, () => null), []);
});

test("thứ tự ưu tiên: bài dở → Atlas → mô hình; bài viết bị cắt khi đủ 3 thẻ", () => {
  const snap = buildProgressSnapshot({
    modelIds: ["neuron"],
    learn: {
      completed: ["orientation", "ursa-major"],
      current: { lessonId: "cassiopeia", beat: 2 },
    },
    atlasSystems: [{ id: "nervous", at: 500 }],
    articles: [{ id: "bai-moi", at: 900 }],
  });
  const cards = buildContinueCards(snap, hrefOf);
  assert.equal(cards.length, CONTINUE_MAX_CARDS);
  assert.deepEqual(
    cards.map((card) => card.kind),
    ["lessons", "atlas", "models"],
  );
  const lessons = cards[0];
  assert.equal(lessons.kind, "lessons");
  if (lessons.kind === "lessons") {
    // Đang dở bài nào thì thẻ trỏ đúng bài đó, không phải bài gợi ý.
    assert.equal(lessons.lessonId, "cassiopeia");
    assert.equal(lessons.isCurrent, true);
    assert.equal(lessons.done, 1);
    assert.equal(lessons.total, 12);
  }
});

test("không dở bài nào nhưng đã có bài xong: thẻ bài học gợi ý bài kế tiếp", () => {
  const snap = buildProgressSnapshot({
    modelIds: [],
    learn: { completed: ["orientation"], current: null },
    atlasSystems: [],
    articles: [],
  });
  const cards = buildContinueCards(snap, hrefOf);
  assert.equal(cards.length, 1);
  const lessons = cards[0];
  assert.equal(lessons.kind, "lessons");
  if (lessons.kind === "lessons") {
    assert.equal(lessons.isCurrent, false);
    assert.equal(lessons.lessonId, "ursa-major");
  }
});

test("chỉ mới mở bài mở đầu (chưa xong, đang dở): vẫn là tiến độ thật", () => {
  const snap = buildProgressSnapshot({
    modelIds: [],
    learn: {
      completed: [],
      current: { lessonId: "orientation", beat: 1 },
    },
    atlasSystems: [],
    articles: [],
  });
  const cards = buildContinueCards(snap, hrefOf);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].kind, "lessons");
});

test("bài viết vào thẻ khi còn chỗ; Atlas mang hệ gần nhất và tổng hệ thật", () => {
  const snap = buildProgressSnapshot({
    modelIds: [],
    learn: initialLearnProgress(),
    atlasSystems: [
      { id: "skeletal", at: 100 },
      { id: "nervous", at: 500 },
    ],
    articles: [{ id: "te-bao-goc", at: 42 }],
  });
  const cards = buildContinueCards(snap, hrefOf);
  assert.deepEqual(
    cards.map((card) => card.kind),
    ["atlas", "articles"],
  );
  const atlas = cards[0];
  assert.equal(atlas.kind, "atlas");
  if (atlas.kind === "atlas") {
    assert.equal(atlas.systemId, "nervous");
    assert.equal(atlas.count, 2);
    assert.ok(atlas.total >= 2);
    assert.equal(atlas.ratio, 2 / atlas.total);
  }
  const article = cards[1];
  assert.equal(article.kind, "articles");
  if (article.kind === "articles") {
    assert.equal(article.href, "/articles/te-bao-goc");
    assert.equal(article.count, 1);
  }
});
