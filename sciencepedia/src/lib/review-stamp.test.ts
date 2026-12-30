import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { reviewAfterSave } from "./review-stamp";

const SIGNED = {
  content: "Đoạn một.\n\nĐoạn hai.",
  contentEn: "Paragraph one.",
  reviewedById: "ban-bien-tap",
  factCheck: "PASSED" as const,
};

test("thân bài VI đổi: gỡ người duyệt, PASSED về PENDING", () => {
  assert.deepEqual(reviewAfterSave(SIGNED, { ...SIGNED, content: "Đoạn một." }), {
    reviewedById: null,
    factCheck: "PENDING",
    cleared: true,
  });
});

test("bản EN đổi, thêm mới hoặc bị xoá cũng gỡ", () => {
  assert.equal(reviewAfterSave(SIGNED, { ...SIGNED, contentEn: "Other." }).cleared, true);
  assert.equal(reviewAfterSave(SIGNED, { ...SIGNED, contentEn: null }).cleared, true);
  assert.equal(reviewAfterSave({ ...SIGNED, contentEn: null }, SIGNED).cleared, true);
});

test("thân bài không đổi: giữ dấu — CRLF và khoảng trắng cuối không tính", () => {
  const same = { ...SIGNED, content: "Đoạn một.\r\n\r\nĐoạn hai.\r\n" };
  assert.deepEqual(reviewAfterSave(SIGNED, same), {
    reviewedById: "ban-bien-tap",
    factCheck: "PASSED",
    cleared: false,
  });
});

test("chọn người duyệt khác ngay trong lượt lưu là ký mới", () => {
  const next = { ...SIGNED, content: "Bản mới.", reviewedById: "nguoi-khac" };
  assert.deepEqual(reviewAfterSave(SIGNED, next), {
    reviewedById: "nguoi-khac",
    factCheck: "PASSED",
    cleared: false,
  });
});

test("bài chưa ký: ký lần đầu kèm sửa thân bài vẫn được", () => {
  const draft = { ...SIGNED, reviewedById: null, factCheck: "PENDING" as const };
  assert.equal(reviewAfterSave(draft, { ...SIGNED, content: "Bản mới." }).cleared, false);
});

test("REVISE/FAILED không bị kéo về PENDING", () => {
  const next = { ...SIGNED, content: "Bản mới.", factCheck: "FAILED" as const };
  assert.deepEqual(reviewAfterSave(SIGNED, next), {
    reviewedById: null,
    factCheck: "FAILED",
    cleared: true,
  });
});

test("updateArticle gỡ dấu TRƯỚC khi xét cổng xuất bản", () => {
  const source = readFileSync(join(process.cwd(), "src/server/actions/articles.ts"), "utf8");
  const update = source.slice(source.indexOf("export async function updateArticle("));
  const stamp = update.indexOf("reviewAfterSave(existing, base)");
  assert.ok(stamp > 0, "updateArticle phải gọi reviewAfterSave");
  assert.ok(stamp < update.indexOf("await gateBlocks("), "gỡ dấu phải đứng trước cổng");
});
