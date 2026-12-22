/**
 * Ảnh minh họa cố định cho thẻ lĩnh vực "Duyệt theo lĩnh vực" — Linh gửi
 * bộ panel minh họa 22/12/2026, cắt riêng phần mô hình, bỏ chữ/nút của
 * panel. Ưu tiên trên `Category.coverImage` trong cơ sở dữ liệu để ảnh
 * lĩnh vực ổn định và đúng bộ nhận diện; lĩnh vực không có trong bảng
 * (Sức khoẻ, Công nghệ và Kỹ thuật) giữ đường cũ.
 */
export const FIELD_COVERS: Record<string, string> = {
  "vu-tru": "/fields/vu-tru-v1.jpg",
  "sinh-hoc": "/fields/sinh-hoc-v1.jpg",
  "hoa-hoc": "/fields/hoa-hoc-v1.jpg",
  "vat-ly": "/fields/vat-ly-v1.jpg",
  "trai-dat-va-khi-hau": "/fields/trai-dat-v1.jpg",
};
