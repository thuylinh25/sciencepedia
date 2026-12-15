import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { GLOSSARY_LABELS, isGlossaryLabel } from "./glossary-labels";
import {
  DUPLICATE_CATEGORY_TAG_SLUGS,
  withoutCategoryDuplicateTags,
} from "./taxonomy-cleanup";

test("bốn thẻ trùng danh mục của kiểm toán P2-2 bị lọc khỏi danh sách thẻ", () => {
  const tags = [
    ...DUPLICATE_CATEGORY_TAG_SLUGS.map((slug) => ({ slug })),
    { slug: "nao-bo" },
    { slug: "dna" },
  ];
  const kept = withoutCategoryDuplicateTags(tags, [
    "vat-ly",
    "vu-tru-hoc",
    "tien-hoa",
    "co-the-nguoi",
    "sinh-hoc",
  ]);
  assert.deepEqual(
    kept.map((tag) => tag.slug),
    ["nao-bo", "dna"],
  );
});

test("seed không còn khai bốn thẻ trùng danh mục", () => {
  // Chỉ kiểm các mảng *Tags: slug danh mục cùng tên vẫn phải tồn tại
  // trong mảng *Categories của chính các file này.
  for (const file of ["cosmos.ts", "health.ts", "other.ts"]) {
    const source = readFileSync(
      path.join(process.cwd(), "prisma/seed-data", file),
      "utf8",
    );
    const tagsBlock = source.match(/Tags: SeedTag\[\] = \[([\s\S]*?)\];/)?.[1];
    assert.ok(tagsBlock, `${file}: không tìm thấy mảng Tags`);
    for (const slug of DUPLICATE_CATEGORY_TAG_SLUGS) {
      assert.ok(
        !tagsBlock.includes(`slug: "${slug}"`),
        `${file} vẫn seed thẻ trùng danh mục "${slug}"`,
      );
    }
  }
});

test("mọi nhãn glossary trong seed đều nằm trong whitelist", () => {
  const entries = JSON.parse(
    readFileSync(
      path.join(process.cwd(), "prisma/seed-data/glossary.json"),
      "utf8",
    ),
  ) as { slug: string; category?: string | null }[];
  assert.ok(entries.length > 0);
  for (const entry of entries) {
    assert.ok(
      entry.category == null || isGlossaryLabel(entry.category),
      `mục "${entry.slug}" mang nhãn ngoài whitelist: ${entry.category}`,
    );
  }
  // Whitelist không thừa nhãn chết: mỗi nhãn phải có ít nhất một mục.
  for (const label of GLOSSARY_LABELS) {
    assert.ok(
      entries.some((entry) => entry.category === label),
      `nhãn "${label}" không có mục nào dùng`,
    );
  }
});
