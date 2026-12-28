/**
 * Rà soát link ảnh trên toàn site: mọi URL ảnh mà trang thật đang phát
 * phải trả 200, và ảnh bìa trên R2 phải có biến thể (không phát nguyên
 * bản đầy đủ). Bổ sung cho `check-covers.ts` (script đó chỉ rà trường
 * coverImage trong CSDL và chỉ in danh sách).
 *
 *   npm run check:images                 # rà site production
 *   npm run check:images -- --base=https://<site khác>
 *
 * ## Vì sao cần (kiểm toán 2026-12-08, H8)
 *
 * Sự cố 2026-09-11: 4/5 ảnh bìa trang chủ trả NoSuchKey mà không nơi nào
 * báo — trang vẫn vẽ ô trống lặng lẽ. `check-covers.ts` ra đời từ đó
 * nhưng chỉ nhìn CSDL: ảnh trong cấu hình thẻ (registry SITE_TOOLS + CARDS),
 * og:image của trang công cụ, hay ảnh một trang bất kỳ trỏ tới đều nằm
 * ngoài tầm của nó, và nó không chạy theo lịch nên chỉ ai nhớ mới chạy.
 *
 * Script này đi từ BỀ MẶT THẬT: đọc sitemap của site đang chạy, tải từng
 * trang, trích og:image/twitter:image + mọi <img> trỏ về R2, cộng thêm
 * URL ảnh khai trong cấu hình thẻ ở mã nguồn — rồi HEAD từng URL.
 * Link chết (khác 200) làm script THẤT BẠI (exit 1) để GitHub Actions
 * báo đỏ; ảnh bìa R2 không có biến thể chỉ cảnh báo (vẫn xem được, chỉ
 * nặng) trừ khi truyền --strict.
 *
 * Không cần bí mật nào: mọi URL đều công khai. User-Agent khai đúng tên
 * dự án — Wikimedia và một số CDN chặn UA vô danh (bài học của
 * check-covers.ts: báo động giả còn tệ hơn không kiểm).
 */
import { assetKey } from "../src/lib/asset";
import { assetSrcSet } from "../src/lib/image-variants";
import { TOOL_CARDS } from "../src/lib/tools-index";

const USER_AGENT =
  "SciencepediaImageLinkCheck/1.0 (+https://sciencepedia.vn)";
const TIMEOUT_MS = 15_000;
const PAGE_CONCURRENCY = 5;
const CHECK_CONCURRENCY = 8;

type Found = { url: string; from: string[] };

async function fetchText(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function headStatus(url: string): Promise<number> {
  const attempt = async (method: string, range = false) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method,
        headers: {
          "User-Agent": USER_AGENT,
          ...(range ? { Range: "bytes=0-0" } : {}),
        },
        signal: controller.signal,
        redirect: "follow",
      });
      // Đọc một ít body của GET để socket khép hẳn (HEAD thì không cần)
      if (method === "GET") await res.body?.cancel().catch(() => {});
      return res.status;
    } catch {
      return 0;
    } finally {
      clearTimeout(timer);
    }
  };
  const head = await attempt("HEAD");
  // Một số CDN từ chối HEAD (405/403) dù GET vẫn tốt — thử lại bằng GET
  // có Range trước khi kết luận link chết, tránh báo động giả.
  if (head === 405 || head === 403 || head === 0) return attempt("GET", true);
  return head;
}

/**
 * Thử lại khi máy chủ lỗi tạm thời (5xx, timeout). Ảnh `/api/og` được vẽ ngay
 * lúc gọi nên lượt đầu có khi chạm trần CPU của Worker rồi trả 503; gọi lại là
 * được. 404/403 thì không thử lại: đó là link chết thật.
 */
