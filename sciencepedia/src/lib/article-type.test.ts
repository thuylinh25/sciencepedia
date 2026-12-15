import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ARTICLE_TYPES,
  articleTypeFromDb,
  articleTypeToDb,
  inReadingBucket,
  parseArticleType,
  parseReadingBucket,
  readingBucketRange,
} from "./article-type";

test("năm loại bài của kiểm toán P2-2, không hơn", () => {
  assert.deepEqual([...ARTICLE_TYPES], [
    "concept",
    "profile",
    "phenomenon",
    "method",
    "news",
  ]);
});

test("slug URL ↔ enum CSDL đi vòng tròn không mất", () => {
  for (const type of ARTICLE_TYPES) {
    assert.equal(articleTypeFromDb(articleTypeToDb(type)), type);
  }
  assert.equal(articleTypeToDb("news"), "NEWS");
});

test("tham số lạ = không lọc, giá trị CSDL lạ = mặc định concept", () => {
  assert.equal(parseArticleType("profile"), "profile");
  assert.equal(parseArticleType("PROFILE"), undefined);
  assert.equal(parseArticleType("guide"), undefined);
  assert.equal(parseArticleType(undefined), undefined);
  assert.equal(articleTypeFromDb(null), "concept");
  assert.equal(articleTypeFromDb("???"), "concept");
});

test("khoảng đọc phủ mọi số phút, không chồng lấn", () => {
  for (let minutes = 1; minutes <= 60; minutes += 1) {
    const hits = (["short", "medium", "long"] as const).filter((bucket) =>
      inReadingBucket(minutes, bucket),
    );
    assert.equal(hits.length, 1, `${minutes} phút thuộc ${hits.length} khoảng`);
  }
  assert.deepEqual(readingBucketRange("short"), { min: 1, max: 5 });
  assert.deepEqual(readingBucketRange("medium"), { min: 6, max: 10 });
  assert.deepEqual(readingBucketRange("long"), { min: 11, max: null });
  assert.equal(parseReadingBucket("long"), "long");
  assert.equal(parseReadingBucket("xl"), undefined);
});
