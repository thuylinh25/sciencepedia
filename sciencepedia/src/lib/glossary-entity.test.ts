import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Nối glossary → entity (kiểm toán kiến trúc 2026-12-14, P1-4).
 *
 * `entitySlug` trong `prisma/seed-data/glossary.json` là mối nối giữa hai
 * lớp khái niệm song song (mục từ và knowledge graph). Mối nối chỉ được
 * khai khi entity THẬT SỰ tồn tại: hoặc trong kế hoạch entity ở
 * `docs/content/entity-plan*.json`, hoặc do một script biên tập đã tạo
 * (liệt kê tường minh dưới đây kèm nguồn). Khai slug không có entity thật
 * thì seed sẽ báo "CHƯA CÓ ENTITY" và mối nối không bao giờ đóng — test
 * này bắt lỗi đó ngay trong repo thay vì đợi lượt seed trên CSDL thật.
 */

type GlossaryEntry = { slug: string; entitySlug?: string };

function readJson<T>(relative: string): T {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), relative), "utf8"),
  ) as T;
}

/** Entity do script biên tập tạo ngoài entity-plan (slug → script nguồn). */
const SCRIPT_ENTITIES: Record<string, string> = {
  "huyet-ap": "scripts/entity-2026-10-09.ts",
  "non-anh-sang": "scripts/republish-prep-2026-10-12-b.ts",
};

test("entitySlug trong glossary.json đều trỏ tới entity có thật", () => {
  const glossary = readJson<GlossaryEntry[]>(
    "prisma/seed-data/glossary.json",
  );
  const known = new Set<string>(Object.keys(SCRIPT_ENTITIES));
  for (const planFile of [
    "../docs/content/entity-plan.json",
    "../docs/content/entity-plan-2026-09-25.json",
  ]) {
    const plan = readJson<{ entities?: { slug: string }[] }>(planFile);
    for (const entity of plan.entities ?? []) known.add(entity.slug);
  }

  const linked = glossary.filter((entry) => entry.entitySlug);
  assert.ok(linked.length > 0, "chưa mục từ nào nối entity");
  const seen = new Set<string>();
  for (const entry of linked) {
    assert.ok(
      known.has(entry.entitySlug as string),
      `${entry.slug} khai entitySlug "${entry.entitySlug}" không có trong entity-plan/script`,
    );
    assert.ok(
      !seen.has(entry.entitySlug as string),
      `entity ${entry.entitySlug} bị hai mục từ giành nhau`,
    );
    seen.add(entry.entitySlug as string);
  }
});
