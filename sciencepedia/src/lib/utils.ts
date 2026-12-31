import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

import { ASSET_BASE_URL, LEGACY_ASSET_BASE_URL } from "@/lib/asset";

/**
 * Cỡ chữ riêng khai ở `@theme` trong globals.css (`--text-*`).
 *
 * tailwind-merge chỉ biết cỡ mặc định (`text-sm`…). Tên lạ như `text-chrome`
 * bị nó đọc là MÀU, nên `cn("text-chrome", "text-foreground")` xoá mất cỡ chữ
 * mà không báo gì: nhãn thanh tab dưới đáy từng hiện 16px thay vì 11px và bị
 * cắt chân chữ. Thêm token `--text-*` mới thì thêm ở đây (có test khoá).
 */
export const CUSTOM_TEXT_SIZES = [
  "meta",
  "label",
  "value",
  "panel",
  "chrome",
  "chrome-label",
  "chrome-panel",
  "chrome-icon",
  "chrome-title",
  "chrome-value",
] as const;

const twMerge = extendTailwindMerge({
  extend: { theme: { text: [...CUSTOM_TEXT_SIZES] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Bỏ dấu tiếng Việt.
 *
 * PHẢI khớp với hàm `sciencepedia_unaccent` trong migration
 * 20260901120000_article_search_vector — cột tsvector được sinh bằng hàm SQL đó,
 * nên nếu hai bên bỏ dấu khác nhau thì truy vấn sẽ không khớp được index.
 */
export function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

/**
 * Cú pháp thuật ngữ `[[khoá]]` / `[[khoá|nhãn]]` — xem `@/lib/glossary`.
 * Nằm ở đây chứ không ở glossary.ts vì glossary.ts import `slugify` từ file này;
 * đặt ngược lại là import vòng.
 */
export const GLOSSARY_PATTERN =
  /\[\[([^\[\]|\n]{1,80})(?:\|([^\[\]\n]{1,80}))?\]\]/g;

/**
 * Bỏ cú pháp thuật ngữ, giữ đúng chữ người đọc nhìn thấy.
 *
 * Mọi chỗ dùng Markdown thô ngoài `ArticleContent` phải đi qua đây: chỉ mục
 * tìm kiếm (không thì snippet hiện `[[`), mục lục (không thì id heading lệch
 * với id mà `ArticleContent` gắn), ngữ cảnh gửi cho AI.
 */
export function stripGlossaryMarkup(markdown: string): string {
  return markdown.replace(GLOSSARY_PATTERN, (whole, key: string, label?: string) =>
    (label ?? key).trim() || whole,
  );
}

/**
 * Gỡ cú pháp Markdown NỘI DÒNG để in tóm tắt ở dạng chữ thuần.
 *
 * Trường `summary`/`summaryEn` được nhập (và sinh) dưới dạng Markdown nhẹ —
 * `**đậm**`, `*nghiêng*`, `` `mã` ``, `[nhãn](url)` — nhưng mọi nơi hiển thị
 * tóm tắt lại in nó như chữ thuần: thẻ bài, đoạn mở đầu trang bài, meta
 * description, JSON-LD, snippet tìm kiếm. Vì thế dấu `**`/`*`/`[` lọt nguyên ra
 * màn hình (đo 2026-12: 13 bài vi + 5 bài en còn dấu trong summary).
 *
 * Gỡ khi render thay vì sửa CSDL: tự phủ cả tóm tắt sinh về sau và không phải
 * ghi vào production. Chỉ đụng cú pháp nội dòng — tóm tắt là một đoạn văn, không
 * có khối hay xuống dòng.
 */
export function stripInlineMarkdown(input: string): string {
  return input
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // ảnh ![alt](url) -> alt (trước link)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // link [nhãn](url) -> nhãn
    .replace(/\*\*([^*]+)\*\*/g, "$1") // **đậm**
    .replace(/__([^_]+)__/g, "$1") // __đậm__
    .replace(/\*([^*\n]+)\*/g, "$1") // *nghiêng*
    .replace(/`([^`]+)`/g, "$1") // `mã`
    .replace(/\\([\\`*_{}[\]()#+\-.!~])/g, "$1"); // ký tự thoát \* -> *
}

/**
 * Tóm tắt bài ở dạng chữ thuần: bỏ cú pháp thuật ngữ `[[...]]` rồi gỡ Markdown
 * nội dòng. Dùng ở MỌI chỗ in `summary`/`summaryEn` như văn bản thuần.
 */
export function plainSummary(input: string): string {
  return stripInlineMarkdown(stripGlossaryMarkup(input));
}

/** Chuyển tiếng Việt có dấu thành slug an toàn cho URL. */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Ước lượng thời gian đọc (phút) — 200 từ/phút, tối thiểu 1. */
export function readingTime(markdown: string): number {
  const words = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~\-[\]()!]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Cắt chuỗi theo ranh giới từ. */
export function truncate(text: string, max = 160): string {
  if (text.length <= max) return text;
  return text.slice(0, text.lastIndexOf(" ", max)).trimEnd() + "…";
}

export function formatNumber(n: number, locale = "vi"): string {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    notation: n >= 10_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(n);
}

/**
 * Số ĐO, luôn viết đủ chữ số và có dấu phân nhóm.
 *
 * Khác `formatNumber` ở chỗ KHÔNG rút gọn. Hàm kia đổi sang ký hiệu
 * ngắn từ 10.000 trở lên, nên đường kính Sao Thổ in ra "12,1 N km" và đường
 * kính Mặt Trời thành "1,4 Tr km" — hai dạng khác nhau đứng cạnh "4.879 km"
 * của Sao Thuỷ trong cùng một lưới, và người đọc phổ thông phải giải mã "N"
 * trước khi so được hai con số.
 *
 * Rút gọn đúng chỗ của nó ở lượt đọc, lượt xem — nơi con số chỉ cần cho một
 * cảm giác về độ lớn. Số đo vật lý thì ngược lại: chúng tồn tại để so sánh.
 */
export function formatMeasure(n: number, locale = "vi"): string {
  return new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * Múi giờ của trang. Máy dựng và Worker chạy UTC: không ghim múi giờ thì bài
 * đăng từ 0 đến 7 giờ sáng ở Việt Nam hiện lùi một ngày, và "bài hôm nay" đổi
 * lúc 7 giờ sáng.
 */
export const SITE_TIME_ZONE = "Asia/Ho_Chi_Minh";

export function formatDate(date: Date | string, locale = "vi"): string {
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: SITE_TIME_ZONE,
  }).format(new Date(date));
}

/**
 * Bộ khử trùng id heading (CONT-03, audit UX 2026-12-15): hai mục cùng
 * tên ("Ví dụ" hai lần) trước đây sinh hai id giống hệt — HTML không hợp
 * lệ và link mục lục/scroll-spy luôn về mục đầu. Lần xuất hiện thứ hai
 * trở đi mang hậu tố `-2`, `-3`… theo thứ tự tài liệu. Cả `extractHeadings`
 * (mục lục) lẫn `ArticleContent` (render) phải dùng CHUNG quy ước này và
 * đếm cùng một dãy heading thì id hai phía mới khớp.
 */
export function createHeadingIdDeduper() {
  const seen = new Map<string, number>();
  return (baseId: string) => {
    const count = (seen.get(baseId) ?? 0) + 1;
    seen.set(baseId, count);
    return count === 1 ? baseId : `${baseId}-${count}`;
  };
}

/** Trích các heading h2/h3 từ Markdown để dựng mục lục. */
export function extractHeadings(markdown: string) {
  const lines = markdown.split("\n");
  const headings: { id: string; text: string; level: 2 | 3 }[] = [];
  const dedupeId = createHeadingIdDeduper();
  let inCodeBlock = false;

  for (const line of lines) {
    if (line.trimStart().startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    /* Đếm cả h1 trong dãy khử trùng (dù không vào mục lục): ArticleContent
       hạ h1 xuống h2 và gắn id cho nó, nên bỏ qua ở đây thì một h1 trùng
       tên h2 phía sau sẽ lệch hậu tố giữa mục lục và trang. */
    const match = /^(#{1,3})\s+(.*)$/.exec(line);
    if (!match) continue;
    const text = stripGlossaryMarkup(match[2])
      // Tiêu đề có link: giữ nhãn, bỏ URL. Nếu không bỏ, id tính ở đây sẽ khác
      // id mà ArticleContent gắn vào thẻ <h2>, và link mục lục trỏ vào hư không.
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "")
      .trim();
    const id = dedupeId(slugify(text));
    if (match[1].length === 1) continue;
    headings.push({
      id,
      text,
      level: match[1].length as 2 | 3,
    });
  }
  return headings;
}

/**
 * Các host ảnh được phép. Phải khớp với `images.remotePatterns` trong
 * next.config.ts — nếu lệch, next/image sẽ ném lỗi lúc chạy thay vì lúc lưu.
 *
 * Host R2 đọc từ chính biến mà `src/lib/asset.ts` dùng, không viết cứng: đổi
 * sang tên miền riêng thì cả ba chỗ (asset.ts, next.config.ts, đây) đi theo
 * cùng một giá trị. Bỏ sót chỗ này thì biểu mẫu quản trị từ chối đúng những
 * ảnh mà trang đang hiển thị bình thường.
 */
const ASSET_HOSTS = [ASSET_BASE_URL, LEGACY_ASSET_BASE_URL].map((url) => new URL(url).hostname);

const ALLOWED_IMAGE_HOSTS = [
  ...ASSET_HOSTS.map((host) => new RegExp(`^${host.replace(/\./g, "\.")}$`)),
  /\.supabase\.co$/,
  /\.supabase\.in$/,
  /^images\.unsplash\.com$/,
  /*
   * CDN của Unsplash+ (gói trả phí). Ảnh ở đây KHÔNG suy ra được tác giả —
   * id trong URL CDN không tra được, nên ghi công phải điền tay; xem
   * `src/lib/unsplash.ts`.
   *
   * Giấy phép Unsplash+ khác giấy phép Unsplash miễn phí và gắn với tài
   * khoản đăng ký. Host này mở theo yêu cầu của biên tập viên: trách nhiệm
   * kiểm giấy phép nằm ở người dán URL, không ở lớp kiểm này.
   */
  /^plus\.unsplash\.com$/,
  /*
   * TRANG ảnh Unsplash, không phải tệp ảnh.
   *
   * Biên tập viên dán URL này để `intakeCover` hỏi API lấy tên tác giả — thứ
   * không suy được từ URL CDN. Nó không bao giờ nằm lại trong CSDL: lượt lưu
   * thay nó bằng URL trên R2, hoặc bỏ trống bìa nếu tra hụt.
   */
  /^(www\.)?unsplash\.com$/,
  /^science\.nasa\.gov$/,
  /*
   * Hai host ảnh của Wikimedia. `upload` là host cũ; từ 2025 Commons trả
   * URL thu nhỏ trên `thumb`, nên biên tập viên chép địa chỉ ảnh từ
   * Wikipedia sẽ dán vào host này. Thiếu nó thì form từ chối một URL hợp lệ.
   */
  /^(upload|thumb)\.wikimedia\.org$/,
];

export function isAllowedImageUrl(url: string): boolean {
  if (!url) return true; // để trống là hợp lệ
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "https:") return false;
    return ALLOWED_IMAGE_HOSTS.some((pattern) => pattern.test(hostname));
  } catch {
    return false;
  }
}

/**
 * Địa chỉ chính thức từ 2026-12-21. `NEXT_PUBLIC_SITE_URL` bị chốt lúc
 * BUILD (Next inline biến NEXT_PUBLIC_*), mà biến build trên Cloudflare
 * Workers Builds từng trỏ bản Vercel — canonical/sitemap/OG trên
 * sciencepedia.vn vì thế vẫn khai host vercel.app. Host triển khai tạm
 * (vercel.app, workers.dev) không bao giờ là địa chỉ chính thức nữa nên
 * quy về tên miền thật ngay trong mã, không phụ thuộc biến build; biến
 * môi trường chỉ còn quyết định ở local/preview có host riêng.
 */
export const CANONICAL_SITE_URL = "https://sciencepedia.vn";

export function siteBaseUrl(
  configured: string | undefined = process.env.NEXT_PUBLIC_SITE_URL,
): string {
  if (!configured) return "http://localhost:3000";
  try {
    const { hostname } = new URL(configured);
    if (hostname.endsWith(".vercel.app") || hostname.endsWith(".workers.dev")) {
      return CANONICAL_SITE_URL;
    }
  } catch {
    return "http://localhost:3000";
  }
  return configured;
}

export const absoluteUrl = (path = "") =>
  new URL(path, siteBaseUrl()).toString();
