import { CARDS } from "./explore-cards";
import {
  SITE_TOOLS_BY_FIELD,
  type SiteTool,
  type ToolFieldId,
} from "./site-tools";

/**
 * Mục lục công cụ nhóm theo LĨNH VỰC KHOA HỌC — dữ liệu cho trang
 * `/tools` (tab Công cụ của thanh tab dưới đáy, kiểm toán UX di động
 * 2026-12-09, Medium #1 / §13.3; chia nhóm theo lĩnh vực chốt
 * 2026-12-14).
 *
 * ## Vì sao module này tồn tại
 *
 * Trang `/tools` là danh sách công cụ THỨ BA của site sau lưới trang chủ
 * và trang `/models`, và lịch sử của hai danh sách kia là bài học: hễ một
 * danh sách công cụ được chép tay đứng ngoài registry `SITE_TOOLS` thì nó
 * lệch lặng lẽ ngay lần thêm công cụ tiếp theo (Phòng phản ứng lên sóng
 * mà trang chủ không có — xem ghi chú ở `explore-cards.ts`). Nên module
 * này KHÔNG chứa danh sách riêng nào cả: nó chỉ nối hai nguồn đã có —
 * `SITE_TOOLS_BY_FIELD` (công cụ nào tồn tại, thuộc lĩnh vực nào, thứ tự
 * nào) và `CARDS` của trang chủ (thẻ nào mang mô tả một dòng của công
 * cụ ấy) — rồi `tools-index.test.ts` khoá bất biến: mọi href trong
 * `SITE_TOOLS` phải xuất hiện ĐÚNG MỘT LẦN trong các nhóm dưới đây.
 *
 * ## Lĩnh vực thay cho thế giới (2026-12-14)
 *
 * Bản đầu trang này nhóm theo ba "thế giới" của hành trình trang chủ
 * (vũ trụ → vi mô → sự sống & Trái Đất). Chủ sản phẩm chốt đổi sang bốn
 * lĩnh vực khoa học — vũ trụ & thiên văn, Trái Đất, cơ thể & sự sống,
 * hoá học — cùng cách chia với menu "Công cụ" ở header, để người đến vì
 * hoá học thấy Bảng tuần hoàn và Phòng phản ứng đứng cạnh nhau thay vì
 * phải lọc qua sáu công cụ thiên văn. Lưới trang chủ KHÔNG đổi: nó vẫn
 * kể hành trình theo thế giới. Hai cách chia cùng tồn tại vì hai trang
 * làm hai việc khác nhau — trang chủ dẫn một hành trình, trang này là
 * mục lục tra cứu.
 */

export type ToolIndexEntry = SiteTool & {
  /**
   * Id thẻ trang chủ mang mô tả một dòng của công cụ này
   * (`explore.cards.<cardId>.body` trong tệp ngôn ngữ). Trang `/tools`
   * dùng lại ĐÚNG mô tả ấy thay vì viết bản thứ hai: hai bản mô tả cho
   * cùng một công cụ là hai bản sẽ lệch nhau (cùng lý do trang `/models`
   * dùng lại mô tả của trang đích — xem ghi chú ở `models/page.tsx`).
   */
  cardId: string;
};

export type ToolFieldGroup = {
  field: ToolFieldId;
  /** Khoá nhãn lĩnh vực trong namespace `nav` (`nav.fields.*`). */
  labelKey: string;
  tools: ToolIndexEntry[];
};

const cardIdByHref = new Map(
  CARDS.filter((card) => card.href !== undefined).map((card) => [
    card.href as string,
    card.id,
  ]),
);

/**
 * Các nhóm công cụ của trang `/tools`: thứ tự nhóm theo `TOOL_FIELDS`,
 * thứ tự công cụ trong nhóm theo registry — đúng thứ tự menu header
 * hiển thị, vì cả hai đọc cùng `SITE_TOOLS_BY_FIELD`. Công cụ có trong
 * registry nhưng không có thẻ ở `CARDS` thì KHÔNG xuất hiện ở đây; đó
 * là cố ý: `tools-index.test.ts` bắt trường hợp ấy thành test đỏ thay
 * vì để trang render thiếu mô tả lặng lẽ.
 */
export const TOOL_GROUPS: ToolFieldGroup[] = SITE_TOOLS_BY_FIELD.map(
  (group) => ({
    field: group.field,
    labelKey: group.labelKey,
    tools: group.tools.flatMap((tool) => {
      const cardId = cardIdByHref.get(tool.href);
      if (!cardId) return [];
      return [{ ...tool, cardId }];
    }),
  }),
);
