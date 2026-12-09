/**
 * Sinh `src/lib/night-sky/learn-stars-data.ts` cho chế độ "Học chòm sao"
 * (PR-G): vị trí + cấp sao của mọi sao là đỉnh hình nối của 14 chòm
 * trong lộ trình học, lấy từ CHÍNH dữ liệu engine vẽ trời đang dùng —
 * bảng sao sáng nội tuyến trong `public/night-sky/virtualsky.js` cộng
 * `public/night-sky/stars.json` (sao mờ) — để hình sơ đồ của bài học
 * không bao giờ lệch với bầu trời engine vẽ. `lines_latin.json` cho
 * biết chòm nào dùng sao nào (cặp số HIP).
 *
 * Chạy: `npx tsx scripts/build-learn-stars.ts` (từ thư mục app).
 * Script kiểm chứng 100% đỉnh hình nối của 14 chòm có mặt trong dữ
 * liệu engine trước khi ghi; thiếu một sao là dừng, không sinh tệp dở.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = join(appDir, "public", "night-sky");

/** 14 chòm của lộ trình Phương án A — viết tắt IAU như trong lines. */
const CURRICULUM_ABBRS = [
  "UMa",
  "UMi",
  "Cas",
  "Ori",
  "Tau",
  "Gem",
  "CMa",
  "Leo",
  "Boo",
  "Vir",
  "Sco",
  "Lyr",
  "Cyg",
  "Aql",
] as const;

type StarTuple = [hip: number, mag: number, raDeg: number, decDeg: number];

function loadEngineStars(): Map<number, StarTuple> {
  const stars = new Map<number, StarTuple>();
  // Sao mờ nạp sau không được đè sao sáng nội tuyến (độ chính xác gốc).
  const faint = JSON.parse(
    readFileSync(join(publicDir, "stars.json"), "utf8"),
  ) as { stars: StarTuple[] };
  for (const row of faint.stars) stars.set(row[0], row);
  const engine = readFileSync(join(publicDir, "virtualsky.js"), "utf8");
  const match = engine.match(
    /this\.stars = this\.convertStarsToRadians\(\[([\s\S]*?)\]\);/,
  );
  if (!match) throw new Error("Không tìm thấy bảng sao nội tuyến trong virtualsky.js");
  const rowPattern = /\[(\d+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\]/g;
  for (const row of match[1].matchAll(rowPattern)) {
    const tuple: StarTuple = [
      Number(row[1]),
      Number(row[2]),
      Number(row[3]),
      Number(row[4]),
    ];
    stars.set(tuple[0], tuple);
  }
  return stars;
}

function main(): void {
  const stars = loadEngineStars();
  const lines = (
    JSON.parse(readFileSync(join(publicDir, "lines_latin.json"), "utf8")) as {
      lines: unknown[][];
    }
  ).lines;
  const byAbbr = new Map(
    lines.map((line) => [line[0] as string, line] as const),
  );

  const needed = new Set<number>();
  for (const abbr of CURRICULUM_ABBRS) {
    const line = byAbbr.get(abbr);
    if (!line) throw new Error(`lines_latin.json thiếu chòm ${abbr}`);
    for (const hip of line.slice(3)) {
      if (typeof hip === "number") needed.add(hip);
    }
  }
  const missing = [...needed].filter((hip) => !stars.has(hip));
  if (missing.length > 0) {
    throw new Error(`Dữ liệu engine thiếu sao của hình nối: HIP ${missing.join(", ")}`);
  }

  const rows = [...needed]
    .sort((a, b) => a - b)
    .map((hip) => {
      const [, mag, raDeg, decDeg] = stars.get(hip)!;
      return `  ${hip}: { magnitude: ${mag}, raDeg: ${raDeg}, decDeg: ${decDeg} },`;
    });

  const out = `/**
 * Vị trí và cấp sao của các sao làm đỉnh hình nối cho 14 chòm sao của
 * lộ trình "Học chòm sao" (PR-G) — tệp SINH TỰ ĐỘNG bởi
 * \`scripts/build-learn-stars.ts\`, đừng sửa tay.
 *
 * Nguồn: chính dữ liệu sao của engine VirtualSky mà trang dùng để vẽ
 * bầu trời (bảng sao sáng nội tuyến trong \`virtualsky.js\` +
 * \`stars.json\`), lọc theo các số HIP mà \`lines_latin.json\` dùng cho
 * 14 chòm này — hình sơ đồ trong bài học vì thế luôn khớp với bầu
 * trời thật của trang. Toạ độ J2000, xích kinh tính bằng độ.
 */
export type LearnStar = {
  magnitude: number;
  raDeg: number;
  decDeg: number;
};

export const LEARN_STARS: Readonly<Record<number, LearnStar>> = {
${rows.join("\n")}
};
`;
  const target = join(appDir, "src", "lib", "night-sky", "learn-stars-data.ts");
  writeFileSync(target, out);
  console.log(`Đã ghi ${target}: ${needed.size} sao cho ${CURRICULUM_ABBRS.length} chòm.`);
}

main();
