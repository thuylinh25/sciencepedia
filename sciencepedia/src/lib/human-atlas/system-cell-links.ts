import type { SystemId } from "./anatomy";
import { isBrowsableSystem } from "./systems";
import { microModelById, type MicroModel } from "@/lib/micro-world";

/**
 * Hệ cơ quan → mô hình tế bào ở hub "Thế giới vi mô": cầu NỐI XUỐNG của
 * chuỗi thang bậc (kiểm toán UX di động 2026-12-09, §3: "Organ → Body
 * Systems ✅ Inside Atlas only… Zero links back down — the Atlas never
 * points to cells"; Major #1).
 *
 * ## Quy tắc: chỉ nối khi mô hình đích có thật và đúng về giải phẫu
 *
 * Cùng quy tắc với `micro-world.ts` và `structure-links.ts`: một hệ chỉ
 * có mục ở đây khi hub vi mô có mô hình tế bào ĐÚNG là tế bào của hệ đó
 * (đối chiếu `SYSTEM_DESCRIPTIONS` — bản mô tả đã duyệt của chính Atlas).
 * Hệ không có mô hình tế bào trung thực thì KHÔNG có mục, và thẻ hệ của
 * nó không hiện hàng link nào — dựng link "có vẻ đúng" còn tệ hơn không
 * dựng. Các hệ cố ý để trống, và lý do:
 *
 * - `integumentary` (da): không có mô hình tế bào da; hệ này cũng không
 *   có thẻ ở trang giới thiệu.
 * - `connective` (mô liên kết): tế bào đặc trưng là nguyên bào sợi —
 *   hub không có mô hình đó.
 * - `arterial` / `venous`: tế bào định danh là nội mô và cơ trơn thành
 *   mạch — không có mô hình tế bào thành mạch. Hồng cầu chỉ là thứ máu
 *   CHỨA bên trong, không phải tế bào của thành mạch, nên không mượn
 *   sang đây.
 * - `respiratory`: không có mô hình tế bào phế nang/đường thở.
 * - `urinary`: không có mô hình tế bào thận/nephron.
 * - `endocrine`: không có mô hình tế bào tuyến nội tiết. Insulin ở hub
 *   là MÔ HÌNH PHÂN TỬ (dưới cấp tế bào), không phải tế bào tuyến tụy.
 *
 * Các mô hình ở hub cũng cố ý KHÔNG được nối từ hệ nào:
 *
 * - `egg-cell`: mô hình Atlas là cơ thể NAM (xem mô tả hệ `reproductive`
 *   đã duyệt) — nối tế bào trứng vào hệ sinh sản của mô hình nam là sai.
 * - `rod-cell`: tế bào que thuộc nhãn cầu — hệ cảm giác đã bị gỡ khỏi
 *   bề mặt Atlas (xem `REMOVED_SYSTEMS`), mô tả hệ thần kinh đã duyệt
 *   chỉ gồm não, tuỷ sống và dây thần kinh ngoại biên.
 * - `red-blood-cell` / `platelet`: Atlas không có "hệ máu" — hồng cầu
 *   và tiểu cầu là thành phần lưu thông của cả hệ tuần hoàn, không phải
 *   tế bào riêng của tim, động mạch hay tĩnh mạch.
 * - Các mô hình phân tử (`dna`, `hemoglobin`, `insulin`, `antibody`,
 *   `spike-protein`, `ribosome`, `atp-synthase`, `nucleosome`): dưới
 *   cấp tế bào, ngoài phạm vi của cầu nối hệ → tế bào này.
 * - `animal-cell`: tế bào động vật TỔNG QUÁT, không thuộc riêng hệ nào.
 *
 * Hai ghi chú trung thực đi kèm bảng nối:
 *
 * - `oligodendrocyte`: mô hình ở hub là tế bào TIỀN THÂN (OPC) của tế
 *   bào ít nhánh — trang mô hình tự khai báo điều đó trong phần mô tả;
 *   link ở đây dùng đúng tên đã đăng ký của mô hình, không hứa hẹn thêm.
 * - `smooth-muscle` nối vào `digestive`: lớp cơ trơn của thành ống tiêu
 *   hoá là nơi nó đẩy thức ăn đi (đúng mô tả đã đăng ký của mô hình);
 *   không nối trùng sang mạch máu dù cơ trơn cũng có ở thành mạch —
 *   một mô hình, một nhà chính, khỏi loang link.
 *
 * Test `system-cell-links.test.ts` khoá mọi id dưới đây vào registry
 * `MICRO_MODELS`: gỡ một mô hình khỏi hub là test đỏ, không để link mồ
 * côi trỏ vào 404.
 */
export const SYSTEM_CELL_MODELS: Partial<Record<SystemId, string[]>> = {
  // Não, tuỷ sống, dây thần kinh: nơron + hai tế bào đệm thần kinh trung ương.
  nervous: ["neuron", "astrocyte", "oligodendrocyte"],
  // Tế bào sống duy nhất của xương đặc.
  skeletal: ["osteocyte"],
  // Mô tả hệ đã duyệt chỉ nói về cơ xương (cơ vân).
  muscular: ["skeletal-muscle"],
  cardiac: ["cardiac-muscle"],
  digestive: ["smooth-muscle"],
  // Hệ bạch huyết là hệ miễn dịch của Atlas (mạch/hạch bạch huyết, tuyến
  // ức, lách — nơi bạch cầu cư trú và trưởng thành): mọi mô hình bạch cầu
  // ở hub đều thuộc về nó.
  lymphatic: [
    "lymphocyte",
    "white-blood-cell",
    "monocyte",
    "eosinophil",
    "basophil",
    "macrophage",
  ],
  // Mô hình là cơ thể nam: chỉ tinh trùng. Tế bào trứng KHÔNG nối (xem đầu tệp).
  reproductive: ["sperm"],
};

/**
 * Các mô hình tế bào của một hệ, theo đúng thứ tự khai báo. Mục nào
 * registry không còn giữ (đã gỡ, chưa live, mất href) bị lọc bỏ — bề mặt
 * thà thiếu link còn hơn link chết; test đi kèm mới là nơi bắt lỗi đó
 * thật to.
 */
export function cellModelsForSystem(id: SystemId): MicroModel[] {
  if (!isBrowsableSystem(id)) return [];
  return (SYSTEM_CELL_MODELS[id] ?? [])
    .map((modelId) => microModelById(modelId))
    .filter(
      (model): model is MicroModel =>
        model !== undefined && model.status === "live" && !!model.href,
    );
}
