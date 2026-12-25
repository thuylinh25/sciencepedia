import {
  Aperture,
  Atom,
  Disc3,
  Earth,
  FlaskConical,
  Globe,
  Microscope,
  MoonStar,
  Mountain,
  Orbit,
  PersonStanding,
  Scaling,
  Shell,
  Telescope,
} from "lucide-react";

/**
 * Danh sách công cụ tương tác của site — một nguồn duy nhất.
 *
 * Trước đây mảng này nằm trong `site-footer.tsx` và dải số liệu kho đứng ngay
 * dưới nó, nên footer truyền thẳng `tools.length - 1` xuống. Từ khi dải số
 * liệu chuyển sang trang Hồ sơ, hai chỗ không còn đứng cạnh nhau nữa — và một
 * con số viết tay ở trang Hồ sơ sẽ lệch ngay lần thêm công cụ tiếp theo mà
 * không ai nhận ra, vì không có gì bắt hai nơi phải khớp.
 *
 * `navKey` là khoá dịch trong namespace `nav`; nhãn dựng ở nơi hiển thị chứ
 * không nằm ở đây, để module này không phải là client component.
 *
 * ## Lĩnh vực (`field`, chốt 2026-12-14)
 *
 * Mỗi công cụ thuộc ĐÚNG MỘT lĩnh vực khoa học. Trang `/tools` và menu
 * "Công cụ" (dropdown desktop + drawer mobile) nhóm theo lĩnh vực này —
 * thay cho cách nhóm theo ba "thế giới" hành trình mà trang `/tools`
 * dùng trước đó (lưới trang chủ vẫn giữ thế giới, không đổi; footer vẫn
 * giữ sáu mục tuyển chọn riêng). Thứ tự mảng dưới đây LÀ thứ tự hiển thị:
 * các khối lĩnh vực đứng theo `TOOL_FIELDS`, trong mỗi khối theo đúng
 * thứ tự chủ sản phẩm đã duyệt. Thêm công cụ mới = thêm một dòng vào
 * đúng khối lĩnh vực của nó, mọi nơi tự theo; `tools-index.test.ts`
 * khoá bất biến phủ đủ, không trùng.
 */

/** Lĩnh vực khoa học của một công cụ — xem `TOOL_FIELDS`. */
export type ToolFieldId = "astronomy" | "earth" | "life" | "chemistry";

/**
 * Bốn lĩnh vực, theo thứ tự hiển thị đã duyệt (2026-12-14): vũ trụ &
 * thiên văn → Trái Đất → cơ thể & sự sống → hoá học. `labelKey` là khoá
 * trong namespace `nav` (`nav.fields.*`), cùng nơi giữ tên công cụ, để
 * menu và trang `/tools` đọc cùng một nhãn.
 */
export const TOOL_FIELDS = [
  { id: "astronomy", labelKey: "fields.astronomy" },
  { id: "earth", labelKey: "fields.earth" },
  { id: "life", labelKey: "fields.life" },
  { id: "chemistry", labelKey: "fields.chemistry" },
] as const satisfies readonly { id: ToolFieldId; labelKey: string }[];

