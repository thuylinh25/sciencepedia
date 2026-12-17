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
   * kháng nguyên của lympho). Phần tương ứng vẫn khai trong `parts`
   * để có chip + mô tả; ghi chú trung thực nằm ở presentationNote.
   */
  surfaceMarkers?: {
    hostPartId: string;
    partId: string;
    count?: number;
    color?: string;
  };
  /**
   * Ghi chú trình bày trung thực, song ngữ: mô hình gốc đã bị thay
   * đổi thế nào (tô lại màu, giảm lưới, cắt lớp) hoặc trang trình bày
   * nó ra sao (gom phần, đóng băng khoảnh khắc, màu minh hoạ, cấu trúc
   * PDB nào). Mọi mô hình đều phải có — khoá bằng cell-types.test.ts
   * (kiểm toán P2-3: 12 mô hình cuối bổ sung 2026-12-14).
   */
  presentationNote?: Localized;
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
