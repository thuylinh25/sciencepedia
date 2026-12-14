import {
  Aperture,
  Atom,
  Disc3,
  Earth,
  FlaskConical,
  Globe,
  Microscope,
  MoonStar,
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
 */
export const SITE_TOOLS = [
  { href: "/solar-system", navKey: "solarSystem", icon: Orbit },
  { href: "/milky-way", navKey: "milkyWay", icon: Disc3 },
  { href: "/universe", navKey: "universe", icon: Aperture },
  { href: "/zoom", navKey: "zoom", icon: Scaling },
  { href: "/space-map", navKey: "spaceMap", icon: Telescope },
  { href: "/night-sky", navKey: "nightSky", icon: MoonStar },
  { href: "/earth-live", navKey: "earthLive", icon: Globe },
  { href: "/earth-climate", navKey: "earthClimate", icon: Earth },
  { href: "/human-atlas", navKey: "humanAtlas", icon: PersonStanding },
  { href: "/micro-world", navKey: "microWorld", icon: Microscope },
  { href: "/periodic-table", navKey: "periodicTable", icon: Atom },
  { href: "/reaction-lab", navKey: "reactionLab", icon: FlaskConical },
  // Cấu hình electron (2026-12-14): đứng cuối dãy hoá học — bảng tuần
  // hoàn cho xem nguyên tố, phòng lab cho chúng phản ứng, trang này cho
  // xem electron của chúng xếp chỗ ra sao.
  { href: "/electron-configuration", navKey: "electronConfig", icon: Shell },
] as const;

/**
 * Số công cụ tương tác — mọi mục trong `SITE_TOOLS` đều là mô hình/bản đồ
 * tương tác thật. (Trước đây danh sách có cả trợ lý AI và hằng số này trừ
 * đi 1; trợ lý đã gỡ 2026-12-04.)
 */
export const INTERACTIVE_TOOL_COUNT = SITE_TOOLS.length;
