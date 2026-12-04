import data from "./organelles.json";

/**
 * Dữ liệu bào quan của trang Tế bào động vật 3D.
 *
 * `id` của mỗi mục là tên node trong `animal-cell.glb` (R2:
 * `models/animal-cell.glb`) — cảnh 3D dùng nó để biết mesh nào thuộc bào
 * quan nào khi người dùng bấm. Đổi tên node trong file mô hình mà không sửa
 * ở đây (hoặc ngược lại) thì thao tác chọn/highlight lặng lẽ mất tác dụng.
 *
 * Mọi con số trong `organelles.json` đều mang `source` của chính nó. Nguồn
 * chính là OpenStax Biology 2e chương 4 (CC BY 4.0). Không thêm số liệu
 * chưa kiểm chứng vào file đó.
 */
export type Localized = { vi: string; en: string };

export type Organelle = {
  id: string;
  /** Màu nhấn: chấm màu trong danh sách + màu phát sáng khi highlight */
  color: string;
  name: Localized;
  function: Localized;
  size: Localized;
  fact: Localized;
  source: string;
  /** Slug bài Sciencepedia liên quan — trang lọc qua bản đã xuất bản */
  articles: string[];
};

export const ORGANELLES: Organelle[] = (data as { organelles: Organelle[] })
  .organelles;

export const ORGANELLE_IDS = ORGANELLES.map((o) => o.id);

export function organelleById(id: string): Organelle | undefined {
  return ORGANELLES.find((o) => o.id === id);
}

/** Mọi slug ứng viên, để trang lọc một lượt qua `getPublishedArticleTitles`. */
export const ORGANELLE_ARTICLE_SLUGS = [
  ...new Set(ORGANELLES.flatMap((o) => o.articles)),
];

/** Bài đã kiểm là PUBLISHED, trang truyền xuống client. */
export type OrganelleArticle = { slug: string; title: string };
