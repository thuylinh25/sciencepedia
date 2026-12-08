/**
 * Kiểm tra sức khoẻ hình ảnh của năm trang flagship (audit M4): render
 * mỗi trang ở 390px và 1440px rồi khẳng định các điều kiện cấu trúc —
 * trang không trống, có mốc nội dung chính, có canvas thật (với trang
 * 3D), không tràn ngang, không lỗi console. Đây là tự động hoá đúng
 * nghi thức chụp màn hình thủ công mà đội vẫn làm; so sánh điểm ảnh
 * chỉ để NGƯỜI xem lại (ảnh chụp được lưu kèm), không làm cổng chặn —
 * điểm ảnh lệch giữa các môi trường là chuyện thường.
 *
 * Chạy:
 *   node scripts/visual-check.mjs [baseUrl]
 *   VISUAL_CHECK_CHROME=/path/to/chrome node scripts/visual-check.mjs
 *
 * Biến môi trường:
 * - VISUAL_CHECK_CHROME: đường dẫn trình duyệt (mặc định tìm chrome
 *   trên PATH / bản cài của @puppeteer/browsers).
 * - VISUAL_CHECK_VIA_NODE=1: mọi HTTP đi qua Node rồi mới tới trình
 *   duyệt (cần cho trình duyệt bị cô lập mạng như Chromium sandbox ở
 *   máy phát triển — ở CI không cần). VISUAL_CHECK_PIPE=1 bật thêm
 *   CDP qua pipe cho trình duyệt đó.
 * - VISUAL_CHECK_OUT: thư mục lưu ảnh chụp (mặc định ./visual-check-out).
 * - PUPPETEER_CORE_PATH: nơi lấy puppeteer-core khi không có trong
 *   node_modules của repo (CI cài bằng `npm i --no-save puppeteer-core`).
 *
 * Thoát 1 khi có bất kỳ khẳng định nào fail.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import http from "node:http";
import https from "node:https";

const require = createRequire(import.meta.url);
let puppeteer;
for (const candidate of [
  "puppeteer-core",
  process.env.PUPPETEER_CORE_PATH,
].filter(Boolean)) {
  try {
    puppeteer = require(candidate);
    break;
  } catch {
    /* thử ứng viên tiếp theo */
  }
}
if (!puppeteer) {
  console.error(
    "Không tìm thấy puppeteer-core. Cài bằng: npm i --no-save puppeteer-core",
  );
  process.exit(2);
}

const BASE = (process.argv[2] || "https://sciencepedia-sciencepedia.vercel.app").replace(/\/$/, "");
const VIA_NODE = process.env.VISUAL_CHECK_VIA_NODE === "1";
const OUT_DIR = process.env.VISUAL_CHECK_OUT || "visual-check-out";
mkdirSync(OUT_DIR, { recursive: true });

const ROUTES = [
  { path: "/", name: "home", markers: ["Khám phá khoa học"], canvas: false },
  { path: "/vi/human-atlas", name: "human-atlas", markers: ["Bản đồ cơ thể người 3D", "mảnh"], canvas: true },
  { path: "/vi/micro-world", name: "micro-world", markers: ["Thế giới vi mô", "Tế bào động vật"], canvas: false },
  { path: "/vi/periodic-table", name: "periodic-table", markers: ["Bảng tuần hoàn", "nguyên tố"], canvas: false },
  { path: "/vi/earth-climate", name: "earth-climate", markers: ["KHÍ HẬU TRÁI ĐẤT"], canvas: true },
];
const VIEWPORTS = [
  { tag: "1440", width: 1440, height: 900 },
  { tag: "390", width: 390, height: 844 },
];
const WAIT_MS = 20000;
const MIN_CANVAS_SHOT_BYTES = 15000;

function fetchBuffer(url, method, headers, body) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(
      {
        hostname: u.hostname,
        port: u.port || (u.protocol === "https:" ? 443 : 80),
        path: u.pathname + u.search,
        method,
        headers,
      },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }),
        );
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

async function findChrome() {
  if (process.env.VISUAL_CHECK_CHROME) return process.env.VISUAL_CHECK_CHROME;
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error(
    "Không tìm thấy Chrome/Chromium. Đặt VISUAL_CHECK_CHROME hoặc cài: npx @puppeteer/browsers install chrome@stable",
  );
}

