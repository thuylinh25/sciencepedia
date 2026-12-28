import { test } from "node:test";
import assert from "node:assert/strict";

import { SITE_TOOLS } from "./site-tools";
import {
  RELATED_TOOL_CANDIDATES,
  TOOL_ARTICLE_MATCH,
  pickRelatedTools,
  scoreToolMatch,
  type ArticleTopics,
} from "./related-tools";

const topics = (
  categorySlug: string,
  parentCategorySlug: string | null,
  tagSlugs: string[] = [],
): ArticleTopics => ({ categorySlug, parentCategorySlug, tagSlugs });

const hrefs = (picks: ReturnType<typeof pickRelatedTools>) =>
  picks.map((p) => p.href);

test("scoreToolMatch: danh mục con 2 điểm, cha 1 điểm, mỗi thẻ 1 điểm", () => {
  const spec = { categories: ["mien-dich"], tags: ["vi-sinh-vat"] };
  assert.equal(
    scoreToolMatch(topics("mien-dich", "suc-khoe", ["vi-sinh-vat"]), spec),
    3,
  );
  assert.equal(scoreToolMatch(topics("giac-ngu", "suc-khoe", []), spec), 0);

  const rootSpec = { categories: ["vu-tru"], tags: [] };
  // Bài ở danh mục con: cha chỉ đáng 1 điểm.
  assert.equal(
    scoreToolMatch(topics("quan-sat-bau-troi", "vu-tru"), rootSpec),
    1,
  );
  // Bài treo thẳng ở lĩnh vực gốc: slug đó là danh mục của chính bài.
  assert.equal(scoreToolMatch(topics("vu-tru", null), rootSpec), 2);
});

test("pickRelatedTools: bài hoá học ra bảng tuần hoàn + phòng lab", () => {
  assert.deepEqual(hrefs(pickRelatedTools(topics("hoa-hoc", null))), [
    "/periodic-table",
    "/reaction-lab",
  ]);
});

test("pickRelatedTools: mô hình cụ thể thắng hub khi khớp cả danh mục lẫn thẻ", () => {
  // Bài miễn dịch gắn thẻ vi sinh vật: bạch cầu và lympho cùng 3 điểm
  // (danh mục + thẻ), hub Thế giới vi mô chỉ 2 điểm nên nhường chỗ.
  assert.deepEqual(
    hrefs(pickRelatedTools(topics("mien-dich", "suc-khoe", ["vi-sinh-vat"]))),
    ["/micro-world/white-blood-cell", "/micro-world/lymphocyte"],
  );
});

test("pickRelatedTools: bài di truyền gắn thẻ dna ra tinh trùng + trứng", () => {
  assert.deepEqual(
    hrefs(pickRelatedTools(topics("di-truyen", "sinh-hoc", ["dna"]))),
    ["/micro-world/sperm", "/micro-world/egg-cell"],
  );
});

test("pickRelatedTools: đích chỉ khai thẻ thì một thẻ cũng đủ", () => {
  const picks = pickRelatedTools(topics("giac-ngu", "suc-khoe", ["nao-bo"]));
  assert.equal(picks[0]?.href, "/micro-world/neuron");
  assert.ok(picks.every((p) => p.kind === "model"));
});

test("pickRelatedTools: một thẻ rộng không mở khoá đích có danh mục", () => {
  // Cùng tình huống chiều xuôi đã chặn: bài giấc ngủ gắn thẻ vi sinh vật
  // không phải bài miễn dịch — mô hình miễn dịch chỉ được 1 điểm, bị loại.
  assert.deepEqual(
    pickRelatedTools(topics("giac-ngu", "suc-khoe", ["vi-sinh-vat"])),
    [],
  );
});

test("pickRelatedTools: khớp danh mục con thắng khớp lĩnh vực gốc", () => {
  assert.deepEqual(
    hrefs(pickRelatedTools(topics("quan-sat-bau-troi", "vu-tru"))),
    ["/space-map", "/night-sky"],
  );
  // Bài treo ở lĩnh vực gốc: hai công cụ đầu registry của lĩnh vực đó.
  assert.deepEqual(hrefs(pickRelatedTools(topics("vu-tru", null))), [
    "/solar-system",
    "/milky-way",
  ]);
});

test("pickRelatedTools: chỉ khớp cha thì chưa đủ, trừ khi cộng thẻ", () => {
  // Bài thời tiết: Trái Đất trực tiếp trúng danh mục con; quả địa cầu 3D
  // chỉ trúng cha (Trái Đất & khí hậu) nên đứng ngoài.
  assert.deepEqual(
    hrefs(pickRelatedTools(topics("khi-quyen-va-thoi-tiet", "trai-dat-va-khi-hau"))),
    ["/earth-live"],
  );
});

test("pickRelatedTools: bài không khớp gì thì không có khối", () => {
  assert.deepEqual(pickRelatedTools(topics("cong-nghe-va-ky-thuat", null)), []);
});

test("registry: mọi href khai khớp đều tồn tại trong SITE_TOOLS", () => {
  const toolHrefs = new Set<string>(SITE_TOOLS.map((t) => t.href));
  for (const href of Object.keys(TOOL_ARTICLE_MATCH)) {
    assert.ok(toolHrefs.has(href), `href lạ trong TOOL_ARTICLE_MATCH: ${href}`);
  }
  // /zoom cố ý không khai khớp — xem ghi chú trong related-tools.ts.
  assert.ok(!("/zoom" in TOOL_ARTICLE_MATCH));
  assert.ok(RELATED_TOOL_CANDIDATES.every((c) => c.href !== "/zoom"));
});

test("registry: ứng viên mô hình đều đang sống, có đích và khai khớp", () => {
  const seen = new Set<string>();
  for (const candidate of RELATED_TOOL_CANDIDATES) {
    assert.ok(!seen.has(candidate.href), `href trùng: ${candidate.href}`);
    seen.add(candidate.href);
    if (candidate.kind === "model") {
      assert.equal(candidate.model.status, "live");
      assert.ok(candidate.model.href);
      assert.ok(candidate.model.articleMatch);
    }
  }
});