export const SITE_TOOLS = [
  // Vũ trụ & thiên văn
  /* Ba mô hình quy mô vũ trụ (`scaleModel`): chúng đứng trên bậc thang
     kích thước Hệ Mặt Trời → Ngân Hà → Vũ trụ, nên chế độ xem Thư viện
     mô hình của `/tools?view=models` xếp chúng thành nhóm riêng có huy
     hiệu tỉ lệ (`explore.cards.<cardId>.scale`). Cờ nằm ngay trong
     registry này — trước kiểm toán P1-2 (2026-12-14) nó là danh sách
     chép tay thứ ba `MODEL_STEPS` trong `lib/models.ts`, đã xoá. */
  { href: "/solar-system", navKey: "solarSystem", icon: Orbit, field: "astronomy", scaleModel: true },
  { href: "/milky-way", navKey: "milkyWay", icon: Disc3, field: "astronomy", scaleModel: true },
  { href: "/universe", navKey: "universe", icon: Aperture, field: "astronomy", scaleModel: true },
  { href: "/space-map", navKey: "spaceMap", icon: Telescope, field: "astronomy" },
  { href: "/night-sky", navKey: "nightSky", icon: MoonStar, field: "astronomy" },
  /* Hành trình thu phóng đi xuyên thang kích thước (nguyên tử → vũ trụ)
     nhưng xếp vào thiên văn và đứng CUỐI nhóm: nó là mạch nối khép lại
     nhóm, không phải cửa vào đầu tiên của nó (chốt 2026-12-14). */
  { href: "/zoom", navKey: "zoom", icon: Scaling, field: "astronomy" },
  // Trái Đất
  { href: "/earth-live", navKey: "earthLive", icon: Globe, field: "earth" },
  { href: "/earth-explorer", navKey: "earthExplorer", icon: Mountain, field: "earth" },
  { href: "/earth-climate", navKey: "earthClimate", icon: Earth, field: "earth" },
  /* Earth Intelligence gỡ khỏi hiển thị 2026-12-24 (Linh dặn): bỏ khỏi
     registry này là bỏ khỏi menu Công cụ, trang /tools, sitemap và liên
     kết cuối bài viết; route /earth-intelligence + dữ liệu vẫn giữ. */
  // Cơ thể & sự sống — Thế giới vi mô nửa sinh học nửa hoá học, xếp ở
  // đây vì thẻ dẫn của hub là tế bào (chốt 2026-12-14).
  { href: "/human-atlas", navKey: "humanAtlas", icon: PersonStanding, field: "life" },
  { href: "/micro-world", navKey: "microWorld", icon: Microscope, field: "life" },
  // Hoá học
  { href: "/periodic-table", navKey: "periodicTable", icon: Atom, field: "chemistry" },
  { href: "/reaction-lab", navKey: "reactionLab", icon: FlaskConical, field: "chemistry" },
  // Cấu hình electron (2026-12-14): đứng cuối dãy hoá học — bảng tuần
  // hoàn cho xem nguyên tố, phòng lab cho chúng phản ứng, trang này cho
  // xem electron của chúng xếp chỗ ra sao.
  { href: "/electron-configuration", navKey: "electronConfig", icon: Shell, field: "chemistry" },
] as const satisfies readonly {
  href: string;
  navKey: string;
  icon: unknown;
  field: ToolFieldId;
  scaleModel?: boolean;
}[];

export type SiteTool = (typeof SITE_TOOLS)[number];


/**
 * Công cụ nhóm theo lĩnh vực, đúng thứ tự `TOOL_FIELDS` và thứ tự
 * registry trong từng nhóm. Đây là phép nhóm DUY NHẤT: menu header,
 * drawer mobile và trang `/tools` (qua `tools-index.ts`) đều đọc từ
 * đây, nên ba nơi không thể lệch thứ tự hay sót công cụ so với nhau.
 */
export const SITE_TOOLS_BY_FIELD = TOOL_FIELDS.map((field) => ({
  field: field.id,
  labelKey: field.labelKey,
  tools: SITE_TOOLS.filter((tool) => tool.field === field.id),
}));

/**
 * Số công cụ tương tác — mọi mục trong `SITE_TOOLS` đều là mô hình/bản đồ
 * tương tác thật. (Trước đây danh sách có cả trợ lý AI và hằng số này trừ
 * đi 1; trợ lý đã gỡ 2026-12-04.)
 */
export const INTERACTIVE_TOOL_COUNT = SITE_TOOLS.length;

