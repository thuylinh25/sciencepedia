import { permanentRedirect } from "next/navigation";

/**
 * IA-10 (audit UX 2026-12-15): trang Tế bào động vật đã chuyển vào cây
 * route Thế giới vi mô (`/micro-world/animal-cell`) để URL/breadcrumb/
 * registry nhất quán với 31 mô hình còn lại. URL cũ giữ redirect vĩnh
 * viễn (308) sang địa chỉ mới — link đã chia sẻ và thứ hạng tìm kiếm
 * không đứt; canonical của trang mới tự trỏ về chính nó.
 */
export default async function AnimalCellRedirect({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  permanentRedirect(`/${locale}/micro-world/animal-cell`);
}
