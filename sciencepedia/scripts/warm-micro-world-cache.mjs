#!/usr/bin/env node
/**
 * Làm ấm Workers Cache cho hub + trang mô hình Thế giới vi mô sau deploy.
 *
 * Workers Cache trống sau mỗi phiên bản mới (cross_version_cache cố ý tắt
 * để nội dung mới áp ngay), nên lượt đầu tiên ở mỗi colo phải render lạnh
 * trong Worker — đúng khoảnh khắc dễ chạm trần CPU gói Free và trả 503.
 * Script này nhận lượt lạnh đó thay người dùng.
 *
 * Giới hạn trung thực: cache theo colo. Máy chạy script chỉ làm ấm colo
 * mà request của nó chạm tới (GitHub Actions thường là colo Mỹ); người
 * dùng ở colo khác vẫn có thể gặp lượt đầu lạnh, trừ khi tiered caching
 * của Cloudflare chia sẻ bản đệm giữa các colo. Script không hứa xoá
 * hẳn rủi ro đó — nó chỉ giảm xác suất và làm ấm các colo phổ biến.
 *
 * An toàn: GET công khai, không cookie/không Authorization, đồng thời
 * thấp, có khoảng nghỉ giữa các lượt bắt đầu, retry có backoff cho
 * 429/5xx/lỗi mạng. Lỗi từng URL không làm hỏng cả đợt (fail soft):
 * warm-up là tối ưu, không phải cổng deploy.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Warm đúng apex production: khóa Workers Cache theo host, warm
// workers.dev không làm ấm sciencepedia.vn (2026-12-22).
export const DEFAULT_BASE_URL = "https://sciencepedia.vn";
export const LOCALES = ["vi", "en"];

/**
 * Trang mô hình thật nhưng cố ý không có thẻ trong MICRO_MODELS (không có
 * GLB nên không qua registry hub — xem chromosome/page.tsx). Vẫn là trang
 * mô hình người dùng mở được nên warm cùng đợt.
 */
export const EXTRA_MODEL_PATHS = ["/micro-world/chromosome"];

/** Trích href mô hình từ mã nguồn registry, giữ thứ tự, bỏ trùng. */
export function extractModelPaths(registrySource) {
  const paths = [];
  const seen = new Set();
  const pattern = /\bhref:\s*"(\/micro-world\/[a-z0-9-]+)"/g;
  for (const match of registrySource.matchAll(pattern)) {
    if (!seen.has(match[1])) {
      seen.add(match[1]);
      paths.push(match[1]);
    }
  }
  return paths;
}

/** Hub + mọi trang mô hình, nhân hai locale. */
export function buildWarmUrls(baseUrl, modelPaths) {
  const base = baseUrl.replace(/\/+$/, "");
  const paths = [
    "",
    "/tools",
    "/series",
    "/categories",
    "/articles",
    "/solar-system",
    "/milky-way",
    "/universe",
    "/human-atlas",
    "/periodic-table",
    "/glossary",
    "/tags",
    "/search",
    "/earth-climate",
    "/earth-explorer",
    "/earth-live",
    "/reaction-lab",
    "/electron-configuration",
    "/night-sky",
    "/space-map",
    "/zoom",
    "/micro-world",
    ...modelPaths,
    ...EXTRA_MODEL_PATHS.filter((p) => !modelPaths.includes(p)),
  ];
  const localized = LOCALES.flatMap((locale) =>
    paths.map((p) => `${base}/${locale}${p}`),
  );
  // API/route không locale mà bot và client chạm thường xuyên.
  const shared = [
    "/sitemap.xml",
    "/robots.txt",
    "/api/auth/providers",
    "/api/articles",
    "/api/feed/verified",
    "/api/og?title=Sciencepedia",
  ].map((p) => `${base}${p}`);
  return [...localized, ...shared];
}

