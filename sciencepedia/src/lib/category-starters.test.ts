import { test } from "node:test";
import assert from "node:assert/strict";

import { pickCategoryStarters } from "./category-starters";

const a = (id: string) => ({ id });

test("featured đứng trước popular, trùng chỉ hiện một lần", () => {
  const picked = pickCategoryStarters(
    [a("f1"), a("f2")],
    [a("f2"), a("p1"), a("p2"), a("p3")],
  );
  assert.deepEqual(
    picked.map((item) => item.id),
    ["f1", "f2", "p1", "p2"],
  );
});

test("không featured thì lấp đủ bằng popular, trần take bài", () => {
  const picked = pickCategoryStarters([], [a("p1"), a("p2"), a("p3"), a("p4"), a("p5")]);
  assert.deepEqual(
    picked.map((item) => item.id),
    ["p1", "p2", "p3", "p4"],
  );
});

test("lĩnh vực ít bài: trả đúng số bài có, không bịa thêm", () => {
  assert.deepEqual(pickCategoryStarters([a("f1")], [a("f1")]).map((i) => i.id), ["f1"]);
  assert.deepEqual(pickCategoryStarters([], []), []);
});
