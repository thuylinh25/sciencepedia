import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowRight, PersonStanding, type LucideIcon } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { assetUrl } from "@/lib/asset";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { PIECE_COUNT, SYSTEM_IDS } from "@/lib/human-atlas/anatomy";
import { SKY_TARGETS } from "@/lib/sky-data";
import { SKY_LOCATIONS } from "@/lib/night-sky/locations";
import { PLANETS } from "@/lib/solar-data";
import { cn } from "@/lib/utils";
import { AssetImage } from "@/components/ui/asset-image";

/**
 * Khối "Khám phá tương tác" trên trang chủ.
 *
 * ## Vì sao nó tồn tại
 *
 * Trang chủ trước đây chỉ có một nút dẫn tới Hệ Mặt Trời 3D. Năm công cụ
 * tương tác còn lại — Ngân Hà, Vũ trụ, hành trình thu phóng, bản đồ bầu trời,
 * Trái Đất thời gian thực — chỉ nằm trong menu thả xuống của thanh điều
 * hướng, tức là chỉ ai đã biết chúng tồn tại mới tìm ra. Người vào lần đầu
 * kết luận đây là một trang đọc bài có kèm một mô hình 3D.
 *
 * ## Vì sao là Server Component
 *
 * Cả khối là ảnh, chữ và liên kết. Không một byte JavaScript nào cho phần
 * này; hiệu ứng xuất hiện khi cuộn do `StaggerGroup` lo, và nó vốn đã nằm
 * trong bundle của trang chủ.
 *
 * ## Ghi nguồn ảnh
 *
 * Sáu ảnh thiên văn thuộc phạm vi công cộng của NASA, ESA hoặc JWST — không
 * đòi ghi nguồn. Hai ảnh ESO dùng lúc đầu là CC BY 4.0 nên đã được THAY, chứ
 * không chỉ xoá dòng chữ.
 *
 * Ảnh thẻ Bản đồ cơ thể người là ảnh chụp chính mô hình BodyParts3D
 * (CC BY 4.0) trên trang `/human-atlas`. Dòng ghi nguồn cho ảnh này từng
 * hiện dưới lưới thẻ, Linh đã bỏ 2026-12-04; ghi công BodyParts3D vẫn còn
 * đầy đủ trên chính trang `/human-atlas`. Thêm ảnh mới vào đây thì vẫn
 * phải kiểm giấy phép trước như cũ.
 *
 * ## Vì sao ảnh nằm trong /public
 *
 * Khối này ở ngay dưới hero nên ảnh của nó rơi vào vùng đo LCP. Trỏ thẳng
 * tới upload.wikimedia.org là thêm một lượt DNS cộng TLS tới máy chủ khác
 * ngay trên đường quan trọng nhất của trang.
 */

type WorldId = "micro" | "earth" | "cosmos";

