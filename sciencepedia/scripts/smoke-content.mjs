#!/usr/bin/env node
/**
 * Smoke-check NỘI DUNG sau deploy — không chỉ HTTP 200.
 *
 * Bài học delta audit 2026-12-15 (A1/P0): Cloudflare trả 200 cho mọi
 * trang đọc CSDL trong khi thân trang chỉ là khung "Đang tải…" và
 * sitemap co 592 → 136 URL. Kiểm tra 200 không bắt được lớp lỗi này;
 * script này kiểm tra marker nội dung thật:
 *
 *   1. /api/health: checks.database.ok === true
 *   2. /vi: có link bài viết thật (/vi/articles/<slug>) trong HTML —
 *      khung tải trống không có
 *   3. Một bài viết lấy từ sitemap: <title> riêng (không phải tiêu đề
 *      mặc định của site) + canonical trỏ đúng bài
 *   4. /vi/glossary: có link thuật ngữ thật (/vi/glossary/<slug>)
 *   5. /sitemap.xml: số <loc> >= ngưỡng (mặc định 592, đổi bằng
 *      SMOKE_MIN_SITEMAP) và khi kiểm nhiều host thì host sau không
 *      được ít URL hơn host đầu (bản preview không được cụt hơn bản
 *      production)
 *
 * Dùng:
 *   npm run smoke:content                     # cả Vercel + Cloudflare
 *   node scripts/smoke-content.mjs <host...>  # host tuỳ chọn
 * Thoát 0 khi mọi kiểm tra đạt, 1 khi có kiểm tra hỏng.
 */

const DEFAULT_HOSTS = [
  "https://sciencepedia-sciencepedia.vercel.app",
  "https://sciencepedia.lethuylinh25.workers.dev",
];
const MIN_SITEMAP = Number(process.env.SMOKE_MIN_SITEMAP ?? 592);
const SITE_DEFAULT_TITLE = "Sciencepedia — Bách khoa toàn thư khoa học";

const hosts = (process.argv.slice(2).length
  ? process.argv.slice(2)
  : DEFAULT_HOSTS
).map((host) => host.replace(/\/$/, ""));

let failures = 0;
function check(host, name, ok, detail = "") {
  console.log(`${ok ? "✓" : "✗"} [${host}] ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures += 1;
}

async function getText(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "sciencepedia-smoke-content" },
    signal: AbortSignal.timeout(30_000),
  });
  return { status: response.status, text: await response.text() };
}

const sitemapCounts = [];

for (const host of hosts) {
  // 1. Health: database phải sống thật, không chỉ route trả JSON.
  try {
    const { status, text } = await getText(`${host}/api/health`);
    const health = JSON.parse(text);
    check(
      host,
      "health database ok",
      status === 200 && health?.checks?.database?.ok === true,
      `HTTP ${status}, database=${JSON.stringify(health?.checks?.database ?? null)}`,
    );
  } catch (error) {
    check(host, "health database ok", false, String(error));
  }

  // 5 (làm trước để lấy slug bài cho kiểm tra 3). Sitemap đủ URL.
  let articleSlug = null;
  try {
    const { status, text } = await getText(`${host}/sitemap.xml`);
    const count = (text.match(/<loc>/g) ?? []).length;
    sitemapCounts.push({ host, count });
    check(
      host,
      `sitemap >= ${MIN_SITEMAP} URL`,
      status === 200 && count >= MIN_SITEMAP,
      `HTTP ${status}, ${count} loc`,
    );
    articleSlug = text.match(/\/vi\/articles\/([a-z0-9-]+)/)?.[1] ?? null;
  } catch (error) {
    check(host, `sitemap >= ${MIN_SITEMAP} URL`, false, String(error));
  }

  // 2. Trang chủ có bài viết thật, không phải khung tải.
  try {
    const { status, text } = await getText(`${host}/vi`);
    const articleLinks = new Set(
      [...text.matchAll(/href="\/vi\/articles\/[a-z0-9-]+"/g)].map((m) => m[0]),
    );
    check(
      host,
      "trang chủ /vi có link bài viết thật",
      status === 200 && articleLinks.size >= 3,
      `HTTP ${status}, ${articleLinks.size} link bài phân biệt`,
    );
  } catch (error) {
    check(host, "trang chủ /vi có link bài viết thật", false, String(error));
  }

  // 3. Bài viết: tiêu đề riêng + canonical đúng bài.
  if (articleSlug) {
    try {
      const { status, text } = await getText(
        `${host}/vi/articles/${articleSlug}`,
      );
      const title = text.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
      const canonical =
        text.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? "";
      check(
        host,
        `bài viết /vi/articles/${articleSlug} có tiêu đề riêng + canonical`,
        status === 200 &&
          title !== "" &&
          !title.startsWith(SITE_DEFAULT_TITLE) &&
          canonical.endsWith(`/vi/articles/${articleSlug}`),
        `HTTP ${status}, title=${JSON.stringify(title)}, canonical=${canonical}`,
      );
    } catch (error) {
      check(host, `bài viết ${articleSlug}`, false, String(error));
    }
  } else {
    check(host, "bài viết từ sitemap", false, "sitemap không có URL bài viết");
  }

  // 4. Từ điển có thuật ngữ thật.
  try {
    const { status, text } = await getText(`${host}/vi/glossary`);
    const termLinks = new Set(
      [...text.matchAll(/href="\/vi\/glossary\/[a-z0-9-]+"/g)].map((m) => m[0]),
    );
    check(
      host,
      "từ điển /vi/glossary có link thuật ngữ thật",
      status === 200 && termLinks.size >= 3,
      `HTTP ${status}, ${termLinks.size} link thuật ngữ phân biệt`,
    );
  } catch (error) {
    check(host, "từ điển /vi/glossary có link thuật ngữ thật", false, String(error));
  }
}

// Host sau (preview) không được cụt hơn host đầu (production).
if (sitemapCounts.length > 1) {
  const [first, ...rest] = sitemapCounts;
  for (const other of rest) {
    check(
      other.host,
      `sitemap không ít hơn ${first.host}`,
      other.count >= first.count,
      `${other.count} so với ${first.count}`,
    );
  }
}

console.log(
  failures === 0
    ? "\nSmoke-check nội dung: TẤT CẢ ĐẠT"
    : `\nSmoke-check nội dung: ${failures} kiểm tra HỎNG`,
);
process.exit(failures === 0 ? 0 : 1);
