/**
 * Chụp ảnh nền thẻ của /micro-world từ chính lớp 3D của thẻ đó.
 *
 * Ảnh nền hiện trước, lớp 3D mờ dần phủ lên sau. Hai thứ chụp ở hai khung nhìn
 * khác nhau thì mô hình "nhỏ thành to" (hoặc ngược lại) đúng lúc cuộn tới, nên
 * ảnh nền phải là khung hình đầu tiên của lớp 3D. Đổi mô hình, `cardAngle`, đèn
 * hay cách khớp khung của thẻ thì chụp lại, tăng số ở `MICRO_CARD_POSTERS`.
 *
 * Chạy:  npm run dev   rồi
 *   node scripts/bake-micro-cards.mjs [--base http://localhost:3000] [--measure]
 *   npm run assets:upload -- --write explore/micro-cards-v2
 *
 * `--measure` không ghi tệp: so cỡ mô hình trên ảnh nền đang dùng với lớp 3D.
 */
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

const args = process.argv.slice(2);
const at = args.indexOf("--base");
const base = at >= 0 ? args[at + 1] : "http://localhost:3000";
const measure = args.includes("--measure");
const folder = /MICRO_CARD_POSTERS = "([^"]+)"/.exec(
  readFileSync("src/lib/micro-world.ts", "utf8"),
)[1];
const OUT = path.resolve("assets", folder);
const WORKERS = 3;
/** Mở trang mới sau ngần này thẻ: mỗi thẻ giữ một GLB, tab dùng lâu là hết bộ nhớ. */
const BATCH = 6;

const HIDE = `
  header, [data-nextjs-toast], nextjs-portal { display: none !important }
  [data-hub-card] > span { display: none !important }
  [data-hub-card] * { transition: none !important }
  :has(> [data-hub-card]) { border-radius: 0 !important; border-color: transparent !important }
  .lg\\:sticky { position: static !important }`;

const browser = await chromium.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" }),
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
  ],
});

async function openHub(saveData) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 2,
  });
  // Bản dev nối CSDL thật: không chặn thì mỗi lượt chụp cộng thêm lượt xem giả.
  await context.route("**/api/tools/*/view", (route) => route.abort());
  const page = await context.newPage();
  // Save-Data: thẻ chỉ giữ ảnh nền, không dựng lớp 3D.
  if (saveData) {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "connection", {
        value: { saveData: true },
      }),
    );
  }
  await page.goto(`${base}/vi/micro-world`, {
    waitUntil: "load",
    timeout: 60_000,
  });
  // Đứng đồng hồ để mô hình giữ góc ban đầu dù máy chụp chậm.
  await page.evaluate(() => {
    const frozen = performance.now();
    performance.now = () => frozen;
  });
  await page.addStyleTag({ content: HIDE });
  return page;
}

async function shoot(page, id, live) {
  const card = page.locator(`[data-hub-card="${id}"]`);
  await card.evaluate((el) =>
    el.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  if (live)
    await card
      .locator('[data-hub-layer="ready"]')
      .waitFor({ state: "attached", timeout: 30_000 });
  else await card.locator("img").evaluate((img) => img.decode());
  return card.screenshot();
}

/** Bề cao và bề rộng của mô hình, theo tỉ lệ khung; bỏ qua hạt bụi lẻ. */
async function extent(shot) {
  const { data, info } = await sharp(shot)
    .resize(400, 250, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const cols = new Array(info.width).fill(0);
  const rows = new Array(info.height).fill(0);
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 3;
      if (Math.max(data[i], data[i + 1]) > 62 || data[i + 2] > 95) {
        cols[x]++;
        rows[y]++;
      }
    }
  }
  const span = (line) => {
    const on = line.flatMap((n, i) => (n > 5 ? [i] : []));
    return on.length ? on.at(-1) - on[0] + 1 : 0;
  };
  return { w: span(cols) / info.width, h: span(rows) / info.height };
}

const first = await openHub(false);
const ids = await first
  .locator("[data-hub-card]:has([data-hub-layer])")
  .evaluateAll((els) => els.map((el) => el.dataset.hubCard));
if (!measure) mkdirSync(OUT, { recursive: true });

await first.context().close();

const batches = [];
for (let i = 0; i < ids.length; i += BATCH)
  batches.push(ids.slice(i, i + BATCH));

const failed = [];
const rows = [];
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    for (let batch = batches.shift(); batch; batch = batches.shift()) {
      await bake(batch);
    }
  }),
);
await browser.close();

async function bake(batch) {
  const [page, still] = await Promise.all([
    openHub(false),
    measure ? openHub(true) : null,
  ]);
  for (const id of batch) {
    try {
      const live = await shoot(page, id, true);
      if (still) {
        const [a, b] = await Promise.all([
          shoot(still, id, false).then(extent),
          extent(live),
        ]);
        rows.push({
          id,
          rong: +(b.w / a.w).toFixed(2),
          cao: +(b.h / a.h).toFixed(2),
        });
      } else {
        await sharp(live)
          .resize(1120, 700, { fit: "fill" })
          .webp({ quality: 80 })
          .toFile(path.join(OUT, `${id}.webp`));
      }
    } catch (error) {
      failed.push(`${id}: ${error.message.split("\n")[0]}`);
    }
  }
  await Promise.all([page.context().close(), still?.context().close()]);
}

if (measure) {
  const off = rows.filter(
    (r) => Math.abs(r.rong - 1) > 0.05 || Math.abs(r.cao - 1) > 0.05,
  );
  console.log(
    off
      .map((r) => `${r.id.padEnd(28)} rộng ×${r.rong}  cao ×${r.cao}`)
      .join("\n"),
  );
  console.log(
    `${off.length}/${rows.length} thẻ lệch quá 5% giữa ảnh nền và lớp 3D`,
  );
} else {
  console.log(`${ids.length - failed.length}/${ids.length} ảnh → ${OUT}`);
}
if (failed.length) {
  console.error(failed.join("\n"));
  process.exitCode = 1;
}
