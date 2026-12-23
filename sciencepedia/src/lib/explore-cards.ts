import { PersonStanding, Shell, type LucideIcon } from "lucide-react";

import { SKY_TARGETS } from "@/lib/sky-data";
import { SKY_LOCATIONS } from "@/lib/night-sky/locations";
import { PLANETS } from "@/lib/solar-data";
import { REACTIONS } from "@/lib/reaction-lab/reactions";

/**
 * Dữ liệu thẻ của lưới "Khám phá tương tác" trên trang chủ — tách khỏi
 * component render (`components/home/interactive-explore.tsx`) để test
 * khoá được vào registry công cụ.
 *
 * ## Vì sao tách, vì sao khoá (kiểm toán UX di động 2026-12-09, C-2/H-6)
 *
 * Phòng thí nghiệm phản ứng lên sóng 2026-12-09 (PR #327) và CÓ mặt ở
 * menu Công cụ lẫn trang /models (nay là `/tools?view=models`), nhưng
 * THIẾU trên lưới trang chủ — nơi người vào lần đầu thật sự nhìn thấy
 * danh mục công cụ. Nguyên nhân không phải ai quên một chỗ: danh sách
 * công cụ khi ấy được chép tay ở HAI nơi (mảng `CARDS` ở đây và
 * `EXPLORE_TOOLS` ở `models.ts` — bản thứ hai đã xoá ở P1-2), và
 * không có gì bắt hai bản chép phải khớp với registry `SITE_TOOLS`
 * (`lib/site-tools.ts`) — bản chép nào cũng lệch lặng lẽ được.
 *
 * Cách sửa bền không phải thêm thẻ một lần, mà là rút dữ liệu ra khỏi
 * component (component không nạp được trong test runner thường) rồi để
 * `explore-cards.test.ts` giữ bất biến: tập `href` của các thẻ thật ở
 * đây phải BẰNG ĐÚNG tập `href` của `SITE_TOOLS`. Thêm công cụ vào
 * registry mà quên thẻ trang chủ — hay ngược lại — là test đỏ ngay.
 * Từ P1-2 thẻ ở đây còn là nguồn ảnh/màu/mô tả duy nhất cho chế độ
 * xem Thư viện mô hình của `/tools` (qua `TOOL_CARDS` trong
 * `tools-index.ts`), nên bất biến này giữ luôn cả mục lục đó.
 */

export type WorldId = "cosmos" | "earth" | "body" | "chemistry";

