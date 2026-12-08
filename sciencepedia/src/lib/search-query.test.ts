import { test } from "node:test";
import assert from "node:assert/strict";

import { buildHeadlineQuery, toTokens, toTsQueries } from "./search-query";

test("toTsQueries: AND chính xác trước, OR phủ rộng sau, đều có tiền tố", () => {
  const queries = toTsQueries("vũ trụ");
  assert.equal(queries?.and, "vu:* & tru:*");
  assert.equal(queries?.or, "vu:* | tru:*");
});

test("toTokens bỏ dấu và lọc từ đệm như cột searchVector", () => {
  assert.deepEqual(toTokens("Tế bào là gì?"), ["te", "bao"]);
});

/**
 * Hồi quy cho kiểm toán 2026-12-08 (C2): trích đoạn tìm kiếm từng mất hết
 * dấu vì ts_headline chạy trên văn bản đã bỏ dấu. Headline nay chạy trên
 * văn bản gốc, và truy vấn headline PHẢI mang dạng có dấu của token — nếu
 * không, lexeme có dấu trong văn bản không bao giờ khớp và highlight biến
 * mất. Test này giữ đúng điều kiện đó.
 */
test("buildHeadlineQuery mang cả dạng có dấu lẫn không dấu của mỗi token", () => {
  const query = buildHeadlineQuery("tế bào");
  assert.ok(query, "phải có truy vấn headline");
  for (const term of ["tế:*", "bào:*", "te:*", "bao:*"]) {
    assert.ok(query.includes(term), `thiếu ${term} trong ${query}`);
  }
});

test("buildHeadlineQuery khi gõ không dấu thì không bịa dạng có dấu", () => {
  const query = buildHeadlineQuery("te bao");
  assert.equal(query, "te:* | bao:*");
});

test("buildHeadlineQuery rỗng khi truy vấn không còn token nào dùng được", () => {
  assert.equal(buildHeadlineQuery("?"), null);
  assert.equal(buildHeadlineQuery(""), null);
});
