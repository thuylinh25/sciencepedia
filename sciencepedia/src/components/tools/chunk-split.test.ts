import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * PERF-05 (audit UX 2026-12-15): vỏ trang nạp cảnh 3D bằng
 * `dynamic(..., ssr:false)` mà import GIÁ TRỊ tĩnh từ three/drei/fiber
 * hoặc từ tệp cảnh thì three.js bị kéo vào tải đầu, tách chunk vô
 * nghĩa. Đo production trước sửa: chunk three 101.066 B gzip nằm ngay
 * trong HTML đầu của /vi/reaction-lab và /vi/micro-world/dna (nguyên
 * nhân: shell-kit import tĩnh `useProgress` của drei; vỏ DNA import
 * tĩnh `* as THREE`; vỏ Zoom import hằng `CENTER_MS` từ tệp rig).
 *
 * Test này khoá mẫu đó ở mức import: tệp vỏ (có `dynamic(`, không tự
 * dựng `<Canvas>`, không phải tệp `*-scene`) không được import giá trị
 * từ three/drei/fiber hay tệp cảnh. Import `type` thì được — bị xoá
 * lúc biên dịch, không kéo chunk.
 */

const srcDir = path.join(process.cwd(), "src");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts")
      ? [full]
      : [];
  });
}

const files = sourceFiles(srcDir).map((file) => ({
  rel: path.relative(process.cwd(), file),
  text: readFileSync(file, "utf8"),
}));

/** Import giá trị (không phải `import type`) theo từng dòng import. */
function valueImports(text: string): { clause: string; source: string }[] {
  const out: { clause: string; source: string }[] = [];
  for (const match of text.matchAll(
    /^import\s+(?!type\b)([\s\S]*?)\s+from\s+"([^"]+)";/gm,
  )) {
    out.push({ clause: match[1], source: match[2] });
  }
  return out;
}

const THREE_SOURCES = new Set(["three", "@react-three/drei", "@react-three/fiber"]);

test("vỏ dynamic cảnh 3D không import tĩnh three/drei/fiber hay tệp cảnh (PERF-05)", () => {
  const shells = files.filter(
    ({ rel, text }) =>
      text.includes("dynamic(") &&
      !/<Canvas[\s>]/.test(text) &&
      !/-scene\.tsx$/.test(rel),
  );
  assert.ok(shells.length > 0, "không tìm thấy vỏ dynamic nào — quét hỏng?");
  for (const { rel, text } of shells) {
    for (const { clause, source } of valueImports(text)) {
      assert.ok(
        !THREE_SOURCES.has(source),
        `${rel}: import tĩnh "${source}" kéo three.js vào tải đầu — chuyển hằng số/hàm dùng chung sang lib thuần hoặc nạp động`,
      );
      const isSceneFile =
        /(^|\/)[^/]*-scene$/.test(source) || source.endsWith("/scene");
      assert.ok(
        !isSceneFile,
        `${rel}: import giá trị từ tệp cảnh "${source}" (${clause.trim().slice(0, 60)}…) phá tách chunk — chuyển phần dùng chung sang lib`,
      );
    }
  }
});

test("shell-kit không import tĩnh drei/three (mọi vỏ dùng kit đều bị kéo theo)", () => {
  const kit = files.find(({ rel }) =>
    rel.endsWith("components/tools/shell-kit.tsx"),
  );
  assert.ok(kit, "không thấy shell-kit.tsx");
  for (const { source } of valueImports(kit.text)) {
    assert.ok(
      !THREE_SOURCES.has(source),
      `shell-kit import tĩnh "${source}" — SceneLoadOverlay phải nạp drei bằng import() động`,
    );
  }
});

test("hằng số dùng chung của Reaction Lab/Zoom nằm ở lib thuần, không import three", () => {
  for (const rel of [
    "src/lib/reaction-lab/element-visuals.ts",
    "src/lib/zoom-center.ts",
  ]) {
    const file = files.find((f) => f.rel === rel);
    assert.ok(file, `thiếu ${rel}`);
    for (const { source } of valueImports(file.text)) {
      assert.ok(
        !THREE_SOURCES.has(source),
        `${rel} import "${source}" — lib hằng số phải thuần dữ liệu`,
      );
    }
  }
  const visuals = files.find(
    ({ rel }) => rel === "src/lib/reaction-lab/element-visuals.ts",
  );
  assert.match(visuals!.text, /export const ELEMENT_COLORS/);
});
