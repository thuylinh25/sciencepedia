/**
 * Chép runtime CesiumJS từ node_modules sang public/cesium/<phiên bản>/.
 *
 * Vì sao không để webpack đóng gói: Cesium.js nặng ~6 MB và bundle server
 * của Cloudflare Worker có trần dung lượng. Trang /earth-explorer nạp nó
 * bằng thẻ <script> lúc chạy, nên cả bundle client lẫn server đều sạch.
 *
 * Chạy ở `postinstall` chứ không ở `build`: vercel.json gọi thẳng
 * `next build`, còn Workers Builds gọi `cf:build` — cài đặt là bước chung
 * duy nhất. Thư mục đích nằm trong .gitignore.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = path.join(root, "node_modules/cesium");
if (!existsSync(pkgDir)) {
  // Tầng cài đặt chỉ-production của ai đó có thể bỏ gói này; không chặn cài.
  console.warn("[copy-cesium] không thấy node_modules/cesium — bỏ qua");
  process.exit(0);
}

const { version } = JSON.parse(readFileSync(path.join(pkgDir, "package.json"), "utf8"));
const source = path.join(pkgDir, "Build/Cesium");
const parent = path.join(root, "public/cesium");
const target = path.join(parent, version);

/** Chỉ những gì trang dùng: engine, worker, bảng định hướng Trái Đất. */
const KEEP = ["Cesium.js", "Workers", "Assets/IAU2006_XYS", "Assets/approximateTerrainHeights.json"];

if (existsSync(parent)) {
  for (const old of readdirSync(parent)) {
    if (old !== version) rmSync(path.join(parent, old), { recursive: true, force: true });
  }
}
mkdirSync(target, { recursive: true });
for (const entry of KEEP) {
  cpSync(path.join(source, entry), path.join(target, entry), { recursive: true });
}
cpSync(path.join(pkgDir, "LICENSE.md"), path.join(target, "LICENSE.md"));
console.log(`[copy-cesium] public/cesium/${version}`);
