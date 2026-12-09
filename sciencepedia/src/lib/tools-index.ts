import { CARDS, WORLD_ORDER, type WorldId } from "./explore-cards";
import { SITE_TOOLS } from "./site-tools";

type SiteTool = (typeof SITE_TOOLS)[number];

/**
 * Mục lục công cụ nhóm theo thế giới — dữ liệu cho trang `/tools` (tab
 * Công cụ của thanh tab dưới đáy, kiểm toán UX di động 2026-12-09,
 * Medium #1 / §13.3).
 *
 * ## Vì sao module này tồn tại
 *
 * Trang `/tools` là danh sách công cụ THỨ BA của site sau lưới trang chủ
 * và trang `/models`, và lịch sử của hai danh sách kia là bài học: hễ một
 * danh sách công cụ được chép tay đứng ngoài registry `SITE_TOOLS` thì nó
 * lệch lặng lẽ ngay lần thêm công cụ tiếp theo (Phòng phản ứng lên sóng
 * mà trang chủ không có — xem ghi chú ở `explore-cards.ts`). Nên module
 * này KHÔNG chứa danh sách riêng nào cả: nó chỉ nối hai nguồn đã có —
 * `SITE_TOOLS` (công cụ nào tồn tại, tên khoá dịch nào, icon nào) và
 * `CARDS` của trang chủ (công cụ ấy thuộc thế giới nào, thẻ nào mang mô
 * tả của nó) — rồi `tools-index.test.ts` khoá bất biến: mọi href trong
 * `SITE_TOOLS` phải xuất hiện ĐÚNG MỘT LẦN trong các nhóm dưới đây.
 * Thêm công cụ vào registry mà quên khai thế giới cho nó ở `CARDS` là
 * test đỏ, không phải một trang mục lục thiếu lặng lẽ.
 */

/** Thứ tự nhóm trên trang `/tools`, theo mockup đã duyệt (khung B):
 * vũ trụ → vi mô → con người & Trái Đất. Khác `WORLD_ORDER` của trang
 * chủ (vi mô trước) vì mockup của tab Công cụ chốt thứ tự này. */
export const TOOL_WORLD_ORDER: WorldId[] = ["cosmos", "micro", "earth"];

export type ToolIndexEntry = SiteTool & {
  world: WorldId;
  /**
   * Id thẻ trang chủ mang mô tả một dòng của công cụ này
   * (`explore.cards.<cardId>.body` trong tệp ngôn ngữ). Trang `/tools`
   * dùng lại ĐÚNG mô tả ấy thay vì viết bản thứ hai: hai bản mô tả cho
   * cùng một công cụ là hai bản sẽ lệch nhau (cùng lý do trang `/models`
   * dùng lại mô tả của trang đích — xem ghi chú ở `models/page.tsx`).
   */
  cardId: string;
};

export type ToolWorldGroup = {
  world: WorldId;
  tools: ToolIndexEntry[];
};

const cardByHref = new Map(
  CARDS.filter((card) => card.href !== undefined).map((card) => [
    card.href as string,
    card,
  ]),
);

const toolByHref = new Map<string, SiteTool>(
  SITE_TOOLS.map((tool) => [tool.href, tool]),
);

/**
 * Các nhóm công cụ của trang `/tools`. Thứ tự công cụ TRONG mỗi nhóm đi
 * theo `WORLD_ORDER` — thứ tự giới thiệu mà trang chủ đã chốt cho thế
 * giới đó — để hai lối vào cùng một thế giới đọc giống nhau. Công cụ có
 * trong registry nhưng không có thẻ/thế giới ở `CARDS` thì KHÔNG xuất
 * hiện ở đây; đó là cố ý: `tools-index.test.ts` bắt trường hợp ấy thành
 * test đỏ thay vì để trang render thiếu.
 */
export const TOOL_GROUPS: ToolWorldGroup[] = TOOL_WORLD_ORDER.map(
  (world) => ({
    world,
    tools: WORLD_ORDER[world].flatMap((cardId) => {
      const card = CARDS.find((candidate) => candidate.id === cardId);
      if (!card?.href) return [];
      const tool = toolByHref.get(card.href);
      if (!tool || cardByHref.get(card.href)?.world !== world) return [];
      return [{ ...tool, world, cardId }];
    }),
  }),
);