/**
 * Ánh xạ lĩnh vực công cụ ↔ danh mục gốc của bài viết (kiểm toán kiến trúc
 * 2026-12-14, P1-7). Ba hệ phân loại từng chạy song song không ánh xạ:
 * 4 lĩnh vực công cụ, 7 danh mục gốc bài viết, 3 thế giới trang chủ.
 * Bảng này là cầu nối chính thức giữa hai hệ đầu: lĩnh vực công cụ nào
 * phục vụ danh mục bài nào, để khối "bắt đầu từ đây"/liên kết chéo sau
 * này suy ra thay vì chép tay phán đoán lần nữa.
 *
 * Hai danh mục gốc KHÔNG có lĩnh vực công cụ tương ứng — `vat-ly` và
 * `cong-nghe-va-ky-thuat`: kho công cụ hiện chưa phủ hai mảng đó, ghi rõ
 * ở đây thay vì gán ép. `life` phủ cả `sinh-hoc` lẫn `suc-khoe` vì
 * Bản đồ cơ thể + Thế giới vi mô phục vụ cả hai.
 */
export const TOOL_FIELD_CATEGORIES: Record<ToolFieldId, readonly string[]> = {
  astronomy: ["vu-tru"],
  earth: ["trai-dat-va-khi-hau"],
  life: ["sinh-hoc", "suc-khoe"],
  chemistry: ["hoa-hoc"],
};

/**
 * Chiều ngược của `TOOL_FIELD_CATEGORIES`: danh mục gốc này thuộc
 * lĩnh vực công cụ nào, hoặc `null` khi chưa có mô phỏng cho nó
 * (`vat-ly`, `cong-nghe-va-ky-thuat`). Trang `/categories` dùng để
 * sinh link "Công cụ lĩnh vực này" / ghi chú "chưa có mô phỏng"
 * (IA-02) thay vì chép tay ánh xạ lần nữa.
 */
export function toolFieldForCategory(slug: string): ToolFieldId | null {
  for (const field of TOOL_FIELDS) {
    if (TOOL_FIELD_CATEGORIES[field.id].includes(slug)) return field.id;
  }
  return null;
}

/** Bảy danh mục gốc của bài viết — mẫu số để test ánh xạ ở trên. */
export const ROOT_CATEGORY_SLUGS = [
  "vu-tru",
  "suc-khoe",
  "vat-ly",
  "sinh-hoc",
  "trai-dat-va-khi-hau",
  "hoa-hoc",
  "cong-nghe-va-ky-thuat",
] as const;

/**
 * Đích của chế độ xem Thư viện mô hình trong mục lục công cụ duy nhất
 * `/tools` (kiểm toán kiến trúc 2026-12-14, P1-2). Trang `/models` cũ
 * đã gộp vào đây và 301 về đúng địa chỉ này (xem `next.config.ts`);
 * mọi liên kết nội bộ tới thư viện mô hình dùng hằng số này thay vì
 * viết tay chuỗi, để lần đổi địa chỉ sau chỉ chạm một chỗ. Hằng số
 * nằm ở module registry nhẹ này — header (client) import được mà
 * không kéo theo dữ liệu thẻ/mô hình của `tools-index.ts`.
 */
export const MODELS_VIEW_HREF = "/tools?view=models";

/**
 * Id của mọi công cụ được ĐẾM LƯỢT XEM công khai — suy ra từ registry:
 * id là slug của href (`/solar-system` → `solar-system`), đúng các id
 * `ToolViewTracker` đã ghi từ trước nên bảng `ToolViewStat` không đổi.
 * Nguồn sự thật duy nhất cho cả route ghi (`/api/tools/[id]/view`) lẫn
 * bảng tổng quan admin. Danh sách đóng là bắt buộc: endpoint ghi lượt
 * xem công khai mà nhận id tuỳ ý thì ai cũng tạo được hàng rác bằng
 * một id bịa. Trước P1-2 danh sách này suy từ `MODEL_STEPS` +
 * `EXPLORE_TOOLS` trong `lib/models.ts` — danh sách chép tay thứ ba
 * đã xoá; thêm công cụ vào `SITE_TOOLS` là nó tự được đếm.
 */
export const TOOL_VIEW_IDS: readonly string[] = SITE_TOOLS.map((tool) =>
  tool.href.slice(1),
);

export function isToolViewId(id: string): boolean {
  return TOOL_VIEW_IDS.includes(id);
}
