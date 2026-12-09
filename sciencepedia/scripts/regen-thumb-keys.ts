import { gunzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { atlasSchema, correctSystems } from "../src/lib/human-atlas/anatomy";
import { withSupplements } from "../src/lib/human-atlas/supplements";
import { atlasDataUrl } from "../src/lib/human-atlas/assets";
import { ATLAS_VIEWS, hasCard, viewById, viewParts } from "../src/lib/human-atlas/views";
import {
  computeAtlasPrint,
  fingerprint,
  THUMB_STYLE,
} from "../src/lib/human-atlas/thumbnail-cache";
import manifest from "../src/lib/human-atlas/thumbnails.generated.json";

/**
 * Ghi lại khoá của bản kê ảnh thu nhỏ (`thumbnails.generated.json`) theo
 * công thức hiện tại, GIỮ NGUYÊN tệp ảnh trên R2.
 *
 *   npx tsx scripts/regen-thumb-keys.ts
 *
 * Chỉ dùng khi ảnh nướng sẵn vẫn đúng mà khoá lệch — khoá đổi công thức
 * (2026-12-09: dấu vân thôi tính theo cách đóng gói khối, xem
 * `computeAtlasPrint`) hoặc định nghĩa góc nhìn đổi nhẹ. Ảnh thật sự đổi
 * (dữ liệu hình học, cách vẽ) thì phải NƯỚNG LẠI bằng
 * `scripts/bake-atlas-thumbnails.ts`, không đi đường này: ghi khoá mới cho
 * ảnh cũ sai nội dung là nói dối người đọc.
 *
 * Việc làm: tính khoá mới cho mọi góc nhìn có thẻ từ code + dữ liệu đang
 * phát, bỏ mục bản kê không còn góc nhìn, giữ `file` của mục còn lại.
 * Góc nhìn có thẻ mà chưa có mục thì DỪNG — thiếu ảnh thật, phải nướng.
 * Xong chạy `scripts/check-thumb-keys.ts` để đối chiếu lại.
 */

const MANIFEST_PATH = path.join(
  process.cwd(),
  "src",
  "lib",
  "human-atlas",
  "thumbnails.generated.json",
);

async function main() {
  const response = await fetch(atlasDataUrl("atlas.json.gz"));
  if (!response.ok) {
    console.error(`Không tải được atlas.json.gz: ${response.status}`);
    process.exitCode = 1;
    return;
  }
  const buffer = new Uint8Array(await response.arrayBuffer());
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(new TextDecoder().decode(gunzipSync(buffer)));
  } catch {
    parsedJson = JSON.parse(new TextDecoder().decode(buffer));
  }
  const atlas = withSupplements(correctSystems(atlasSchema.parse(parsedJson)));
  const atlasPrint = computeAtlasPrint(atlas.parts);

  const entries = manifest as Record<string, { key: string; file: string }>;
  // Cùng bộ lọc với `thumbQueue` trong anatomy-scene.
  const usable = ATLAS_VIEWS.filter((v) => hasCard(v) && !v.missing && viewParts(v.id)).map(
    (v) => v.id,
  );
  const missing = usable.filter((id) => !(id in entries));
  if (missing.length > 0) {
    console.error(
      `${missing.length} góc nhìn chưa có ảnh nướng sẵn (${missing.join(", ")}) — phải nướng bằng bake-atlas-thumbnails.ts trước, regen không bịa được ảnh.`,
    );
    process.exitCode = 1;
    return;
  }

  const next: Record<string, { key: string; file: string }> = {};
  let changed = 0;
  for (const id of [...usable].sort()) {
    const def = viewById(id);
    if (!def) continue;
    const key = `${THUMB_STYLE}:${atlasPrint}:${fingerprint(JSON.stringify([def, viewParts(id)]))}`;
    if (entries[id].key !== key) changed += 1;
    next[id] = { key, file: entries[id].file };
  }
  const dropped = Object.keys(entries).filter((id) => !(id in next));
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(next, null, 2)}\n`);
  console.log(
    `Đã ghi bản kê: ${Object.keys(next).length} mục, ${changed} khoá đổi, bỏ ${dropped.length} mục thừa${dropped.length ? ` (${dropped.join(", ")})` : ""}. Dấu vân mô hình: ${atlasPrint}.`,
  );
  console.log("Chạy npx tsx scripts/check-thumb-keys.ts để đối chiếu lại trước khi commit.");
}

void main();
