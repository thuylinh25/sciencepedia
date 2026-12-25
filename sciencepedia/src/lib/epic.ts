import { assetUrl } from "@/lib/asset";

/**
 * Ảnh EPIC của /earth-live: nguồn gốc là NASA, bản phát chính là bản chép trên
 * R2 do `scripts/mirror-epic.ts` làm (workflow `mirror-epic.yml`).
 *
 * Máy chủ NASA mất 1–5 giây cho danh sách rồi 2–8 giây cho mỗi ảnh (đo
 * 2026-12-25). Trang hỏi R2 trước; bản kê vắng hoặc quá cũ thì quay về NASA,
 * nên tác vụ chép hỏng chỉ làm trang chậm đi chứ không làm trang trống.
 */

export const EPIC_ORIGIN = "https://epic.gsfc.nasa.gov";
export const EPIC_LIST_URL = `${EPIC_ORIGIN}/api/natural`;

export const EPIC_PREFIX = "earth-live/";
export const EPIC_MANIFEST_KEY = `${EPIC_PREFIX}latest.json`;
export const EPIC_MANIFEST_URL = assetUrl(EPIC_MANIFEST_KEY);

/** Tác vụ chạy hai lần mỗi ngày; quá hai ngày không thấy nó thì coi là hỏng. */
export const EPIC_MANIFEST_MAX_AGE_MS = 48 * 60 * 60 * 1000;

export type EpicImage = {
  identifier: string;
  caption: string;
  image: string;
  /** Dạng "YYYY-MM-DD HH:MM:SS", giờ UTC */
  date: string;
  /** Số bản xử lý của NASA; xử lý lại thì số này đổi. */
  version?: string;
  /** Khoá trong bucket R2. Vắng nghĩa là lấy thẳng từ NASA. */
  key?: string;
  /** Ảnh lót nhúng sẵn (data URL), chỉ khung đầu có. */
  thumb?: string;
};

export type EpicManifest = {
  /** Lần cuối tác vụ chạy trọn — không phải ngày chụp. */
  checkedAt: string;
  images: EpicImage[];
};

const THUMB_PREFIX = "data:image/webp;base64,";

export function isEpicImage(value: unknown): value is EpicImage {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.identifier === "string" &&
    typeof r.image === "string" &&
    /^\w+$/.test(r.image) &&
    typeof r.date === "string" &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(r.date) &&
    (r.version === undefined || (typeof r.version === "string" && /^\w+$/.test(r.version))) &&
    (r.key === undefined || (typeof r.key === "string" && r.key.startsWith(EPIC_PREFIX))) &&
    (r.thumb === undefined || (typeof r.thumb === "string" && r.thumb.startsWith(THUMB_PREFIX)))
  );
}

/** Ảnh trong bản kê, hoặc null khi bản kê sai dạng, rỗng hay quá cũ. */
export function readManifest(value: unknown, now: number): EpicImage[] | null {
  if (typeof value !== "object" || value === null) return null;
  const { checkedAt, images } = value as Record<string, unknown>;
  const checked = typeof checkedAt === "string" ? Date.parse(checkedAt) : NaN;
  if (!(now - checked <= EPIC_MANIFEST_MAX_AGE_MS)) return null;
  if (!Array.isArray(images) || images.length === 0 || !images.every(isEpicImage)) return null;
  return images;
}

/** Chỉ giữ ảnh của ngày mới nhất, xếp theo giờ chụp. */
export function latestDayOnly(images: EpicImage[]): EpicImage[] {
  if (images.length === 0) return [];
  const newest = images.map((item) => item.date.split(" ")[0]).reduce((a, b) => (a > b ? a : b));
  return images
    .filter((item) => item.date.startsWith(newest))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Khoá trên R2. Mang số bản xử lý để tệp đệm `immutable` một năm không bao giờ
 * bị ghi đè: NASA xử lý lại ảnh thì thành khoá mới.
 */
export function mirrorKey(image: EpicImage): string {
  return `${EPIC_PREFIX}${image.image}-v${image.version ?? "0"}.webp`;
}

/**
 * URL ảnh trên máy chủ NASA. Kho xếp theo ngày chụp, và ngày đó phải tách từ
 * chính trường `date` — ảnh mới nhất thường là của vài hôm trước.
 *
 * Dùng `jpg` (1080 px) chứ không `png` (2048 px): 13 ảnh png là hàng chục MB,
 * còn khung hiển thị rộng nhất chỉ 500 px.
 */
export function nasaImageUrl(image: EpicImage, variant: "jpg" | "thumbs" = "jpg"): string {
  const [year, month, day] = image.date.split(" ")[0].split("-");
  return `${EPIC_ORIGIN}/archive/natural/${year}/${month}/${day}/${variant}/${image.image}.jpg`;
}

export function epicImageUrl(image: EpicImage): string {
  return image.key ? assetUrl(image.key) : nasaImageUrl(image);
}

export function epicThumbUrl(image: EpicImage): string {
  return image.thumb ?? nasaImageUrl(image, "thumbs");
}