export type ExploreCard = {
  id: string;
  /** Đích của thẻ. Chỉ vắng ở thẻ khái niệm (`soon`): chưa có trang thì
   * không khai đích — xem ghi chú ở trường `soon` bên dưới. */
  href?: string;
  /** Ảnh nền, đã cắt sẵn 16:10 — xem `scripts` trong ghi chú commit */
  image: string;
  emoji: string;
  /**
   * Icon lucide thay cho `emoji`. Dùng khi emoji gần nhất đọc sai chủ đề:
   * 🫀 là trái tim, không phải "giải phẫu cơ thể" — thẻ trông như một công cụ
   * tim mạch. `PersonStanding` là icon mà menu Công cụ đã dùng cho chính
   * trang này (`site-tools.ts`), nên hai lối vào nhận ra nhau.
   */
  icon?: LucideIcon;
  /** Màu nhận dạng, trùng với màu chủ đạo của chính mô hình đó */
  accent: string;
  /**
   * Đích là một tệp tĩnh trong `/public`, không phải route của ứng dụng.
   *
   * Phải render bằng thẻ `<a>` thường chứ không bằng `Link` của next-intl:
   * `Link` gắn tiền tố ngôn ngữ vào mọi đường dẫn, nên `/tools/x.html` sẽ
   * thành `/vi/tools/x.html` và trả 404.
   */
  external?: boolean;
  /**
   * Thế giới của thẻ trong khung hành trình (2026-12-07): lưới cũ một khối
   * tách thành ba mục — vi mô, sự sống & Trái Đất, vũ trụ — mỗi mục là một
   * lưới bento riêng. Thứ tự HIỂN THỊ trong mỗi thế giới do `WORLD_ORDER`
   * dưới đây quyết, không do vị trí trong mảng `CARDS`.
   */
  world: WorldId;
  /** Bề rộng ở lưới `xl` 12 cột của thế giới, theo sơ đồ đã duyệt. */
  span: number;
  /**
   * Thẻ chủ lực CỦA THẾ GIỚI mình: tiêu đề lớn + lớp phủ mạnh (PR A) và
   * span rộng nhất của mục.
   *
   * Chỉ ĐÚNG MỘT thẻ mỗi thế giới được đặt cờ này. Hai thẻ cùng lớn trong
   * một mục thì không thẻ nào lớn, và mục quay về trạng thái mọi thẻ ngang
   * hàng — chính thứ cờ này sinh ra để phá. (Trước 2026-12-07 cả lưới chỉ
   * có một thẻ chủ lực; nay mỗi thế giới là một lưới riêng nên mỗi lưới có
   * chủ lực của nó.)
   */
  feature?: boolean;
  /**
   * Thẻ khái niệm: công cụ chưa có trang. Render thành thẻ TĨNH — không
   * link, không hiệu ứng rê chuột — kèm huy hiệu "SẮP CÓ". Thêm 2026-12-04
   * theo brief định vị đa lĩnh vực của Linh: lưới cần cho thấy site không
   * chỉ có thiên văn, nhưng gắn link vào trang chưa tồn tại là dẫn người
   * đọc vào ngõ cụt. Khi công cụ ra mắt thật: bỏ cờ này, thêm `href` đúng
   * route, và đếm công cụ ở hero tự tăng theo.
   */
  soon?: boolean;
  /** `object-position` của ảnh khi khung cắt ngang — giữ phần đầu/ngực thay vì bụng. */
  imagePosition?: string;
  /**
   * Lớp phủ nhẹ ở nửa trên, ảnh đậm hơn. Cho ảnh chụp MÔ HÌNH trên nền tối
   * phẳng: ảnh thiên văn tối sẵn nên lớp phủ chuẩn vừa, còn mô hình sáng màu
   * bị lớp phủ chuẩn dìm thành một khối mờ. Đáy vẫn đặc như mọi thẻ — chữ ở đó.
   */
  lightScrim?: boolean;
  /**
   * Cắt khung vào vùng khoa học của ảnh chụp công cụ (22/12/2026): phóng
   * ảnh trong khung thẻ và neo tâm vào chủ thể, đẩy UI chrome (thanh
   * điều hướng, panel chữ) ra ngoài khung. Ảnh gốc trên R2 giữ nguyên —
   * một công cụ một ảnh nhận diện — chỉ khung trang chủ cắt cận hơn.
   */
  imageScale?: number;
  imageOrigin?: string;
  /**
   * Số đếm RIÊNG của thẻ, truyền vào chỗ `{count}` của metaA/metaB.
   *
   * Khung render vốn truyền `SKY_MAP_DESTINATIONS` cho MỌI thẻ — vô hại khi
   * chỉ thẻ bản đồ bầu trời dùng `{count}`, nhưng thẻ thứ hai cần số đếm mà
   * cũng lấy con số ấy thì trang chủ nói sai số của một công cụ khác. Số phải
   * TÍNH từ dữ liệu của chính công cụ (như `SKY_MAP_DESTINATIONS`), không
   * viết tay.
   */
  metaCount?: number;
};