type ExploreCard = {
  id: string;
  /** Đích của thẻ. Chỉ vắng ở thẻ khái niệm (`soon`): chưa có trang thì
   * không khai đích — xem ghi chú ở thẻ earthquake và `CardLink`. */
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
const SKY_MAP_DESTINATIONS = SKY_TARGETS.length + PLANETS.length + 2;

const CARDS: ExploreCard[] = [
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
    image: assetUrl("explore/sky-map.jpg"),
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
    world: "earth",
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
    image: assetUrl("explore/human-atlas-v2.jpg"),
    emoji: "🫀",
    icon: PersonStanding,
    accent: "#fb7185",
    /* Ảnh 16:10, người đứng ở ~68% bề ngang — lệch phải để khối chữ canh trái
       không đè đầu/ngực. `0%` dọc: khung nào cao hơn 16:10 (lưới 3 cột ở
       laptop) thì cắt hai bên, đầu vẫn ở mép trên; khung nào dẹt hơn thì cắt
       đáy, tức phần đùi vốn chìm sau lớp phủ. */
    imagePosition: "70% 0%",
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
    world: "micro",
    span: 7,
    feature: true,
    href: "/micro-world",
    image: assetUrl("explore/micro-world.jpg"),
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
    span: 7,
    feature: true,
    href: "/zoom",
    image: assetUrl("explore/zoom.jpg"),
    emoji: "🔍",
    accent: "#38bdf8",
  },
  {
    id: "solarSystem",
    world: "cosmos",
    span: 5,
    href: "/solar-system",
    image: assetUrl("explore/solar-system.jpg"),
    emoji: "☀️",
    accent: "#f59e0b",
  },
  {
    /* Công cụ thật từ 2026-12-07 (PR #254). Ảnh thẻ là ảnh chụp chính lưới
       bảng tuần hoàn của trang /periodic-table, không dùng ảnh bìa danh mục. */
    id: "periodicTable",
    world: "micro",
    span: 12,
    href: "/periodic-table",
    image: assetUrl("explore/periodic-table.jpg"),
    emoji: "⚛️",
    accent: "#fb923c",
  },
  {
    /*
     * Mô phỏng bầu trời (thêm 2026-10-28, yêu cầu của chủ sản phẩm): công cụ
     * planetarium ra mắt cùng ngày nhưng ban đầu chỉ có lối vào từ menu Công
     * cụ và trang /models — khối này là chỗ người vào lần đầu thật sự nhìn
     * thấy danh mục công cụ, nên thiếu nó ở đây là thiếu ở nơi quan trọng
     * nhất.
     *
     * Đứng CUỐI, sau Trái Đất L1: thang quy mô Vũ trụ → Ngân Hà → Hệ Mặt
     * Trời → Trái Đất ở hàng dưới giữ nguyên mạch, và cặp thẻ đứng cạnh thẻ
     * chủ lực không đổi. Hệ quả bố cục theo đúng quy tắc đã chốt ở ghi chú
     * lưới bên dưới: ở `xl` hàng cuối chỉ có thẻ này (3/12) — không chèn span
     * riêng để "lấp" hàng cuối.
     *
     * Ảnh dùng lại đúng ảnh bìa của trang công cụ (`explore/night-sky.jpg`
     * trên R2, ảnh Dải Ngân Hà phong cách ảnh chụp) — một công cụ, một ảnh
     * nhận diện ở mọi lối vào.
     */
    id: "nightSky",
    world: "cosmos",
    span: 4,
    href: "/night-sky",
    image: assetUrl("explore/night-sky.jpg"),
    emoji: "🔭",
    accent: "#f0abfc",
    metaCount: SKY_LOCATIONS.length,
  },
  {
    /* Thẻ khái niệm (2026-12-04). Ảnh Blue Marble đã có sẵn trên R2
       (`earth-bluemarble.jpg`) — không dùng lại ảnh EPIC của thẻ Trái
       Đất L1 ngay cạnh: hai thẻ kề nhau không được trùng ảnh. */
    id: "earthquake",
    world: "earth",
    span: 6,
    soon: true,
    // KHÔNG khai href: route /earthquakes chưa tồn tại. Thẻ "sắp có" render
    // tĩnh nên href chết không lộ ra hôm nay, nhưng nó là ngòi nổ — ai lật
    // cờ `soon` mà quên sửa đích là trang chủ có link chết (kiểm toán
    // 2026-12-08, M10). Khi công cụ ra mắt thật, thêm href đúng route.
    image: assetUrl("earth-bluemarble.jpg"),
    emoji: "🌋",
    accent: "#34d399",
  },
  {
    id: "earthLive",
    world: "earth",
    span: 5,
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
    image: assetUrl("explore/earth-live.jpg"),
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
    span: 6,
    href: "/earth-climate",
    image: assetUrl("explore/earth-climate.jpg"),
    emoji: "🌡️",
    accent: "#60a5fa",
  },
  {
    id: "milkyWay",
    world: "cosmos",
    span: 4,
    href: "/milky-way",
    image: assetUrl("explore/milky-way.jpg"),
    emoji: "🌌",
    accent: "#818cf8",
  },
  {
    id: "universe",
    world: "cosmos",
    span: 4,
    href: "/universe",
    image: assetUrl("explore/universe.jpg"),
    emoji: "🌠",
    accent: "#c084fc",
  },
];

