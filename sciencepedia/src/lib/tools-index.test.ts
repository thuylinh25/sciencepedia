import { test } from "node:test";
import assert from "node:assert/strict";

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { MICRO_MODELS } from "./micro-world";
import {
  MODELS_VIEW_HREF,
  ROOT_CATEGORY_SLUGS,
  SITE_TOOLS,
  SITE_TOOLS_BY_FIELD,
  TOOL_FIELDS,
  TOOL_FIELD_CATEGORIES,
  toolFieldForCategory,
} from "./site-tools";
import {
  LIVE_MICRO_MODEL_COUNT,
  MICRO_MODEL_LIBRARY,
  OTHER_TOOL_CARDS,
  SCALE_MODEL_CARDS,
  TOOL_CARDS,
  TOOL_GROUPS,
  toolImage,
} from "./tools-index";

/**
 * Kiểm toán UX di động 2026-12-09 (C-2, Medium #1): trang `/tools` là
 * danh sách công cụ thứ ba của site, và hai danh sách trước nó đều từng
 * lệch khỏi registry `SITE_TOOLS` lặng lẽ (Phòng phản ứng thiếu trên
 * trang chủ — xem `explore-cards.test.ts`). Các test dưới đây khoá
 * trang `/tools` vào registry theo đúng cách lưới trang chủ đã được
 * khoá: thêm công cụ mới vào `SITE_TOOLS` mà quên thẻ trang chủ cho nó
 * trong `CARDS` (nơi giữ mô tả một dòng) thì test đỏ ngay tại đây,
 * thay vì trang mục lục thiếu một công cụ mà không ai biết.
 *
 * Từ 2026-12-14 nhóm là bốn LĨNH VỰC KHOA HỌC (chủ sản phẩm duyệt),
 * thay cho ba thế giới hành trình của bản đầu. Thứ tự nhóm và thứ tự
 * công cụ trong từng nhóm được khoá nguyên văn dưới đây: đổi thứ tự là
 * một quyết định sản phẩm, không phải hệ quả phụ của việc sửa registry.
 */

const APPROVED_GROUPS: [string, string[]][] = [
  [
    "astronomy",
    [
      "/solar-system",
      "/milky-way",
      "/universe",
      "/space-map",
      "/night-sky",
      "/zoom",
    ],
  ],
  ["earth", ["/earth-live", "/earth-explorer", "/earth-climate"]],
  ["life", ["/human-atlas", "/micro-world"]],
  ["chemistry", ["/periodic-table", "/reaction-lab", "/electron-configuration"]],
];