/*
 * CẬP NHẬT 2026-12-07 (khung hành trình): thứ tự trong mảng này KHÔNG còn
 * là thứ tự hiển thị. Mỗi thẻ mang cờ `world` + `span`, và thứ tự đọc do
 * `WORLD_ORDER` quyết theo hành trình kích thước: vi mô → sự sống → vũ
 * trụ. Ghi chú thứ tự cũ dưới đây giữ lại làm lịch sử của lưới một khối.
 *
 * Thứ tự là thứ tự ưu tiên giới thiệu, không phải thứ tự quy mô.
 *
 * Bản đồ cơ thể người (thêm 2026-09-28) đứng ngay sau thẻ chủ lực, ô đầu cột
 * phải: khối này là thứ người vào lần đầu thấy, và có một thẻ không phải thiên
 * văn ở đó thì mục này đọc ra là "khám phá khoa học", không phải "thư viện
 * thiên văn". Ở cuối lưới nó sẽ bị đọc như món phụ.
 *
 * Nó là thẻ THƯỜNG, không phải thẻ đứng (đổi 2026-09-28). Bản đầu cho nó cả
 * cột phải 1x3 ô, và một thẻ cao gần bằng thẻ chủ lực thì tranh vai chủ lực:
 * người xem thấy hai cửa vào ngang nhau — đúng thứ cờ `feature` sinh ra để
 * phá. Độ nổi của nó đến từ vị trí, không từ kích thước.
 *
 * Cập nhật 2026-12-04 (brief định vị đa lĩnh vực, mockup đã duyệt): năm thẻ
 * khái niệm "SẮP CÓ" xen kẽ vào giữa các thẻ thật để tỷ lệ vũ trụ trong lưới
 * còn khoảng 38% — Tế bào động vật lấy ô cột phải thứ hai (Hành trình thu
 * phóng xuống thành thẻ thường), DNA sau Hành trình thu phóng, Bảng tuần
 * hoàn sau Hệ Mặt Trời, Động đất + Khí hậu quanh thẻ Trái Đất L1, và hai thẻ
 * trừu tượng nhất (Ngân Hà, Vũ trụ) xuống cuối hẳn. Thang quy mô cũ của hàng
 * dưới (Vũ trụ → Ngân Hà → Hệ Mặt Trời) nhường cho mục tiêu cân bằng lĩnh
 * vực; thứ tự nguồn vẫn là một mạch đọc được: bản đồ → cơ thể → tế bào →
 * thu phóng → DNA → Hệ Mặt Trời → bảng tuần hoàn → bầu trời → động đất →
 * Trái Đất → khí hậu → Ngân Hà → Vũ trụ.
 *
 * Gỡ thẻ DNA 2026-12-07 (yêu cầu của chủ sản phẩm): DNA đã có mô hình đầy
 * đủ trong hub Thế giới vi mô (`/micro-world/dna`), nên một thẻ khái niệm
 * "DNA 3D" riêng trên trang chủ là thừa. Mạch đọc còn lại: bản đồ → cơ
 * thể → tế bào → thu phóng → Hệ Mặt Trời → bảng tuần hoàn → bầu trời →
 * động đất → Trái Đất → khí hậu → Ngân Hà → Vũ trụ.
 */
/**
 * Số điểm đến mà trang `/space-map` thật sự mời người xem bấm vào: danh mục
 * thiên thể sâu của bản đồ bầu trời, cộng Mặt Trời, tám hành tinh và Mặt
 * Trăng trong dải ảnh bề mặt ngay bên dưới.
 *
 * TÍNH RA, không viết tay. Nhãn cũ ghi cứng "18 điểm đến" trong tệp ngôn
 * ngữ — đúng với một phiên bản danh mục đã qua, và từ đó lạc hậu im lặng:
 * thêm một thiên thể vào `SKY_TARGETS` thì nhãn sai mà không có gì kêu lên.
 * Đây đúng loại lỗi mà docs/content-rules.md mở đầu bằng — số trên trang
 * phải bằng số trong thực tế, và cách rẻ nhất để giữ điều đó là đừng có hai
 * bản sao của cùng một con số.
 */
export const SKY_MAP_DESTINATIONS = SKY_TARGETS.length + PLANETS.length + 2;

/*
 * Ảnh thẻ `-v2` (2026-12-14, yêu cầu của chủ sản phẩm "thay lại ảnh
 * avatar cho đúng với mô hình thật"): bảy thẻ từng dùng ảnh minh hoạ/
 * ảnh chụp phong cảnh (bản đồ bầu trời, thu phóng, Hệ Mặt Trời, bầu
 * trời đêm, Trái Đất L1, Ngân Hà, Vũ trụ) nay dùng khung chụp thật
 * 1600×1000 của chính công cụ — một công cụ, một ảnh nhận diện ở mọi
 * lối vào (trang chủ, thư viện mô hình, og:image). Sáu thẻ còn
 * lại vốn đã là ảnh mô hình/công cụ thật (Atlas, vi mô, bảng tuần
 * hoàn, phòng lab, cấu hình electron, khí hậu) nên giữ nguyên.
 */