/*
 * Ba lưới bento riêng, mỗi thế giới một lưới 12 cột ở `xl` (khung hành
 * trình 2026-12-07 — lịch sử lưới một khối 2026-09-28 → 2026-12-04 nằm
 * trong git):
 *
 *   vi mô:  chủ lực 7 (hàng đầu trống 5) | bảng tuần hoàn 12
 *   sự sống: chủ lực 7 + Trái Đất L1 5 | động đất 6 + khí hậu 6
 *   vũ trụ: chủ lực thu phóng 7 (hàng đầu trống 5) | bản đồ trời 7 +
 *           Hệ Mặt Trời 5 | bầu trời 4 + Ngân Hà 4 + Vũ trụ 4
 *
 * Trước 2026-12-07 mọi hàng đều kín ở `xl` — đó từng là mốc thiết kế
 * chính. Lượt chuyển Hành trình thu phóng từ vi mô sang vũ trụ phá mốc
 * đó ở cả hai thế giới: mỗi lưới nay có một hàng đầu chỉ gồm thẻ chủ
 * lực span 7, trống 5 cột bên phải. Không thẻ nào lấp được khoảng đó
 * mà không bịa thêm nội dung hay phình một thẻ thường lên cỡ chủ lực,
 * nên khoảng trống được CHẤP NHẬN như một khoảng thở sau thẻ chủ lực —
 * đổi lại ở `lg` (3 cột) hai thẻ của vi mô tự khép kín một hàng
 * (chủ lực 2 cột + bảng tuần hoàn 1 cột), và thẻ span 12 chiếm trọn
 * hàng ở mọi bề rộng lưới nên `sm` không còn lỗ nửa hàng (xem class ở
 * `StaggerItem`). Hàng cuối của vũ trụ ở `lg` thiếu ô, chấp nhận như
 * lưới cũ từng chấp nhận. Ở `sm` (2 cột) chủ lực chiếm cả hàng. Dưới
 * `sm` xếp cột dọc (xem ghi chú ở lưới).
 *
 * Thẻ khái niệm DNA từng đứng cạnh bảng tuần hoàn ở hàng hai của thế
 * giới vi mô; nó đã bị gỡ (PR #247) vì mô hình DNA có thật trong hub
 * (`/micro-world/dna`) — bảng tuần hoàn lên span 12 lấp trọn hàng, và
 * trạm DNA của thanh hành trình trỏ thẳng vào mô hình thật đó.
 */
const WORLDS: { id: WorldId; icon: string }[] = [
  { id: "micro", icon: "🔬" },
  { id: "earth", icon: "🌍" },
  { id: "cosmos", icon: "🌌" },
];

/** Thứ tự thẻ TRONG mỗi thế giới: chủ lực → công cụ thật → khái niệm. */
const WORLD_ORDER: Record<WorldId, string[]> = {
  micro: ["microWorld", "periodicTable"],
  earth: ["humanAtlas", "earthLive", "earthquake", "climate"],
  cosmos: ["zoom", "skyMap", "solarSystem", "nightSky", "milkyWay", "universe"],
};

/** Span phải là class TĨNH để Tailwind thấy được lúc biên dịch. */
const SPAN_CLASS: Record<number, string> = {
  4: "xl:col-span-4",
  5: "xl:col-span-5",
  6: "xl:col-span-6",
  7: "xl:col-span-7",
  12: "xl:col-span-12",
};

/**
 * Một chỗ duy nhất quyết định dùng `Link` hay `<a>`.
 *
 * Tách ra thành component thay vì viết ba toán tử ba ngôi trong JSX: mọi
 * thuộc tính hiển thị (className, children) chỉ khai báo MỘT lần, nên hai
 * nhánh không thể trôi khỏi nhau khi ai đó sửa một bên mà quên bên kia.
 */
