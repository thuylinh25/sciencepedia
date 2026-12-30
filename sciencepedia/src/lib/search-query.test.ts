import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  applyLocalePreference,
  buildHeadlineQuery,
  buildTierQueries,
  toTokens,
  type LocaleMatchHit,
} from "./search-query";

/**
 * Hồi quy cho vụ "Hồ Ly" (2026-12-08): thiết kế cũ gắn `:*` cho MỌI token
 * đã bỏ dấu và có tầng OR dự phòng, nên "Hồ Ly" ra 96 kết quả đầu bảng là
 * bài hố đen (`ho:*` khớp hoạt/hoàn/hố, `ly:*` khớp "lý"). Các test dưới
 * giữ đúng hợp đồng mới: mọi tầng đều AND; tiền tố chỉ ở tầng nới và chỉ
 * cho token dài; token có dấu có tsquery đúng dấu riêng.
 */
test("buildTierQueries: 'Hồ Ly' — tầng đúng dấu chỉ gồm token mang dấu", () => {
  const tiers = buildTierQueries("Hồ Ly");
  assert.ok(tiers);
  assert.equal(tiers.foldedExact, "ho & ly");
  // Cả hai token đều ngắn (< 3) nên tầng nới không thêm tiền tố nào
  assert.equal(tiers.foldedRelaxed, "ho & ly");
  // "ly" không mang dấu nên không vào tsquery đúng dấu
  assert.equal(tiers.accentedAnd, "hồ");
  assert.equal(tiers.foldedTitlePhrase, "ho <-> ly");
  assert.equal(tiers.rawAnd, "hồ & ly");
});

test("buildTierQueries: 'hố đen' — cả hai token đều vào tầng đúng dấu", () => {
  const tiers = buildTierQueries("hố đen");
  assert.ok(tiers);
  assert.equal(tiers.accentedAnd, "hố & đen");
  assert.equal(tiers.foldedExact, "ho & den");
});

test("buildTierQueries: 'ho den' gõ không dấu — không có tầng đúng dấu", () => {
  const tiers = buildTierQueries("ho den");
  assert.ok(tiers);
  assert.equal(tiers.accentedAnd, null);
  assert.equal(tiers.foldedExact, "ho & den");
});

test("buildTierQueries: tiền tố chỉ ở tầng nới và chỉ cho token dài >= 3", () => {
  const tiers = buildTierQueries("vũ trụ");
  assert.ok(tiers);
  assert.equal(tiers.foldedExact, "vu & tru");
  // "vu" (2 ký tự) giữ nguyên từ; "tru" (3 ký tự) mới được tiền tố
  assert.equal(tiers.foldedRelaxed, "vu & tru:*");
  assert.equal(tiers.accentedAnd, "vũ & trụ");
});

test("buildTierQueries: truy vấn một token thì không có cụm tiêu đề", () => {
  const tiers = buildTierQueries("DNA");
  assert.ok(tiers);
  assert.equal(tiers.foldedExact, "dna");
  assert.equal(tiers.foldedTitlePhrase, null);
});

test("buildTierQueries: rỗng khi không còn token nào dùng được", () => {
  assert.equal(buildTierQueries("?"), null);
  assert.equal(buildTierQueries(""), null);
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
 *
 * Cập nhật cùng ngày (vụ "Hồ Ly"): dạng KHÔNG dấu bị loại khỏi truy vấn
 * headline — term bỏ dấu gắn tiền tố ("ho:*") khớp tiền tố ký tự với
 * "hoạt"/"hoàn" và ts_headline từng tô đậm mẩu "hoạ" nằm giữa "hoạt
 * động". Token ngắn cũng thôi tiền tố; chỉ token >= 4 ký tự mới giữ `:*`.
 */
test("buildHeadlineQuery chỉ mang dạng có dấu, token ngắn khớp nguyên từ", () => {
  assert.equal(buildHeadlineQuery("tế bào"), "tế | bào");
});

test("buildHeadlineQuery: 'Hồ Ly' không sinh term bắt mảnh từ", () => {
  const query = buildHeadlineQuery("Hồ Ly");
  assert.equal(query, "hồ | ly");
  assert.ok(!query.includes("ho"), `term bỏ dấu lọt vào headline: ${query}`);
  assert.ok(!query.includes(":*"), `token ngắn bị gắn tiền tố: ${query}`);
});

test("buildHeadlineQuery: token dài >= 4 ký tự được giữ tiền tố", () => {
  assert.equal(buildHeadlineQuery("astronomy"), "astronomy:*");
});

test("buildHeadlineQuery khi gõ không dấu thì giữ nguyên dạng đã gõ", () => {
  assert.equal(buildHeadlineQuery("te bao"), "te | bao");
});

test("buildHeadlineQuery rỗng khi truy vấn không còn token nào dùng được", () => {
  assert.equal(buildHeadlineQuery("?"), null);
  assert.equal(buildHeadlineQuery(""), null);
});

const hit = (matchedLocales: LocaleMatchHit["matchedLocales"]) => ({
  matchedLocales,
  otherLanguageOnly: false,
});

test("applyLocalePreference: hit chỉ khớp ngôn ngữ khác bị gắn cờ và xếp sau (relevance)", () => {
  const hits = [hit(["en"]), hit(["vi"]), hit(["vi", "en"]), hit([])];
  const out = applyLocalePreference(hits, "vi", "relevance");
  assert.deepEqual(
    out.map((h) => h.matchedLocales.join("+")),
    ["vi", "vi+en", "", "en"],
  );
  assert.equal(out[3].otherLanguageOnly, true);
  assert.equal(out[0].otherLanguageOnly, false);
  // matchedLocales rỗng (chỉ khớp thân bài) là trung lập: không cờ
  assert.equal(out[2].otherLanguageOnly, false);
});

test("applyLocalePreference: newest/popular chỉ gắn cờ, giữ nguyên thứ tự", () => {
  const hits = [hit(["en"]), hit(["vi"])];
  const out = applyLocalePreference(hits, "vi", "newest");
  assert.deepEqual(
    out.map((h) => h.matchedLocales.join("+")),
    ["en", "vi"],
  );
  assert.equal(out[0].otherLanguageOnly, true);
});

test("applyLocalePreference: không truyền locale thì giữ nguyên, không gắn cờ", () => {
  const hits = [hit(["en"])];
  const out = applyLocalePreference(hits, undefined, "relevance");
  assert.equal(out[0].otherLanguageOnly, false);
});

test("applyLocalePreference: chiều ngược — người xem en, hit chỉ khớp vi bị đẩy xuống", () => {
  const hits = [hit(["vi"]), hit(["en"])];
  const out = applyLocalePreference(hits, "en", "relevance");
  assert.deepEqual(
    out.map((h) => h.matchedLocales.join("+")),
    ["en", "vi"],
  );
});

test("SQL tìm kiếm không hỏi NULL trên tham số — driver pg không suy được kiểu (42P08)", () => {
  const source = readFileSync(join(process.cwd(), "src/lib/search-postgres.ts"), "utf8");
  assert.doesNotMatch(source, /\$\{[^}]*\}\s+IS\s+(?:NOT\s+)?NULL/);
});