async function settledStatus(url: string): Promise<number> {
  let status = await headStatus(url);
  for (const seconds of [5, 20, 60]) {
    if (status !== 0 && status < 500) break;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    status = await headStatus(url);
    console.warn(`  thử lại sau ${seconds}s → ${status || "timeout"}  ${url}`);
  }
  return status;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

function extractImageUrls(html: string, pageUrl: string): string[] {
  const urls = new Set<string>();
  const metaRe =
    /<meta[^>]+(?:property|name)="(?:og:image|twitter:image)"[^>]+content="([^"]+)"/g;
  for (const m of html.matchAll(metaRe)) urls.add(m[1]);
  const imgRe = /<img[^>]+src="([^"]+)"/g;
  for (const m of html.matchAll(imgRe)) {
    const raw = m[1];
    if (raw.startsWith("data:")) continue;
    try {
      urls.add(new URL(raw, pageUrl).toString());
    } catch {
      /* URL tương đối hỏng — bỏ qua, trang tự nó đã là lỗi khác */
    }
  }
  return [...urls];
}

async function main() {
  const baseArg = process.argv.find((a) => a.startsWith("--base="));
  const base = (baseArg?.split("=")[1] ?? "https://sciencepedia.vn").replace(/\/+$/, "");
  const strict = process.argv.includes("--strict");

  const found = new Map<string, Found>();
  const add = (url: string, from: string) => {
    const entry = found.get(url) ?? { url, from: [] };
    if (!entry.from.includes(from)) entry.from.push(from);
    found.set(url, entry);
  };

  // 1) Ảnh khai trong cấu hình thẻ ở mã nguồn (không cần mạng):
  //    TOOL_CARDS nối registry SITE_TOOLS với thẻ CARDS — đủ 13 công
  //    cụ (bản cũ đọc EXPLORE_TOOLS nên sót ba mô hình quy mô vũ trụ;
  //    danh sách đó đã xoá ở P1-2).
  for (const tool of TOOL_CARDS) {
    // Ảnh thẻ trong `public/explore/` khai dạng "/explore/…": ghép với site đang rà.
    add(new URL(tool.image, `${base}/`).toString(), `config:${tool.href}`);
  }

  // 2) Sitemap của site đang chạy → từng trang → og:image + <img>
  const sitemap = await fetchText(`${base}/sitemap.xml`);
  if (!sitemap) {
    console.error(`Không đọc được ${base}/sitemap.xml — kiểm tra lại --base.`);
    process.exitCode = 1;
    return;
  }
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  console.log(`Sitemap: ${pages.length} trang. Đang trích URL ảnh…`);
  await mapLimit(pages, PAGE_CONCURRENCY, async (pageUrl) => {
    const html = await fetchText(pageUrl);
    if (!html) {
      console.warn(`  ! không tải được trang ${pageUrl}`);
      return;
    }
    for (const url of extractImageUrls(html, pageUrl)) add(url, pageUrl);
  });

  const urls = [...found.values()];
  console.log(`Tổng ${urls.length} URL ảnh duy nhất. Đang HEAD từng URL…`);
  const results = await mapLimit(urls, CHECK_CONCURRENCY, async (entry) => ({
    entry,
    status: await settledStatus(entry.url),
  }));

  // 206 = GET có Range ở nhánh dự phòng trả về một phần nội dung — link
  // sống, chỉ là HEAD bị từ chối. Đừng báo động giả vì nó.
  const alive = (s: number) => s === 200 || s === 206;
  const dead = results.filter((r) => !alive(r.status));
  const noVariant = results.filter(
    (r) => alive(r.status) && assetKey(r.entry.url) && !assetSrcSet(r.entry.url),
  );

  for (const r of dead) {
    console.error(
      `CHẾT ${r.status || "timeout"}  ${r.entry.url}  ← ${r.entry.from.slice(0, 3).join(", ")}`,
    );
  }
  for (const r of noVariant) {
    console.warn(
      `THIẾU BIẾN THỂ (phát nguyên bản)  ${r.entry.url}  ← ${r.entry.from.slice(0, 3).join(", ")}`,
    );
  }

  console.log(
    `\nKết quả: ${results.length} URL — ${dead.length} chết, ${noVariant.length} thiếu biến thể.`,
  );
  if (dead.length > 0 || (strict && noVariant.length > 0)) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