function retryDelayMs(response, attempt) {
  const retryAfter = response?.headers?.get?.("retry-after");
  const seconds = retryAfter ? Number(retryAfter) : NaN;
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30_000);
  }
  return [2_000, 5_000, 10_000][attempt] ?? 10_000;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function warmOne(url, { fetchImpl, timeoutMs, maxRetries, sleepImpl }) {
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        method: "GET",
        redirect: "follow",
        headers: {
          accept: "text/html",
          "user-agent":
            "SciencepediaCacheWarmup/1.0 (+https://sciencepedia.vn)",
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      // Đọc hết thân để phản hồi hoàn tất và bản đệm được ghi trọn.
      await response.arrayBuffer();
      const result = {
        url,
        status: response.status,
        cacheStatus: response.headers.get("cf-cache-status"),
        attempts: attempt + 1,
      };
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === maxRetries) return result;
      await sleepImpl(retryDelayMs(response, attempt));
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) break;
      await sleepImpl(retryDelayMs(null, attempt));
    }
  }
  return {
    url,
    status: 0,
    cacheStatus: null,
    attempts: maxRetries + 1,
    error: lastError instanceof Error ? lastError.message : String(lastError),
  };
}

/**
 * Warm toàn bộ URL với trần đồng thời + khoảng nghỉ giữa các lượt bắt
 * đầu. Không ném lỗi vì từng URL hỏng — trả về tổng kết để người gọi in.
 */
export async function warmUrls(
  urls,
  {
    fetchImpl = fetch,
    concurrency = 3,
    startIntervalMs = 200,
    timeoutMs = 20_000,
    maxRetries = 2,
    sleepImpl = sleep,
  } = {},
) {
  const results = new Array(urls.length);
  let nextIndex = 0;
  let nextStartAt = 0;

  async function worker() {
    for (;;) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= urls.length) return;
      const waitMs = Math.max(0, nextStartAt - Date.now());
      nextStartAt = Math.max(nextStartAt, Date.now()) + startIntervalMs;
      if (waitMs > 0) await sleepImpl(waitMs);
      results[index] = await warmOne(urls[index], {
        fetchImpl,
        timeoutMs,
        maxRetries,
        sleepImpl,
      });
    }
  }

  const workers = Array.from(
    { length: Math.max(1, Math.min(concurrency, urls.length)) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export function summarize(results) {
  const byStatus = {};
  const byCacheStatus = {};
  const failures = [];
  for (const result of results) {
    byStatus[result.status] = (byStatus[result.status] ?? 0) + 1;
    const cache = result.cacheStatus ?? "none";
    byCacheStatus[cache] = (byCacheStatus[cache] ?? 0) + 1;
    if (result.status < 200 || result.status >= 400) failures.push(result);
  }
  return { total: results.length, byStatus, byCacheStatus, failures };
}

async function main() {
  const baseUrl = process.env.WARM_BASE_URL ?? DEFAULT_BASE_URL;
  const dryRun = process.env.WARM_DRY_RUN === "1";
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const registryPath = path.join(scriptDir, "..", "src", "lib", "micro-world.ts");
  const registrySource = await readFile(registryPath, "utf8");
  const modelPaths = extractModelPaths(registrySource);
  if (modelPaths.length === 0) {
    throw new Error(`Không trích được href mô hình nào từ ${registryPath}`);
  }
  const urls = buildWarmUrls(baseUrl, modelPaths);
  console.log(
    `Warm-up Thế giới vi mô: ${modelPaths.length} mô hình registry + ` +
      `${EXTRA_MODEL_PATHS.length} trang phụ + hub, × ${LOCALES.length} locale ` +
      `= ${urls.length} URL tại ${baseUrl}`,
  );
  if (dryRun) {
    for (const url of urls) console.log(url);
    return;
  }
  const startedAt = Date.now();
  const results = await warmUrls(urls);
  const summary = summarize(results);
  console.log(
    `Xong trong ${((Date.now() - startedAt) / 1000).toFixed(1)}s — ` +
      `status ${JSON.stringify(summary.byStatus)}, ` +
      `cache ${JSON.stringify(summary.byCacheStatus)}`,
  );
  for (const failure of summary.failures.slice(0, 20)) {
    console.warn(
      `::warning::Warm-up chưa qua: ${failure.url} → ` +
        `${failure.status || failure.error} sau ${failure.attempts} lượt`,
    );
  }
  // Fail soft: URL hỏng không làm đỏ workflow; lượt người dùng thật và
  // stale-if-error vẫn là lưới đỡ, đợt deploy sau sẽ warm lại.
}

const invokedAsScript =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedAsScript) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