function CardLink({
  card,
  className,
  children,
}: {
  card: ExploreCard;
  className?: string;
  children: ReactNode;
}) {
  if (card.soon || !card.href) {
    return <div className={className}>{children}</div>;
  }
  if (card.external) {
    return (
      <a href={card.href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={card.href} className={className}>
      {children}
    </Link>
  );
}

export async function InteractiveExplore() {
  const t = await getTranslations("explore");
  const tj = await getTranslations("journey");

  return (
    /* `mt-12`: khối này không còn đứng ngay dưới hero nữa — thanh hành
       trình kích thước chen giữa (xem `scale-rail.tsx`), và thanh đó đã có
       khoảng đệm của nó. Tiêu đề chung "Khám phá tương tác" cũng bỏ: ba
       thế giới tự mang tiêu đề của chúng, một tiêu đề nữa ở trên là tầng
       chữ thứ hai nói lại cùng một điều. Tên mục vẫn giữ cho trình đọc
       màn hình qua `aria-label` và cho neo `#kham-pha-tuong-tac` cũ. */
    <section
      id="kham-pha-tuong-tac"
      aria-label={t("title")}
      className="container-page mt-12 scroll-mt-24"
    >
      {WORLDS.map((world) => {
        const cards = WORLD_ORDER[world.id]
          .map((id) => CARDS.find((card) => card.id === id))
          .filter((card): card is ExploreCard => Boolean(card));
        return (
          <div
            key={world.id}
            id={`world-${world.id}`}
            className="mt-14 scroll-mt-24 first:mt-0"
          >
            {/* Đầu mục thế giới: tên + một dòng mô tả + chip khoảng kích
                thước. Chip là phần của khung hành trình, không phải trang
                trí — nó nói thế giới này nằm ở đâu trên thang 10⁻¹⁰ →
                10²⁶ m mà thanh hành trình vừa vẽ. */}
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl font-bold tracking-tight">
                  <span aria-hidden className="mr-2.5">
                    {world.icon}
                  </span>
                  {tj(`worlds.${world.id}.name`)}
                </h2>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  {tj(`worlds.${world.id}.desc`)}
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold tracking-wide text-white/65">
                {tj(`worlds.${world.id}.range`)}
              </span>
            </div>

            {/* Dưới `sm` các thẻ xếp CỘT DỌC một cột, từ `sm` trở lên là
                lưới. Đã thử hàng cuộn ngang + snap theo brief 2026-12-04
                (PR #215): trên màn hình thật 375px mỗi thẻ rộng 80–86% nên
                thẻ kề bên bị cắt cụt ở mép phải mà không có dấu hiệu nào
                cho biết kéo ngang được — Linh xem bản live và báo thẳng là
                lỗi hiển thị chiều 04/12, nên bỏ. Xếp dọc dài hơn, nhưng
                thẻ nào cũng trọn vẹn và thứ tự đọc giống hệt lưới máy
                tính. */}
            <StaggerGroup className="grid grid-cols-1 gap-4 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-12">
              {cards.map((card) => (
                <StaggerItem
                  key={card.id}
                  className={cn(
                    card.feature && "sm:col-span-2 lg:col-span-2",
                    /* Thẻ span 12 sinh ra để kín MỘT HÀNG ở `xl`; cho nó
                       kín hàng ở cả `sm`/`lg`, nếu không nó chỉ chiếm
                       1/2–1/3 hàng và để lại một lỗ trống cạnh mình —
                       lộ rõ từ khi vi mô chỉ còn hai thẻ (2026-12-07). */
                    card.span === 12 && "sm:col-span-2 lg:col-span-3",
                    SPAN_CLASS[card.span],
                  )}
                >
            <CardLink
              card={card}
              /* Quầng sáng xanh khi rê chuột, thay cho `shadow-2xl` đen.

                 Bóng đen trên nền tối gần như không thấy, nên card cũ nâng lên
                 mà không có gì đi kèm. Quầng xanh accent thì tách khỏi nền và
                 nói "cái này bấm được".

                 `-translate-y-1.5` = 6px. KHÔNG nâng cao hơn: transform trên
                 thẻ cha tạo containing block cho mọi con `position: fixed` —
                 đúng cái đã làm hỏng nút toàn màn hình của Aladin hồi trước.
                 Ở đây an toàn vì card chỉ chứa ảnh và chữ, nhưng ai thêm một
                 lớp phủ `fixed` vào trong card thì phải đọc lại chỗ này. */
              className={cn(
                "group relative flex h-full flex-col justify-end overflow-hidden rounded-3xl border border-white/10 bg-[#05070f] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,border-color,box-shadow] duration-300 ease-out focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none",
                /* Ba nấc chiều cao theo đúng mockup hành trình 2026-12-07:
                   chủ lực 360px (lên 400px từ `lg`, nơi nó nằm cạnh thẻ
                   span 5 trong cùng hàng), thẻ thường 300px, thẻ khái niệm
                   288px. `shadow-[inset...]` ở class gốc là vệt sáng mép
                   trên kiểu kính — bóng inset duy nhất, vì bóng quầng rê
                   chuột bên dưới sẽ thay nó khi hover (cùng một thuộc tính
                   box-shadow, hover thắng). */
                card.soon
                  ? "min-h-[18rem]"
                  : card.feature
                    ? "min-h-[22.5rem] lg:min-h-[25rem]"
                    : "min-h-[18.75rem]",
                /* Thẻ khái niệm không bấm được thì không nâng, không phát
                   sáng khi rê chuột — hiệu ứng đó là lời hứa "bấm được". */
                !card.soon &&
                  "hover:-translate-y-1.5 hover:border-white/30 hover:shadow-[0_20px_55px_-18px_rgba(56,189,248,0.45)]",
              )}
            >
              {/* Ảnh sáng hơn hẳn: opacity 55% → 72%, cộng `brightness-110`.

                  Ở mức cũ, bốn trong sáu ảnh tối tới mức phải đọc tiêu đề mới
                  biết card nói về cái gì — trong khi cả điểm của một khối ảnh
                  lớn là nhận ra chủ thể trước khi đọc. Chữ vẫn đọc được vì lớp
                  phủ dọc bên dưới giữ nguyên độ đặc ở ĐÁY, nơi có chữ; chỉ
                  phần trên của card sáng lên. */}
              <AssetImage
                src={card.image}
                alt=""
                sizes={
                  card.feature
                    ? "(min-width: 1280px) 58vw, (min-width: 1024px) 66vw, (min-width: 640px) 100vw, 100vw"
                    : "(min-width: 1280px) 42vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                }
                className={cn(
                  "object-cover brightness-110 transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.05]",
                  card.lightScrim
                    ? "opacity-90 group-hover:opacity-100"
                    : "opacity-[0.72] group-hover:opacity-90",
                )}
                style={card.imagePosition ? { objectPosition: card.imagePosition } : undefined}
              />

              {/* Hai lớp phủ chồng nhau: một lớp dọc cho chữ ở đáy luôn đọc
                  được bất kể ảnh sáng tối thế nào, một lớp màu nhận dạng rất
                  nhạt để sáu card không thành sáu ô xám giống nhau.

                  Lớp dọc giữ `from-[#05070f]` đặc ở đáy — đó là thứ bảo đảm
                  tương phản chữ, và nó KHÔNG được nới. Phần nới là khúc giữa
                  và trên: /75 → /55 và /15 → /0, để chủ thể trong ảnh lộ ra.

                  `lightScrim` dời điểm giữa xuống thấp hơn và hết phủ sớm hơn:
                  nửa trên gần như trong, đáy đặc y hệt — chữ không mất tương
                  phản, chỉ mô hình phía trên hiện rõ. */}
              <div
                aria-hidden
                className={cn(
                  "absolute inset-0",
                  /* Thẻ chủ lực dùng lớp phủ RIÊNG (brief Bento 2026-12-07):
                     đáy gần như đặc hẳn (97%) để khối chữ lớn ngồi yên, và
                     điểm giữa nâng lên 80% nhưng chốt ở 35% chiều cao — khúc
                     giữa của ảnh được thả ra thay vì bị điểm /55 cũ đè mờ
                     đúng vùng sáng nhất của tinh vân. */
                  card.feature
                    ? "bg-gradient-to-t from-[#03050c]/[0.97] via-[#03050c]/80 via-35% to-transparent"
                    : "bg-gradient-to-t from-[#05070f] via-[#05070f]/55 to-transparent",
                  !card.feature && card.lightScrim && "from-15% via-45% to-80%",
                )}
              />
              <div
                aria-hidden
                className="absolute inset-0 opacity-25 mix-blend-soft-light transition-opacity duration-300 group-hover:opacity-40"
                style={{
                  background: `radial-gradient(120% 90% at 20% 0%, ${card.accent}, transparent 70%)`,
                }}
              />

              {card.soon && (
                <span className="absolute top-4 right-4 z-10 rounded-full border border-primary/50 bg-black/50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-primary backdrop-blur-sm">
                  {t("soonBadge")}
                </span>
              )}

              <div className="relative">
                {/* Icon nhích lên và sáng viền khi rê chuột — chuyển động nhỏ
                    nhất còn nhận ra được. Dùng transform chứ không đổi kích
                    thước hộp, nên không có lượt bố cục lại nào. */}
                <span
                  aria-hidden
                  className="inline-flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-xl backdrop-blur-md transition-[transform,border-color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:border-white/35"
                >
                  {card.icon ? <card.icon className="size-5 text-white/90" /> : card.emoji}
                </span>

                {/* Tiêu đề thẻ chủ lực lớn hẳn (brief Bento 2026-12-07):
                    trước đây nó bằng cỡ MỌI thẻ khác (text-xl) — đó là lỗi
                    phân cấp thật của lưới, không phải ảnh tối. `leading` nới
                    riêng cho chữ serif lớn có dấu tiếng Việt chồng hai tầng. */}
                <h3
                  className={cn(
                    "mt-3 font-display font-bold text-white",
                    card.feature ? "text-4xl leading-[1.15] lg:text-[2.6rem]" : "text-xl",
                  )}
                >
                  {t(`cards.${card.id}.title`)}
                </h3>
                <p
                  className={cn(
                    "mt-1.5 leading-relaxed",
                    card.feature
                      ? "line-clamp-3 text-base text-white/85"
                      : card.soon
                        ? "line-clamp-3 text-sm text-white/70"
                        : "line-clamp-2 text-sm text-white/70",
                  )}
                >
                  {t(`cards.${card.id}.body`)}
                </p>

                {/* Dòng dữ liệu: hai mẩu, đều là sự thật KIỂM ĐƯỢC về chính mô
                    hình đó — 8 hành tinh, 4 nhánh xoắn — chứ
                    không phải con số quảng cáo. Bản mô tả đề nghị "200+ vệ
                    tinh" cho Hệ Mặt Trời và "cập nhật gần thời gian thực" cho
                    Trái Đất L1; cả hai đều sai: mô hình có 7 vệ tinh, và NASA
                    công bố ảnh EPIC chậm chừng ba ngày — chính lý do tiêu đề
                    thẻ đó đã phải đổi trước đây. */}
                {/* Từ brief Bento 2026-12-07, hai mẩu dữ liệu render thành
                    CHIP kính (nền đen mờ + blur + viền nhạt) thay cho dòng
                    chữ chấm cách ở white/45 — bản cũ đọc như chú thích nhỏ
                    bị bỏ qua, chip đọc như "thông số của hiện vật". Sự thật
                    trong chip không đổi, cách tính số cũng không đổi. */}
                <ul className="mt-3 flex flex-wrap items-center gap-1.5">
                  {(["metaA", "metaB"] as const).map((key) => (
                    <li
                      key={key}
                      className="rounded-full border border-white/[0.12] bg-black/50 px-2.5 py-1 text-[11px] text-white/75 backdrop-blur-md"
                    >
                      {t(`cards.${card.id}.${key}`, {
                        count: card.metaCount ?? SKY_MAP_DESTINATIONS,
                        pieces: PIECE_COUNT,
                        systems: SYSTEM_IDS.length,
                      })}
                    </li>
                  ))}
                </ul>

                {/* Thẻ khái niệm KHÔNG còn dòng chữ ở ô CTA (bỏ 2026-12-07):
                    huy hiệu SẮP CÓ ở góc đã nói đúng điều dòng "Đang xây
                    dựng" nói — hai lần cùng một thông tin trên một thẻ nhỏ
                    là thừa. Khoá `cta` của bốn thẻ này vẫn nằm trong tệp
                    ngôn ngữ (không ai render nữa) để không đụng parity.

                    Mọi thẻ thật dùng MỘT động từ "Khám phá" (chốt ở tệp
                    ngôn ngữ, brief Bento 2026-12-07): trước đó 9 thẻ dùng
                    8 cách gọi khác nhau — "Mở bản đồ", "Bắt đầu", "Xem
                    trực tiếp"… — trong khi tiêu đề ngay trên đã nêu đích
                    đến; động từ riêng cho từng công cụ chỉ thêm chữ. */}
                {!card.soon && (
                  <span
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold transition-transform duration-300 ease-out group-hover:translate-x-1"
                    style={{ color: card.accent }}
                  >
                    {t(`cards.${card.id}.cta`)}
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </div>
                </CardLink>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        );
      })}

      {/* KHÔNG có CTA "xem tất cả" ở cuối mục.

          Đã thử một nút dẫn tới `/models`, và nó bị gỡ. Lý do gốc vẫn đứng:
          các thẻ trên đây ĐÃ LÀ toàn bộ công cụ tương tác của site, còn
          `/models` chỉ liệt kê ba mô hình quy mô — một nút "xem tất cả" dẫn
          tới chỗ có ÍT hơn là lời hứa hụt.

          Brief định vị 2026-12-04 đề xuất lại nút này ở đầu mục; mockup đã
          vẽ kèm, và Linh chốt bỏ nó lần nữa ("bỏ xem tất cả", 2026-12-04)
          sau khi thấy mẫu. Muốn có nút đó thật thì trước hết phải có một
          trang liệt kê đủ mọi trải nghiệm. Đừng lắp nút trước rồi tìm chỗ
          cho nó trỏ tới. */}
    </section>
  );
}
