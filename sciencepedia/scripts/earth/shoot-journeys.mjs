/**
 * Chụp ảnh thẻ của các hành trình /earth-explorer từ chính quả cầu.
 *
 * Chạy:  npm run dev   rồi   node scripts/earth/shoot-journeys.mjs [--base http://localhost:3000] [id…]
 * Cần Chrome có GPU; đường dẫn khác mặc định thì đặt CHROME_PATH.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

/** Chặng đẹp nhất để làm ảnh đại diện của từng hành trình. */
const COVER_STEP = { everest: 3, ringOfFire: 2, climate: 1, seafloor: 1, vietnam: 1, islands: 5, deserts: 2 };
const OUT = path.resolve("public/data/earth-explorer/journeys");

const args = process.argv.slice(2);
const at = args.indexOf("--base");
const base = at >= 0 ? args.splice(at, 2)[1] : "http://localhost:3000";
const ids = args.length ? args : Object.keys(COVER_STEP);

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
  args: ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])],
});
await Promise.all(
  ids.map(async (id) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${base}/vi/earth-explorer?journey=${id}&step=${COVER_STEP[id]}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForTimeout(30_000);
    await page.addStyleTag({ content: "body *{visibility:hidden!important;transition:none!important}canvas{visibility:visible!important}" });
    await page.waitForTimeout(500);
    const shot = await page.screenshot({ clip: { x: 290, y: 190, width: 700, height: 505 } });
    await sharp(shot).resize(216, 156).webp({ quality: 78 }).toFile(path.join(OUT, `${id}.webp`));
    console.log(id);
    await page.close();
  }),
);
await browser.close();
