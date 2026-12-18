import data from "./cell-types.json";
import type { Localized } from "./organelles";

/**
 * Các loại tế bào người thật của hub Thế giới vi mô.
 *
 * `id` khớp với slug trong URL (`/micro-world/<id>`), tên file mô hình trên
 * R2 (`models/<id>.glb`) và mục trong `MICRO_MODELS`. `parts[].id` là tên
 * node trong GLB đã xử lý — đổi tên node mà không sửa ở đây (hoặc ngược
 * lại) thì thao tác bấm chọn phần sẽ lặng lẽ mất tác dụng.
 *
 * Mọi số liệu đều có `source` đi kèm (theo từng fact). Mô hình: phần lớn
 * từ Sketchfab (CC BY); tế bào trứng là mô hình xúc giác của Tactiles
 * (CC BY-SA 4.0) — giấy phép chính xác theo từng mô hình nằm trong
 * `credit` và hiển thị dưới khung 3D.
 */
export type CellPart = {
  /** Tên node trong GLB đã xử lý — hoặc id phần trình bày do trang bổ
   *  sung (vd thụ thể lympho, xem `surfaceMarkers`). */
  id: string;
  name: Localized;
  note: Localized;
  /** Màu chấm chip + highlight riêng của phần; mặc định accent của loại. */
  color?: string;
};

export type CellFact = {
  text: Localized;
  source: string;
};

export type CellType = {
  id: string;
  /** Khóa đối tượng trên R2, vd "models/red-blood-cell.glb" */
  model: string;
  accent: string;
  name: Localized;
  tagline: Localized;
  where: Localized;
  size: Localized;
  role: Localized;
  facts: CellFact[];
  parts: CellPart[];
  /**
   * Dấu trình bày gieo lên bề mặt một phần của mô hình gốc (thụ thể
   * của lympho B/T/NK). JSON chỉ khai phần chủ; các nhóm dấu + phần
   * chọn được tương ứng khai ở `lymphocyte-modes.ts`, viewer ghép
   * lại.
   */
  surfaceMarkers?: {
    hostPartId: string;
  };
  /**
   * Khung cuối panel chỉ còn dòng ghi công từ `credit` dưới đây —
   * chủ trang quyết 2026-12-18 bỏ ghi chú trình bày dài ở mọi mô
   * hình (như nơron PR #469); khoá bằng cell-types.test.ts.
   */
  credit: {
    author: string;
    title: string;
    license: string;
    url: string;
  };
};

export const CELL_TYPES: CellType[] = (data as { types: CellType[] }).types;

export const CELL_TYPE_IDS = CELL_TYPES.map((t) => t.id);

export function cellTypeById(id: string): CellType | undefined {
  return CELL_TYPES.find((t) => t.id === id);
}
