import { test } from "node:test";
import assert from "node:assert/strict";

import type { Localized } from "./dna-experience";
import {
  GENE_SEGMENTS,
  GENE_UI,
  HBB_EXON_COUNT,
  HBB_FACTS,
  HBB_GRCH38_END,
  HBB_GRCH38_START,
  HBB_PROTEIN_AA,
  HBB_SPAN_BP,
  geneSegment,
} from "./gene";

test("các đoạn gen đủ và đúng thứ tự đọc: promoter → exon → intron → terminator", () => {
  assert.deepEqual(
    GENE_SEGMENTS.map((s) => s.id),
    ["promoter", "exon", "intron", "terminator"],
  );
  // order là 1..4 liên tục, tăng dần theo mảng
  assert.deepEqual(
    GENE_SEGMENTS.map((s) => s.order),
    [1, 2, 3, 4],
  );
  for (const s of GENE_SEGMENTS) {
    assert.equal(geneSegment(s.id), s);
    assert.ok(s.color.startsWith("#"), `đoạn ${s.id} phải có màu sơ đồ`);
  }
});

test("mọi chuỗi của chế độ Gen đều có đủ hai ngôn ngữ vi/en", () => {
  const check = (f: Localized, what: string) => {
    assert.ok(f.vi.trim().length > 0, `${what} thiếu bản vi`);
    assert.ok(f.en.trim().length > 0, `${what} thiếu bản en`);
  };
  for (const s of GENE_SEGMENTS) {
    check(s.name, `tên đoạn ${s.id}`);
    check(s.role, `vai trò đoạn ${s.id}`);
  }
  for (const [key, value] of Object.entries(GENE_UI)) {
    check(value as Localized, `GENE_UI.${key}`);
  }
  for (const f of HBB_FACTS) check(f.label, `nhãn số liệu ${f.value}`);
});

test("mọi số liệu HBB đều mang nguồn, không số nào đứng một mình", () => {
  assert.ok(HBB_FACTS.length >= 5);
  for (const f of HBB_FACTS) {
    assert.ok(f.value.trim().length > 0);
    assert.ok(f.source.trim().length > 0, `số liệu ${f.value} thiếu nguồn`);
    assert.match(f.source, /NCBI|RefSeq/, `nguồn của ${f.value} phải trỏ NCBI/RefSeq`);
  }
});

test("số liệu HBB khớp bản ghi NCBI Gene ID 3043 / RefSeq NM_000518.5 đã kiểm chứng", () => {
  // GRCh38.p14 NC_000011.10: 5.225.464..5.227.071 → span 1.608 bp
  assert.equal(HBB_GRCH38_START, 5225464);
  assert.equal(HBB_GRCH38_END, 5227071);
  assert.equal(HBB_SPAN_BP, 1608);
  assert.equal(HBB_EXON_COUNT, 3);
  assert.equal(HBB_PROTEIN_AA, 147);
  const values = HBB_FACTS.map((f) => f.value);
  assert.ok(values.includes("11p15.4"));
  assert.ok(values.includes("3"));
  assert.ok(values.includes("147 aa"));
  assert.ok(values.includes("GAG → GTG"));
});

test("dòng trung thực tách rõ sơ đồ gen khỏi mô hình 1BNA", () => {
  // Chế độ Gen không bao giờ được ám chỉ mô hình 3D là gen HBB.
  assert.match(GENE_UI.honesty.vi, /1BNA/);
  assert.match(GENE_UI.honesty.vi, /không phải gen HBB/);
  assert.match(GENE_UI.honesty.en, /1BNA/);
  assert.match(GENE_UI.honesty.en, /not the HBB gene/);
});
