import { CARDS } from "./explore-cards";
import { absoluteUrl } from "./utils";
import {
  MICRO_GROUPS,
  MICRO_MODELS,
  microModelsInGroup,
  type MicroGroup,
  type MicroModel,
} from "./micro-world";
import {
  SITE_TOOLS,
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
 * Trang `/tools` từng là danh sách công cụ THỨ BA của site sau lưới trang
 * chủ và trang `/models` (đã gộp vào đây, P1-2), và lịch sử của hai danh
 * sách kia là bài học: hễ một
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
   * cùng một công cụ là hai bản sẽ lệch nhau.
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

/**
 * Hai chế độ xem của mục lục công cụ duy nhất `/tools` (kiểm toán kiến
 * trúc 2026-12-14, P1-2 — gộp trang `/models` cũ vào đây):
 *
 * - `tools` (mặc định, `/tools`): công cụ nhóm theo lĩnh vực khoa học
 *   — `TOOL_GROUPS` ở trên.
 * - `models` (`/tools?view=models`, đích của 301 từ `/models`): Thư
 *   viện mô hình — thẻ ảnh của mọi công cụ (`TOOL_CARDS` dưới đây,
 *   nội dung cũ của `/models`) cộng mục lục mô hình Thế giới vi mô
 *   (`MICRO_MODEL_LIBRARY`, suy từ `MICRO_MODELS`).
 *
 * Giá trị lạ trong `?view=` rơi về `tools`: một tham số gõ sai không
 * được biến mục lục thành trang trống.
 */
export type ToolsView = "tools" | "models";

export function parseToolsView(value: string | string[] | undefined): ToolsView {
  return value === "models" ? "models" : "tools";
}

/**
 * Thẻ thư viện mô hình của một công cụ: registry `SITE_TOOLS` nối thẻ
 * trang chủ `CARDS` (ảnh nhận diện + màu + mô tả một dòng). Đây là
 * phép nối thay cho danh sách chép tay thứ ba `MODEL_STEPS` +
 * `EXPLORE_TOOLS` trong `lib/models.ts` (đã xoá ở P1-2): ảnh/màu/mô tả
 * chỉ còn một bản ở `CARDS`, thành viên/thứ tự chỉ còn một bản ở
 * registry, và `tools-index.test.ts` khoá phủ đủ đúng một lần.
 */
export type ToolCardEntry = {
  href: SiteTool["href"];
  navKey: SiteTool["navKey"];
  icon: SiteTool["icon"];
  field: ToolFieldId;
  cardId: string;
  image: string;
  accent: string;
  /** Mô hình trên bậc thang kích thước vũ trụ (cờ trong registry). */
  scaleModel: boolean;
};

const cardByHref = new Map(
  CARDS.filter((card) => card.href !== undefined).map((card) => [
    card.href as string,
    card,
  ]),
);

export const TOOL_CARDS: ToolCardEntry[] = SITE_TOOLS.flatMap((tool) => {
  const card = cardByHref.get(tool.href);
  if (!card) return [];
  return [
    {
      ...tool,
      cardId: card.id,
      image: card.image,
      accent: card.accent,
      scaleModel: "scaleModel" in tool && tool.scaleModel === true,
    },
  ];
});

/** Ba mô hình bậc thang kích thước, thứ tự registry = nhỏ → lớn. */
export const SCALE_MODEL_CARDS: ToolCardEntry[] = TOOL_CARDS.filter(
  (tool) => tool.scaleModel,
);

/** Mọi công cụ còn lại của thư viện mô hình, thứ tự registry. */
export const OTHER_TOOL_CARDS: ToolCardEntry[] = TOOL_CARDS.filter(
  (tool) => !tool.scaleModel,
);

/**
 * Ảnh chia sẻ (og:image) của một trang công cụ: chính ảnh thẻ của nó
 * trong thư viện mô hình. Thiếu dòng này trang rơi về ảnh OG sinh từ
 * tiêu đề — một nền tối có chữ, nên bài fanpage dẫn link tới công cụ
 * hiện ra thẻ không có hình nào. (Trước P1-2 hàm này đọc danh sách
 * chép tay trong `lib/models.ts`; nay đọc `CARDS` qua `TOOL_CARDS`.)
 */
export function toolImage(href: string): string | undefined {
  const image = TOOL_CARDS.find((tool) => tool.href === href)?.image;
  // Ảnh bìa local trong public/ (Linh gửi, tên v2/v3 phá cache) cần URL
  // tuyệt đối cho og:image; ảnh R2 đã là https sẵn.
  return image?.startsWith("/") ? absoluteUrl(image) : image;
}

/**
 * Mục lục mô hình Thế giới vi mô cho chế độ xem Thư viện mô hình:
 * theo các nhóm chủ đề `MICRO_GROUPS` (như thư viện trên hub
 * `/micro-world` — `animal-cell` đứng đầu nhóm Bào quan), thành viên
 * và thứ tự do registry mô hình chốt. Không danh sách riêng nào ở
 * đây — thêm mô hình vào `MICRO_MODELS` (kèm nhóm) là nó tự có mặt,
 * và test khoá mọi mô hình xuất hiện đúng một lần.
 */
export type MicroLibrarySection = {
  group: MicroGroup;
  models: MicroModel[];
};

export const MICRO_MODEL_LIBRARY: MicroLibrarySection[] = MICRO_GROUPS.map(
  (group) => ({
    group,
    models: microModelsInGroup(group),
  }),
);

/** Số mô hình vi mô đang mở thật — con số in trên thư viện mô hình. */
export const LIVE_MICRO_MODEL_COUNT = MICRO_MODELS.filter(
  (model) => model.status === "live" && model.href,
).length;
