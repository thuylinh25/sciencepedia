/**
 * Whitelist nhãn ngành của glossary (kiểm toán kiến trúc 2026-12-14, P2-2).
 *
 * Nhãn (`GlossaryTerm.category`) là chữ tự do theo ngành, cố ý KHÔNG phải
 * tham chiếu tới bảng Category (xem chú thích trong schema) — nhưng chữ
 * tự do không whitelist thì mỗi lần nhập tay là một biến thể mới
 * ("Vật lý" / "Vat ly" / "Physics") và trang mục lục vỡ thành nhiều nhóm
 * cùng một ngành. Sáu nhãn dưới đây là đúng sáu nhãn đang có trong
 * `prisma/seed-data/glossary.json` (75 mục, đo 2026-12-14); thêm nhãn
 * mới là quyết định biên tập: sửa danh sách này + test sẽ bắt mọi nơi
 * còn lại (form admin, seed, validation) đi theo.
 */

export const GLOSSARY_LABELS = [
  "Thiên văn học",
  "Vật lý",
  "Vật lý hạt nhân",
  "Sinh học",
  "Y học",
  "Khoa học Trái Đất",
] as const;

export type GlossaryLabel = (typeof GLOSSARY_LABELS)[number];

export function isGlossaryLabel(
  value: string | null | undefined,
): value is GlossaryLabel {
  return (GLOSSARY_LABELS as readonly string[]).includes(value ?? "");
}
