import { test } from "node:test";
import assert from "node:assert/strict";

import {
  matchDestinations,
  microModelDestinations,
  type DestinationCandidate,
} from "./search-destinations";
import { MICRO_MODELS } from "./micro-world";

const CANDIDATES: DestinationCandidate[] = [
  { href: "/periodic-table", titleVi: "Bảng tuần hoàn tương tác", titleEn: "Interactive Periodic Table" },
  { href: "/night-sky", titleVi: "Mô phỏng bầu trời", titleEn: "Night Sky Simulation" },
  { href: "/glossary/te-bao", titleVi: "Tế bào", titleEn: "Cell" },
  { href: "/glossary/bang-tuan-hoan", titleVi: "Bảng tuần hoàn", titleEn: null },
];

test("khớp không dấu: gõ không dấu vẫn thấy đích có dấu", () => {
  const matched = matchDestinations("bang tuan hoan", CANDIDATES);
  assert.deepEqual(
    matched.map((m) => m.href),
    ["/periodic-table", "/glossary/bang-tuan-hoan"],
  );
});

test("khớp qua nhan đề tiếng Anh", () => {
  const matched = matchDestinations("periodic table", CANDIDATES);
  assert.deepEqual(
    matched.map((m) => m.href),
    ["/periodic-table"],
  );
});

test("mọi token đều phải khớp — một token lạ làm rỗng kết quả", () => {
  assert.deepEqual(matchDestinations("bang xyzabc", CANDIDATES), []);
});

test("truy vấn quá ngắn hoặc chỉ từ đệm thì không khớp gì", () => {
  assert.deepEqual(matchDestinations("?", CANDIDATES), []);
  assert.deepEqual(matchDestinations("", CANDIDATES), []);
});

test("giới hạn số đích trả về, giữ thứ tự đầu vào", () => {
  const matched = matchDestinations("b", CANDIDATES, 1);
  assert.equal(matched.length, 0, "token một ký tự bị lọc từ đầu");
  const many = matchDestinations("bang", CANDIDATES, 1);
  assert.deepEqual(
    many.map((m) => m.href),
    ["/periodic-table"],
  );
});


/**
 * Kiểm toán kiến trúc 2026-12-14 (P1-1): tìm kiếm từng mù cả 32 mô hình
 * Thế giới vi mô. Ứng viên suy ra từ `MICRO_MODELS` phải phủ đủ mô hình
 * live và khớp được qua tên, nhóm lẫn mô tả, cả hai ngôn ngữ, không dấu.
 */
test("ứng viên mô hình phủ đủ mọi mô hình live, đúng một lần", () => {
  const candidates = microModelDestinations();
  const live = MICRO_MODELS.filter((m) => m.status === "live" && m.href);
  assert.equal(candidates.length, live.length);
  assert.equal(new Set(candidates.map((c) => c.href)).size, candidates.length);
});

test("tìm 'tế bào' / 'te bao' thấy mô hình tế bào, khớp tên đứng trước", () => {
  for (const query of ["tế bào", "te bao"]) {
    const matched = matchDestinations(query, microModelDestinations(), 6);
    assert.ok(matched.length > 0, `không thấy mô hình nào cho "${query}"`);
    assert.equal(matched[0].href, "/micro-world/animal-cell");
    // Tế bào thực vật khớp nhan đề nhưng đứng sau các tế bào máu/thần
    // kinh theo thứ tự registry — kiểm ở danh sách đầy đủ, không ép vào
    // trần 6 của trang kết quả.
    const all = matchDestinations(query, microModelDestinations(), 32);
    assert.ok(
      all.some((m) => m.href === "/micro-world/plant-cell"),
      `thiếu tế bào thực vật cho "${query}"`,
    );
  }
});

test("tìm 'DNA' và 'ribosome' ra đúng mô hình", () => {
  const candidates = microModelDestinations();
  assert.equal(matchDestinations("DNA", candidates)[0]?.href, "/micro-world/dna");
  // Hai ribosome: 80S nhân thực (bào quan) đứng trước 70S vi khuẩn (phân tử)
  // trong thứ tự hub nên thắng khi tìm chung "ribosome"; ghi rõ 70S thì ra 70S.
  assert.equal(
    matchDestinations("ribosome", candidates)[0]?.href,
    "/micro-world/ribosome-80s",
  );
  assert.equal(
    matchDestinations("ribosome 70s", candidates)[0]?.href,
    "/micro-world/ribosome",
  );
});

test("tìm theo nhóm/mô tả: 'quang hợp' thấy lục lạp", () => {
  const matched = matchDestinations("quang hop", microModelDestinations(), 6);
  assert.ok(matched.some((m) => m.href === "/micro-world/chloroplast"));
});

test("'hố đen' không khớp mẩu chữ nằm trong từ khác", () => {
  assert.deepEqual(matchDestinations("hố đen", microModelDestinations()), []);
  assert.deepEqual(matchDestinations("ho den", microModelDestinations()), []);
});

test("token có dấu phải đúng dấu, nhưng chấp nhận hai kiểu đặt dấu", () => {
  const list: DestinationCandidate[] = [
    { href: "/glossary/ho-den", titleVi: "Hố đen" },
    { href: "/glossary/sao-hoa", titleVi: "Sao Hoả" },
  ];
  assert.deepEqual(matchDestinations("hồ đen", list), []);
  assert.equal(matchDestinations("Sao Hỏa", list)[0]?.href, "/glossary/sao-hoa");
  assert.equal(matchDestinations("ho den", list)[0]?.href, "/glossary/ho-den");
});