test("mọi công cụ thuộc đúng một lĩnh vực, bốn nhóm phủ đủ 14 công cụ đúng một lần", () => {
  const fieldIds = new Set<string>(TOOL_FIELDS.map((field) => field.id));
  for (const tool of SITE_TOOLS) {
    assert.ok(
      fieldIds.has(tool.field),
      `${tool.href} khai lĩnh vực lạ "${tool.field}"`,
    );
  }
  const groupedHrefs = SITE_TOOLS_BY_FIELD.flatMap((group) =>
    group.tools.map((tool) => tool.href),
  );
  assert.equal(
    new Set(groupedHrefs).size,
    groupedHrefs.length,
    "một công cụ xuất hiện ở hai nhóm lĩnh vực khác nhau",
  );
  assert.deepEqual(
    new Set(groupedHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "bốn nhóm lĩnh vực không phủ đủ mọi công cụ trong SITE_TOOLS",
  );
  assert.equal(SITE_TOOLS.length, 14);
});

test("thứ tự nhóm và công cụ trong nhóm đúng bản đã duyệt 2026-12-14", () => {
  assert.deepEqual(
    SITE_TOOLS_BY_FIELD.map((group) => [
      group.field,
      group.tools.map((tool) => tool.href),
    ]),
    APPROVED_GROUPS,
  );
  assert.deepEqual(
    TOOL_FIELDS.map((field) => field.id),
    ["astronomy", "earth", "life", "chemistry"],
  );
  for (const group of SITE_TOOLS_BY_FIELD) {
    assert.ok(group.tools.length > 0, `nhóm ${group.field} rỗng`);
    for (const tool of group.tools) {
      assert.equal(tool.field, group.field);
    }
  }
});

test("mọi công cụ trong SITE_TOOLS xuất hiện đúng một lần trong các nhóm của /tools", () => {
  const groupedHrefs = TOOL_GROUPS.flatMap((group) =>
    group.tools.map((tool) => tool.href),
  );
  assert.equal(
    new Set(groupedHrefs).size,
    groupedHrefs.length,
    "một công cụ xuất hiện ở hai nhóm khác nhau trên /tools",
  );
  assert.deepEqual(
    new Set(groupedHrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "công cụ trong SITE_TOOLS thiếu thẻ trong CARDS nên vắng mặt ở /tools",
  );
  // /tools đọc cùng phép nhóm với menu header: cùng nhóm, cùng thứ tự.
  assert.deepEqual(
    TOOL_GROUPS.map((group) => [
      group.field,
      group.tools.map((tool) => tool.href),
    ]),
    APPROVED_GROUPS,
  );
});

test("mọi công cụ có thẻ trang chủ mang mô tả (cardId) và đúng lĩnh vực đã khai", () => {
  for (const group of TOOL_GROUPS) {
    for (const tool of group.tools) {
      assert.ok(tool.cardId, `${tool.href} thiếu cardId — không có mô tả để hiển thị`);
      assert.equal(tool.field, group.field);
    }
  }
});

/**
 * Ánh xạ lĩnh vực công cụ ↔ danh mục gốc (kiểm toán kiến trúc 2026-12-14,
 * P1-7): mọi lĩnh vực phải có ánh xạ, mọi slug phải là danh mục gốc thật,
 * không danh mục nào bị hai lĩnh vực giành nhau. Hai danh mục chưa có
 * công cụ (vat-ly, cong-nghe-va-ky-thuat) được phép vắng — đó là khoảng
 * trống đã ghi rõ, không phải lệch lặng lẽ.
 */
test("ánh xạ lĩnh vực công cụ ↔ danh mục gốc đầy đủ và không chồng chéo", () => {
  const mapped: string[] = [];
  for (const field of TOOL_FIELDS) {
    const categories = TOOL_FIELD_CATEGORIES[field.id];
    assert.ok(categories.length > 0, `lĩnh vực ${field.id} chưa ánh xạ danh mục`);
    for (const slug of categories) {
      assert.ok(
        (ROOT_CATEGORY_SLUGS as readonly string[]).includes(slug),
        `${slug} không phải danh mục gốc`,
      );
      assert.ok(!mapped.includes(slug), `${slug} bị ánh xạ hai lần`);
      mapped.push(slug);
    }
  }
});

/**
 * Kiểm toán kiến trúc 2026-12-14, P1-2 — một mục lục công cụ: trang
 * `/models` gộp vào `/tools` hai chế độ xem, 301 giữ SEO, danh sách
 * chép tay thứ ba trong `lib/models.ts` bị xoá. Các test dưới khoá
 * cả ba vế: dữ liệu hai chế độ xem suy đủ từ registry, luật 301 còn
 * trong `next.config.ts` và route `/models` không sống lại, và không
 * còn liên kết nội bộ nào trỏ thẳng `/models`.
 */
test("chế độ xem /tools: chỉ ?view=models mở thư viện mô hình, còn lại về theo lĩnh vực", () => {
  const config = readRepo("next.config.ts");
  assert.ok(config.includes('key: "view", value: "models"'), "thiếu luật rewrite cho ?view=models");
  assert.ok(config.includes('destination: "/:locale/tools/models"'));
  assert.ok(readRepo("src/app/[locale]/tools/models/page.tsx").includes('view="models"'));
  assert.ok(readRepo("src/app/[locale]/tools/page.tsx").includes('view="tools"'));
  assert.equal(MODELS_VIEW_HREF, "/tools?view=models");
});

test("thư viện mô hình: thẻ công cụ phủ đúng SITE_TOOLS một lần, chia ba mô hình quy mô + phần còn lại", () => {
  const hrefs = TOOL_CARDS.map((tool) => tool.href);
  assert.equal(new Set(hrefs).size, hrefs.length, "thẻ công cụ trùng href");
  assert.deepEqual(
    new Set(hrefs),
    new Set(SITE_TOOLS.map((tool) => tool.href)),
    "công cụ trong SITE_TOOLS thiếu thẻ CARDS nên vắng mặt ở thư viện mô hình",
  );
  assert.deepEqual(
    SCALE_MODEL_CARDS.map((tool) => tool.href),
    ["/solar-system", "/milky-way", "/universe"],
    "ba mô hình bậc thang kích thước, nhỏ → lớn",
  );
  assert.deepEqual(
    new Set([
      ...SCALE_MODEL_CARDS.map((tool) => tool.href),
      ...OTHER_TOOL_CARDS.map((tool) => tool.href),
    ]),
    new Set(hrefs),
  );
  for (const tool of TOOL_CARDS) {
    assert.match(tool.image, /^(https:\/\/.+|\/explore\/.+)\.(jpe?g|png|webp)$/, tool.href);
    assert.ok(tool.accent, `${tool.href} thiếu màu nhận dạng`);
    assert.ok(tool.cardId, `${tool.href} thiếu cardId mang mô tả`);
  }
});

test("ảnh chia sẻ og:image suy từ thẻ thư viện: mọi công cụ có ảnh thật, đường dẫn lạ thì không", () => {
  for (const tool of SITE_TOOLS) {
    assert.match(toolImage(tool.href) ?? "", /^https?:\/\/.+\.(jpe?g|png|webp)$/, tool.href);
  }
  assert.equal(toolImage("/articles"), undefined);
  assert.equal(toolImage("/models"), undefined);
});

test("mục lục mô hình vi mô phủ đúng MICRO_MODELS một lần, animal-cell đầu nhóm Bào quan", () => {
  const ids = MICRO_MODEL_LIBRARY.flatMap((section) =>
    section.models.map((model) => model.id),
  );
  assert.equal(new Set(ids).size, ids.length, "mô hình vi mô xuất hiện hai lần");
  assert.deepEqual(
    new Set(ids),
    new Set(MICRO_MODELS.map((model) => model.id)),
  );
  assert.equal(MICRO_MODEL_LIBRARY[0].group.id, "organelles");
  assert.equal(MICRO_MODEL_LIBRARY[0].models[0].id, "animal-cell");
  assert.equal(
    LIVE_MICRO_MODEL_COUNT,
    MICRO_MODELS.filter((model) => model.status === "live" && model.href)
      .length,
  );
});

const readRepo = (rel: string) =>
  readFileSync(path.join(process.cwd(), rel), "utf8");

test("301 /models → /tools?view=models còn trong next.config, route /models đã xoá", () => {
  const config = readRepo("next.config.ts");
  assert.ok(
    config.includes('source: "/:locale(vi|en)/models"'),
    "thiếu luật 301 cho /vi/models và /en/models",
  );
  assert.ok(
    config.includes('destination: "/:locale/tools?view=models"'),
    "đích 301 phải giữ locale và mở chế độ xem mô hình",
  );
  assert.ok(
    config.includes('source: "/models"'),
    "thiếu luật 301 cho /models không tiền tố locale",
  );
  assert.ok(
    config.includes('destination: "/vi/tools?view=models"'),
    "đích không tiền tố phải về bản tiếng Việt của thư viện mô hình",
  );
  assert.ok(
    config.includes("statusCode: 301"),
    "phải là 301 thật, không phải permanent:true (Next dịch thành 308)",
  );
  assert.equal(
    existsSync(path.join(process.cwd(), "src/app/[locale]/models")),
    false,
    "route src/app/[locale]/models phải bị xoá — mục lục duy nhất là /tools",
  );
});

test("không danh sách chép tay thứ ba, không liên kết nội bộ trỏ thẳng /models", () => {
  const modelsLib = readRepo("src/lib/models.ts");
  assert.ok(
    !/export const (MODEL_STEPS|EXPLORE_TOOLS)\b/.test(modelsLib),
    "MODEL_STEPS/EXPLORE_TOOLS sống lại trong lib/models.ts",
  );

  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return walk(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });
  for (const file of [
    ...walk(path.join(process.cwd(), "src")),
    ...walk(path.join(process.cwd(), "scripts")),
  ]) {
    if (file.endsWith(".test.ts")) continue;
    const source = readFileSync(file, "utf8");
    assert.ok(
      !/from "@\/lib\/models"/.test(source) ||
        /SCALE_RUNGS/.test(source),
      `${file} import từ lib/models ngoài SCALE_RUNGS`,
    );
    assert.ok(
      !/(href=|href: |entry\()"\/(vi\/|en\/)?models"/.test(source),
      `${file} còn liên kết nội bộ trỏ thẳng /models — dùng MODELS_VIEW_HREF`,
    );
  }
});

test("trang /tools render cả hai chế độ xem, công tắc chạm ≥44px", () => {
  const page = readRepo("src/app/[locale]/tools/tools-index-view.tsx");
  assert.ok(page.includes("TOOL_GROUPS"), "chế độ theo lĩnh vực phải render TOOL_GROUPS");
  assert.ok(page.includes("SCALE_MODEL_CARDS"), "chế độ mô hình phải render ba mô hình quy mô");
  assert.ok(page.includes("OTHER_TOOL_CARDS"), "chế độ mô hình phải render các công cụ còn lại");
  assert.ok(page.includes("MICRO_MODEL_LIBRARY"), "chế độ mô hình phải render mục lục vi mô");
  assert.ok(
    page.includes("min-h-11"),
    "công tắc/hàng mô hình phải giữ sàn chạm 44px (min-h-11)",
  );
});

test("chuỗi song ngữ của hai chế độ xem đủ cả vi lẫn en, tỉ lệ ba mô hình quy mô có cả hai bản", () => {
  const vi = JSON.parse(readRepo("messages/vi.json"));
  const en = JSON.parse(readRepo("messages/en.json"));
  assert.deepEqual(
    Object.keys(vi.tools).sort(),
    Object.keys(en.tools).sort(),
    "namespace tools lệch khoá vi/en",
  );
  for (const cardId of ["solarSystem", "milkyWay", "universe"]) {
    assert.ok(vi.explore.cards[cardId].scale, `vi thiếu scale cho ${cardId}`);
    assert.ok(en.explore.cards[cardId].scale, `en thiếu scale cho ${cardId}`);
  }
});


test("IA-02: danh mục gốc → lĩnh vực công cụ, hai danh mục chưa có mô phỏng là null", () => {
  assert.equal(toolFieldForCategory("vu-tru"), "astronomy");
  assert.equal(toolFieldForCategory("trai-dat-va-khi-hau"), "earth");
  assert.equal(toolFieldForCategory("sinh-hoc"), "life");
  assert.equal(toolFieldForCategory("suc-khoe"), "life");
  assert.equal(toolFieldForCategory("hoa-hoc"), "chemistry");
  assert.equal(toolFieldForCategory("vat-ly"), null);
  assert.equal(toolFieldForCategory("cong-nghe-va-ky-thuat"), null);
  assert.equal(toolFieldForCategory("khong-ton-tai"), null);
  // Mọi danh mục gốc đều có tên song ngữ cho link chéo ở /tools.
  for (const locale of ["vi", "en"]) {
    const messages = JSON.parse(
      readFileSync(path.join(process.cwd(), `messages/${locale}.json`), "utf8"),
    );
    for (const slug of ROOT_CATEGORY_SLUGS) {
      assert.ok(
        messages.organization.categoryNames[slug],
        `${locale} thiếu organization.categoryNames.${slug}`,
      );
    }
    for (const key of ["toolsNote", "categoriesNote", "seriesNote"]) {
      assert.ok(messages.organization[key], `${locale} thiếu organization.${key}`);
    }
  }
});
