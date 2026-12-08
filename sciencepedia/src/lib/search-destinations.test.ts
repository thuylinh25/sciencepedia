import { test } from "node:test";
import assert from "node:assert/strict";

import { matchDestinations, type DestinationCandidate } from "./search-destinations";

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