export const CARDS: ExploreCard[] = [
  {
    /*
     * Thẻ CHỦ LỰC. Đứng đầu vì lưới đọc theo thứ tự nguồn, và to hơn năm thẻ
     * còn lại vì sáu công cụ KHÔNG ngang nhau về mức độ quen thuộc — người
     * vào lần đầu cần một chỗ hiển nhiên để bắt đầu chứ không phải sáu lựa
     * chọn cùng cỡ.
     *
     * Đổi 2026-09-13 (yêu cầu của chủ sản phẩm): trước đây vị trí này là Hệ
     * Mặt Trời 3D, với lý do "ai cũng có sẵn một hình dung trong đầu nên nó
     * là cửa vào rẻ nhất". Bản đồ bầu trời thay chỗ vì nó là thứ DUY NHẤT
     * trong sáu công cụ cho xem ảnh quan sát thật thay vì mô hình dựng —
     * và vì nó dẫn tới 21 điểm đến, nhiều hơn hẳn các thẻ còn lại.
     *
     * Ba thẻ mô hình 3D nay xếp liền nhau ở hàng dưới, từ lớn tới nhỏ:
     * Vũ trụ → Dải Ngân Hà → Hệ Mặt Trời. Thứ tự ấy là một thang quy mô,
     * nên hàng dưới tự đọc ra thành một mạch chứ không phải ba thẻ rời.
     *
     * Huy hiệu góc thẻ đã BỎ HẲN (2026-09-12). Thứ tự và kích thước phải tự
     * nói ra việc nên vào đâu trước — một nhãn chữ dán thêm chỉ cần thiết khi
     * bố cục không nói nổi điều đó.
     */
    id: "skyMap",
    world: "cosmos",
    span: 7,
    href: "/space-map",
    image: "/explore/sky-map-v4.jpg",
    emoji: "⭐",
    accent: "#2dd4bf",
    /* Không còn là chủ lực của vũ trụ từ 2026-12-07: Hành trình thu
       phóng chuyển từ vi mô sang đứng đầu thế giới này và nhận cờ
       `feature` (xem thẻ `zoom`). Thẻ này giữ span 7 để hàng hai của
       lưới vũ trụ vẫn kín 7 + 5 cùng Hệ Mặt Trời. */
    metaCount: SKY_MAP_DESTINATIONS,
  },
  {
    id: "humanAtlas",
    world: "body",
    span: 7,
    feature: true,
    href: "/human-atlas",
    /*
     * Ảnh bìa v2 (2026-09-28), chụp từ CHÍNH viewer `/human-atlas` (theme tối,
     * camera mặc định xoay nhẹ và hạ thấp để đường chân trời xuống dưới đùi),
     * khung đầu → đùi trên. Hai lượt chụp cùng một camera ghép dọc đường
     * giữa: nửa phải người là mặc định của viewer (hệ cơ phủ ngoài), nửa trái
     * là xương + tim + hô hấp + tiêu hoá + động/tĩnh mạch + thần kinh.
     *
     * Vì sao ghép chứ không một hệ: chỉ hệ cơ thì đọc ra "mô hình người",
     * chỉ tuần hoàn thì đọc ra "bản đồ mạch máu". Một ảnh phải nói "nhiều
     * lớp, nhiều hệ", và nửa cơ/nửa trong là cách atlas giải phẫu nói điều
     * đó từ trước khi có 3D. Mọi điểm ảnh vẫn là thứ viewer thật sự vẽ.
     *
     * Bản v1 (`human-atlas.jpg`, toàn thân) còn trên R2, không xoá — ảnh cũ
     * trỏ tới khoá cũ cho tới khi bản triển khai này lên.
     */
    /* v6 (2026-12-22, Linh duyệt): nửa người trên đầu tới hông lớn đầy khung
       1600×1000, nửa cơ/nửa xương-nội tạng rõ chi tiết hơn toàn thân v5. */
    image: "/explore/human-atlas-v6.jpg",
    emoji: "🫀",
    icon: PersonStanding,
    accent: "#fb7185",
    /* Ảnh 16:10, người đứng ở ~68% bề ngang — lệch phải để khối chữ canh trái
       không đè đầu/ngực. `0%` dọc: khung nào cao hơn 16:10 (lưới 3 cột ở
       laptop) thì cắt hai bên, đầu vẫn ở mép trên; khung nào dẹt hơn thì cắt
       đáy, tức phần đùi vốn chìm sau lớp phủ. */
    lightScrim: true,
  },
  {
    /* Hub Thế giới vi mô (lên sóng 2026-12-04 qua PR #216 + #219 +
       #220): thẻ dẫn vào hub /micro-world — trang Tế bào động vật cùng
       6 loại tế bào người thật. Ảnh là render của chính mô hình tế bào
       động vật đã xử lý (khoá explore/micro-world.jpg — cùng ảnh thẻ
       của hub). Đứng cạnh thẻ chủ lực, thay Hành trình thu phóng ở cột
       phải: hai thẻ đầu tiên người đọc thấy sau thẻ chủ lực phải có
       một thẻ không phải thiên văn, đúng mục tiêu cân bằng của brief.
       Tiêu đề thẻ ("Tế bào & phân tử 3D", khoá `explore.cards.
       microWorld.title`) CỐ Ý khác tên đích: đầu mục thế giới ngay trên
       nó đã mang tên "Thế giới vi mô", để thẻ trùng tên là hai dòng chữ
       giống hệt nhau chồng lên nhau (chủ sản phẩm chốt đổi 2026-12-08).
       Tên đích ở menu Công cụ và trên chính trang hub KHÔNG đổi. */
    id: "microWorld",
    world: "body",
    span: 5,
    href: "/micro-world",
    image: "/explore/micro-world-v3.jpg",
    emoji: "🧫",
    accent: "#4ade80",
  },
  {
    /* Chuyển nhà 2026-12-07 (yêu cầu của chủ sản phẩm): thẻ này từng đứng
       ở thế giới vi mô, nhưng chính chữ trên thẻ nói nó đi "từ vũ trụ
       quan sát được xuống tới Trái Đất" — nó là trải nghiệm nối của thế
       giới vũ trụ, không phải của vi mô. Sang vũ trụ nó nhận vai chủ
       lực (span 7 + `feature`, đứng đầu `WORLD_ORDER.cosmos`) vì nó là
       mạch liền duy nhất đi qua cả thang kích thước; Bản đồ bầu trời
       nhường cờ chủ lực nhưng giữ span 7 ở hàng hai. */
    id: "zoom",
    world: "cosmos",
    span: 6,
    href: "/zoom",
    image: "/explore/zoom-v5.jpg",
    emoji: "🔍",
    accent: "#38bdf8",
  },
  {
    id: "solarSystem",
    world: "cosmos",
    span: 7,
    feature: true,
    href: "/solar-system",
    image: "/explore/solar-system-v4.jpg",
    emoji: "☀️",
    accent: "#f59e0b",
  },
  {
    /* Công cụ thật từ 2026-12-07 (PR #254). Ảnh thẻ là ảnh chụp chính lưới
       bảng tuần hoàn của trang /periodic-table, không dùng ảnh bìa danh mục. */
    id: "periodicTable",
    world: "chemistry",
    span: 4,
    feature: true,
    href: "/periodic-table",
    image: "/explore/periodic-table-v3.jpg",
    emoji: "⚛️",
    accent: "#fb923c",
  },
  {
    /* Công cụ thật từ 2026-12-09 (PR #327): phòng lab kéo nguyên tố vào
       workspace 3D xem electron dịch chuyển và liên kết hình thành. Ảnh
       thẻ là khoá R2 mà PR #327 đã đăng ký cho thư viện mô hình
       (`explore/reaction-lab.jpg`) — một công cụ, một ảnh nhận diện ở
       mọi lối vào. Đứng ngay sau Bảng tuần hoàn vì cùng một môn, và hai
       thẻ chia nhau hàng xl 6 + 6: trước lượt này bảng tuần hoàn chiếm
       trọn hàng span 12 một mình. `metaCount` TÍNH từ danh mục phản ứng
       của chính lab (`REACTIONS`), không viết tay — xem ghi chú ở
       trường `metaCount` của `ExploreCard`. */
    id: "reactionLab",
    world: "chemistry",
    span: 4,
    href: "/reaction-lab",
    image: "/explore/reaction-lab-v3.jpg",
    emoji: "🧪",
    accent: "#4ade80",
    metaCount: REACTIONS.length,
  },
  {
    /* Công cụ thật từ 2026-12-14: cấu hình electron — kéo Z 1→118 xem
       electron lấp orbital theo nguyên lý Aufbau. Ảnh thẻ do Linh gửi
       22/12/2026: sơ đồ lớp electron sắt 26 proton kèm bảng orbital,
       ghép sẵn 16:10 trong `public/explore/electron-configuration-v2.jpg`
       (tên mới phá cache, không phóng cắt).
       Đứng sau Phòng thí nghiệm phản ứng, khép dãy hoá học của thế
       giới vi mô; span 6 như hai thẻ hoá học trước nó — hàng cuối của
       lưới vi mô vì thế chỉ có thẻ này nửa hàng, cùng tiền lệ thẻ
       nightSky ở thế giới vũ trụ (không chèn span riêng để "lấp").
       Icon Shell trùng icon menu Công cụ (`site-tools.ts`): emoji gần
       nhất (⚛️) đã là của Bảng tuần hoàn, 🌀 đọc ra xoáy nước. */
    id: "electronConfig",
    world: "chemistry",
    span: 4,
    href: "/electron-configuration",
    image: "/explore/electron-configuration-v4.jpg",
    emoji: "🌀",
    icon: Shell,
    accent: "#22d3ee",
  },
  {
    /*
     * Mô phỏng bầu trời (thêm 2026-10-28, yêu cầu của chủ sản phẩm): công cụ
     * planetarium ra mắt cùng ngày nhưng ban đầu chỉ có lối vào từ menu Công
     * cụ và thư viện mô hình — khối này là chỗ người vào lần đầu thật sự nhìn
     * thấy danh mục công cụ, nên thiếu nó ở đây là thiếu ở nơi quan trọng
     * nhất.
     *
     * Đứng CUỐI, sau Trái Đất L1: thang quy mô Vũ trụ → Ngân Hà → Hệ Mặt
     * Trời → Trái Đất ở hàng dưới giữ nguyên mạch, và cặp thẻ đứng cạnh thẻ
     * chủ lực không đổi. Hệ quả bố cục theo đúng quy tắc đã chốt ở ghi chú
     * lưới bên dưới: ở `xl` hàng cuối chỉ có thẻ này (3/12) — không chèn span
     * riêng để "lấp" hàng cuối.
     *
     * Ảnh dùng lại đúng ảnh bìa của trang công cụ (`explore/night-sky-v2.jpg`
     * trên R2, ảnh chụp chính mô phỏng lúc 22:00 — thay ảnh Dải Ngân Hà
     * phong cách ảnh chụp cũ 2026-12-14 theo yêu cầu của chủ sản phẩm:
     * ảnh thẻ phải là mô hình thật) — một công cụ, một ảnh
     * nhận diện ở mọi lối vào.
     */
    id: "nightSky",
    world: "cosmos",
    span: 6,
    href: "/night-sky",
    image: "/explore/night-sky-v4.jpg",
    emoji: "🔭",
    accent: "#f0abfc",
    metaCount: SKY_LOCATIONS.length,
  },
  {
    id: "earthLive",
    world: "earth",
    span: 7,
    feature: true,
    /*
     * Trỏ lại route `/earth-live` — trang ảnh EPIC/DSCOVR nhìn từ điểm L1.
     *
     * Trang này từng bị gỡ một lượt, và trong quãng đó thẻ trỏ sang tệp tĩnh
     * `/tools/earth-live.html` (bản đồ ảnh vệ tinh NASA GIBS). Nay trang L1
     * quay lại và công cụ GIBS đã xoá hẳn, nên thẻ trỏ về route như ban đầu
     * và KHÔNG còn cần cờ `external`.
     *
     * Hai thứ đó khác nhau thật chứ không phải hai bản của cùng một công cụ:
     * L1 cho toàn đĩa Trái Đất mỗi ngày một vòng, GIBS cho tile phóng to
     * được mười phút một lần. Ai muốn lắp lại GIBS thì lắp thành thẻ RIÊNG,
     * đừng đổi đích của thẻ này — chữ trên thẻ nói về DSCOVR.
     */
    href: "/earth-live",
    image: "/explore/earth-live-v5.jpg",
    emoji: "🌍",
    accent: "#34d399",
  },
  {
    /* Công cụ thật từ 2026-12-07: cỗ máy thời gian khí hậu /earth-climate.
       Trước đó là thẻ khái niệm (2026-12-04) dùng ảnh bìa lĩnh vực; nay
       ảnh thẻ là ảnh chụp chính trải nghiệm đã dựng (địa cầu + thanh
       thời gian), đúng quy tắc mọi thẻ công cụ thật: ảnh của chính nó. */
    id: "climate",
    world: "earth",
    span: 5,
    href: "/earth-climate",
    image: "/explore/earth-climate-v4.jpg",
    emoji: "🌡️",
    accent: "#60a5fa",
  },
  {
    /* Earth Intelligence (2026-12-23): thẻ dùng chính bản đồ thay đổi
       embedding AlphaEarth đã xử lý của công cụ, không dùng ảnh vệ tinh
       minh hoạ. Hàng riêng span 12 giữ nguyên cặp Trái Đất L1 + khí hậu
       7+5 phía trên và cho bản đồ ngang đủ rộng để đọc. */
    id: "earthIntelligence",
    world: "earth",
    span: 12,
    href: "/earth-intelligence",
    image: "/explore/earth-intelligence-v1.jpg",
    emoji: "🛰️",
    accent: "#2dd4bf",
  },
  {
    id: "milkyWay",
    world: "cosmos",
    span: 5,
    href: "/milky-way",
    image: "/explore/milky-way-v5.jpg",
    emoji: "🌌",
    accent: "#818cf8",
  },
  {
    id: "universe",
    world: "cosmos",
    span: 5,
    href: "/universe",
    image: "/explore/universe-v5.jpg",
    emoji: "🌠",
    accent: "#c084fc",
  },
];

