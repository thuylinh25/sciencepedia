import { writeFileSync } from "node:fs";
import path from "node:path";

import { JOURNEYS } from "../src/lib/earth-explorer/journeys";
import { PLACES } from "../src/lib/earth-explorer/places";
import {
  detailLevel,
  MAX_ZOOM,
  mercatorPixel,
  TERRAIN_KEY,
  TERRAIN_SOURCE,
} from "../src/lib/earth-explorer/terrain";
import { BUCKET, listKeys, missingEnv, put } from "./r2-client";

/**
 * Chép ô địa hình (AWS Terrain Tiles, bộ terrarium) về R2 cho `/earth-explorer`.
 *
 *   npx tsx --env-file-if-exists=.env scripts/mirror-terrain.ts           # chạy khô
 *   npx tsx --env-file-if-exists=.env scripts/mirror-terrain.ts --write
 *
 * Phạm vi: toàn cầu tới cấp GLOBAL_LEVEL, cấp sâu hơn chỉ quanh các địa điểm và
 * chặng hành trình. Cả bộ là hàng trăm GB; chỗ ngoài phạm vi vẫn lấy từ S3.
 *
 * Chạy lại được: ô đã có trên R2 thì bỏ qua. Bản kê ghi SAU CÙNG và chỉ khi mọi
 * ô đã lên, nên trang không bao giờ được bảo đi tìm một ô chưa có.
 */
const GLOBAL_LEVEL = 6;
/** Nửa bề rộng vùng chép quanh một điểm, theo cự ly camera: góc nhìn nghiêng thấy xa. */
const SPAN = 1.2;
/** Xa hơn mức này thì các cấp toàn cầu đã đủ nét. */
const NEAR_RANGE = 900_000;
const WORKERS = 24;
const OUTPUT = path.join(__dirname, "../src/lib/earth-explorer/terrain-mirror.generated.json");

type Rect = [z: number, x0: number, x1: number, y0: number, y1: number];

function plan(): Rect[] {
  const views = [
    ...PLACES,
    ...JOURNEYS.flatMap((journey) => journey.steps.flatMap((s) => (s.view.type === "fly" ? [s.view] : []))),
  ].filter((view) => view.range <= NEAR_RANGE);
  const rects = new Map<string, Rect>();
  for (let z = 0; z <= GLOBAL_LEVEL; z++) rects.set(`${z}`, [z, 0, 2 ** z - 1, 0, 2 ** z - 1]);
  for (const { lon, lat, range } of views) {
    const dLat = (range * SPAN) / 111_000;
    const dLon = dLat / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (let z = GLOBAL_LEVEL + 1; z <= detailLevel(range, MAX_ZOOM); z++) {
      const [x0, y0] = mercatorPixel(lon - dLon, lat + dLat, z).map((p) => Math.floor(p / 256));
      const [x1, y1] = mercatorPixel(lon + dLon, lat - dLat, z).map((p) => Math.floor(p / 256));
      const rect: Rect = [z, x0, x1, y0, y1];
      rects.set(rect.join(), rect);
    }
  }
  return [...rects.values()];
}

async function copy(tile: string): Promise<number> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${TERRAIN_SOURCE}/${tile}.png`, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`S3 HTTP ${response.status}`);
      const body = Buffer.from(await response.arrayBuffer());
      if (body.readUInt32BE(0) !== 0x89504e47) throw new Error("không phải PNG");
      await put(`${TERRAIN_KEY}/${tile}.png`, body, {
        "content-type": "image/png",
        "cache-control": "public, max-age=31536000, immutable",
      });
      return body.length;
    } catch (error) {
      if (attempt >= 5) throw new Error(`${tile}: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
}

async function main() {
  const write = process.argv.includes("--write");
  const rects = plan();
  const tiles = new Set<string>();
  for (const [z, x0, x1, y0, y1] of rects) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) tiles.add(`${z}/${x}/${y}`);
  }
  console.log(`${tiles.size} ô trong ${rects.length} vùng`);
  if (!write) {
    console.log("CHẠY KHÔ. Thêm --write để chép.");
    return;
  }
  const missing = missingEnv();
  if (missing.length > 0) throw new Error(`Thiếu trong .env: ${missing.join(", ")}`);

  const have = new Set(await listKeys(`${TERRAIN_KEY}/`));
  const todo = [...tiles].filter((tile) => !have.has(`${TERRAIN_KEY}/${tile}.png`));
  console.log(`bucket ${BUCKET}: đã có ${tiles.size - todo.length}, chép ${todo.length}`);
  const failed: string[] = [];
  let [done, bytes] = [0, 0];
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let tile = todo.pop(); tile; tile = todo.pop()) {
        try {
          // Tách hai dòng: `bytes += await …` đọc tổng cũ trước khi chờ, các luồng ghi đè nhau.
          const size = await copy(tile);
          bytes += size;
        } catch (error) {
          failed.push(String(error));
        }
        if (++done % 500 === 0) console.log(`${done} ô, ${(bytes / 1e6).toFixed(0)} MB, hỏng ${failed.length}`);
      }
    }),
  );
  console.log(`xong ${done} ô, ${(bytes / 1e6).toFixed(0)} MB`);
  if (failed.length > 0) {
    console.error(`${failed.length} ô hỏng, KHÔNG ghi bản kê; chạy lại lệnh này:\n${failed.slice(0, 5).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  writeFileSync(OUTPUT, `${JSON.stringify(rects).replaceAll("],[", "],\n[")}\n`);
  console.log(`đã ghi ${path.relative(process.cwd(), OUTPUT)}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