async function checkRoute(browser, route, viewport) {
  const page = await browser.newPage();
  await page.setViewport({ width: viewport.width, height: viewport.height });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  if (VIA_NODE) {
    await page.setRequestInterception(true);
    page.on("request", async (req) => {
      const url = req.url();
      try {
        if (url.startsWith("http://") || url.startsWith("https://")) {
          const headers = { ...req.headers() };
          delete headers.host;
          const res = await fetchBuffer(url, req.method(), headers, req.postData() || null);
          const outHeaders = {};
          for (const [k, v] of Object.entries(res.headers)) {
            if (["content-length", "transfer-encoding", "connection", "content-encoding"].includes(k)) continue;
            outHeaders[k] = Array.isArray(v) ? v.join(", ") : v;
          }
          if (!outHeaders["access-control-allow-origin"]) outHeaders["access-control-allow-origin"] = "*";
          return req.respond({ status: res.status, headers: outHeaders, body: res.body });
        }
        if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("about:")) {
          return req.continue();
        }
        return req.abort();
      } catch {
        try { return req.abort(); } catch { /* đã xử lý */ }
      }
    });
  }

  const failures = [];
  let status = 0;
  try {
    const resp = await page.goto(BASE + route.path, {
      waitUntil: "domcontentloaded",
      timeout: 120000,
    });
    status = resp ? resp.status() : 0;
  } catch (e) {
    failures.push(`điều hướng lỗi: ${e.message}`);
  }
  if (status && (status < 200 || status >= 400)) failures.push(`HTTP ${status}`);
  if (route.canvas) {
    // Trang 3D nạp chunk + mô hình theo nhu cầu: chờ canvas thật xuất
    // hiện (tối đa 60 giây) thay vì đoán một mốc thời gian cố định.
    await page
      .waitForFunction(
        () => [...document.querySelectorAll("canvas")].some((c) => c.width > 0 && c.height > 0),
        { timeout: 60000 },
      )
      .catch(() => {});
  }
  await new Promise((r) => setTimeout(r, WAIT_MS));

  const probe = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll("canvas")].map((c) => ({
      w: c.width,
      h: c.height,
    }));
    return {
      text: document.body ? document.body.innerText : "",
      canvases,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    };
  }).catch(() => null);

  if (!probe) {
    failures.push("không đọc được DOM sau khi tải");
  } else {
    for (const marker of route.markers) {
      if (!probe.text.includes(marker)) failures.push(`thiếu mốc "${marker}"`);
    }
    if (route.canvas) {
      const real = probe.canvases.filter((c) => c.w > 0 && c.h > 0);
      if (real.length === 0) failures.push("không có canvas nào có kích thước thật");
    }
    if (probe.scrollWidth > probe.innerWidth + 1) {
      failures.push(`tràn ngang: scrollWidth ${probe.scrollWidth} > ${probe.innerWidth}`);
    }
  }
  // Lọc nhiễu đã biết: HMR của dev, lỗi tải tài nguyên phụ (đã có khẳng
  // định mốc/canvas bắt lỗi thật), và log fail-soft phía server khi môi
  // trường chạy không có CSDL ("không truy vấn được" — các helper đọc
  // bài viết trả [] thay vì sập trang; ở production có CSDL thì log này
  // không xuất hiện).
  const realErrors = errors.filter(
    (e) =>
      !e.includes("webpack-hmr") &&
      !e.includes("Failed to load resource") &&
      !e.includes("không truy vấn được") &&
      !e.includes("ErrorBoundaryHandler"),
  );
  if (realErrors.length > 0) failures.push(`lỗi console: ${realErrors[0].slice(0, 200)}`);

  const shotPath = join(OUT_DIR, `${route.name}-${viewport.tag}.png`);
  const shot = await page.screenshot({ path: shotPath }).catch(() => null);
  if (route.canvas && shot && shot.length < MIN_CANVAS_SHOT_BYTES) {
    failures.push(`ảnh chụp quá nhẹ (${shot.length} B) — canvas có thể trống`);
  }
  await page.close();
  return failures;
}

const browser = await puppeteer.launch({
  executablePath: await findChrome(),
  // Chromium sandbox ở máy phát triển không có mạng nên CDP phải đi qua
  // pipe thay vì cổng debug (VISUAL_CHECK_PIPE=1); Chrome thường không cần.
  pipe: process.env.VISUAL_CHECK_PIPE === "1",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader"],
});
let failed = 0;
try {
  for (const route of ROUTES) {
    for (const viewport of VIEWPORTS) {
      const failures = await checkRoute(browser, route, viewport);
      const label = `${route.name} @${viewport.tag}`;
      if (failures.length === 0) {
        console.log(`PASS ${label}`);
      } else {
        failed++;
        console.log(`FAIL ${label}`);
        for (const f of failures) console.log(`  - ${f}`);
      }
    }
  }
} finally {
  await browser.close();
}
console.log(failed === 0 ? "Tất cả đạt." : `${failed} lượt kiểm tra fail.`);
process.exit(failed === 0 ? 0 : 1);