/**
 * Thứ tự thẻ TRONG mỗi thế giới: chủ lực → công cụ thật → khái niệm.
 *
 * Thẻ khái niệm "earthquake" (động đất, thêm 2026-12-04, không href)
 * đã bị GỠ hẳn khỏi `CARDS` + danh sách này 2026-12-09 (kiểm toán UX
 * di động §6.3/H-6 + §14F, Medium #5): nó chiếm một ô thẻ đầy đủ trên
 * trang chủ để quảng cáo một công cụ không tồn tại (route
 * `/earthquakes` chưa hề có), trong khi trang chủ nay chỉ còn thẻ nổi
 * bật và trang `/tools` là mục lục đầy đủ. Bất biến registry không đổi:
 * thẻ khái niệm không mang href nên tập href của thẻ thật vẫn bằng
 * đúng `SITE_TOOLS` (`explore-cards.test.ts` không phải sửa). Khi bản
 * đồ động đất thành công cụ thật, thêm lại thẻ kèm href đúng route —
 * test registry sẽ bắt nó khớp `SITE_TOOLS` như mọi công cụ khác.
 */
/* Thứ tự mục + thẻ theo menu Công cụ (Linh chốt 22/12/2026): Vũ trụ &
   thiên văn → Trái Đất → Cơ thể & sự sống → Hóa học, trong mỗi nhóm
   đúng trình tự menu. Span kín hàng xl 12 cột: vũ trụ 7+5, 5+7, 6+6;
   Trái Đất 7+5, 12; cơ thể 7+5; hóa học 4+4+4. */
export const WORLD_ORDER: Record<WorldId, string[]> = {
  cosmos: ["solarSystem", "milkyWay", "universe", "skyMap", "nightSky", "zoom"],
  earth: ["earthLive", "climate", "earthIntelligence"],
  body: ["humanAtlas", "microWorld"],
  chemistry: ["periodicTable", "reactionLab", "electronConfig"],
};
