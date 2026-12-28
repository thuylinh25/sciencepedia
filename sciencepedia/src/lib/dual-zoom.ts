/**
 * Thu phóng hai chiều — toán thang log dùng chung cho chế độ `?mode=dual`
 * của trang /zoom.
 *
 * Ý tưởng (reel Lens Scientific chủ sản phẩm gửi 2026-12-14): bắt đầu ở
 * tầm con người, màn hình chia đôi — một phía phóng RA tới rìa vũ trụ
 * quan sát được, một phía phóng VÀO tới giới hạn hiểu biết — và hai phía
 * chạy CÙNG MỘT TỐC ĐỘ theo thang logarit. Chủ sản phẩm chốt khi duyệt
 * mockup: "giữ đúng cùng tốc độ", không nắn để hai cảnh đẹp trùng nhau.
 *
 * Hệ quả trung thực của cùng tốc độ: hai chiều không dài bằng nhau.
 * Phía ra đi ~26,7 bậc độ lớn (1,7 m → 8,8×10²⁶ m), phía vào chỉ ~18,2
 * bậc (1,7 m → 10⁻¹⁸ m). Phía vào chạm đích ở giây ~18 rồi DỪNG CHỜ
 * trong khi phía ra còn đi tiếp ~8 giây nữa. Sự bất đối xứng đó là điểm
 * của cả tác phẩm, không phải lỗi cần giấu: "ta nhìn ra xa được hơn
 * nhìn vào sâu".
 *
 * Một tham số duy nhất lái cả hai phía: `d` = số bậc độ lớn đã đi từ
 * con người. Số mũ phía ra = log₁₀(1,7) + d; số mũ phía vào =
 * log₁₀(1,7) − min(d, IN_SPAN). Vì cùng một `d`, hai phía luôn cách
 * con người đúng một khoảng log bằng nhau — cho tới khi phía vào chạm
 * giới hạn và đứng yên.
 *
 * Kích thước các trạm phía ra lấy lại từ `zoom-levels.ts` (cùng con số
 * hành trình bốn cấp đang dùng) để hai chế độ không bao giờ nói hai
 * thang khác nhau. Cảnh vẽ là minh hoạ cách điệu, không theo tỉ lệ
 * trong khung — kích thước và thang log mới là phần thật, và giao diện
 * ghi rõ điều đó.
 */

import { ZOOM_LEVELS } from "@/lib/zoom-levels";

/** Mốc bắt đầu của cả hai phía: một con người cao 1,7 m. */
export const HUMAN_METRES = 1.7;

/** Đích phía ra: đường kính vũ trụ quan sát được, cùng số với zoom-levels. */
export const OUT_END_METRES = 8.8e26;

/** Đích phía vào: giới hạn đo hiện tại với quark, nhỏ hơn 10⁻¹⁸ m. */
export const IN_END_METRES = 1e-18;

/** Tốc độ chung của hai phía, bậc độ lớn mỗi giây. */
export const ORDERS_PER_SECOND = 1;

const LOG_HUMAN = Math.log10(HUMAN_METRES);

/** Số bậc phía ra phải đi: log₁₀(8,8×10²⁶ / 1,7) ≈ 26,71. */
export const OUT_SPAN = Math.log10(OUT_END_METRES) - LOG_HUMAN;

/** Số bậc phía vào phải đi: log₁₀(1,7 / 10⁻¹⁸) ≈ 18,23. */
export const IN_SPAN = LOG_HUMAN - Math.log10(IN_END_METRES);

/** Toàn bộ chuyến đi dài bằng phía dài hơn — phía ra. */
export const TOTAL_ORDERS = OUT_SPAN;

function clampD(d: number): number {
  return Math.min(Math.max(d, 0), TOTAL_ORDERS);
}

/** Số mũ log₁₀(mét) phía ra tại khoảng đã đi `d`. */
export function outExponent(d: number): number {
  return LOG_HUMAN + clampD(d);
}

/**
 * Số mũ log₁₀(mét) phía vào tại khoảng đã đi `d`. Sau khi chạm giới
 * hạn hiểu biết (d ≥ IN_SPAN) số mũ đứng yên ở −18: phía vào dừng chờ.
 */
export function inExponent(d: number): number {
  return LOG_HUMAN - Math.min(clampD(d), IN_SPAN);
}

/** Phía vào đã chạm giới hạn hiểu biết và đang dừng chờ hay chưa. */
export function inHeld(d: number): boolean {
  return clampD(d) >= IN_SPAN;
}

/** Cả chuyến đi đã kết thúc (phía ra tới đích) hay chưa. */
export function dualFinished(d: number): boolean {
  return clampD(d) >= TOTAL_ORDERS;
}

/** Giây đã trôi qua tại khoảng đã đi `d`, với tốc độ chung. */
export function elapsedSeconds(d: number): number {
  return clampD(d) / ORDERS_PER_SECOND;
}

/** Giây còn lại tới khi phía ra về đích. */
export function remainingSeconds(d: number): number {
  return (TOTAL_ORDERS - clampD(d)) / ORDERS_PER_SECOND;
}

export type DualStop = {
  id: string;
  name: string;
  nameEn: string;
  /** Kích thước đặc trưng quy ra mét — vị trí của trạm trên thang log. */
  metres: number;
  /** Dòng chú thích dưới tên trạm trong khung cảnh. */
  caption: string;
  captionEn: string;
  /** Trang chi tiết tương ứng, nếu có. */
  href?: string;
  /** Trạm đích của hiểu biết: vẽ đứt nét vàng, khác các trạm thường. */
  limit?: boolean;
  /** Giải thích ngắn cho panel thông tin (song ngữ, kiểm chứng được). */
  explain: string;
  explainEn: string;
  /** Một sự kiện thú vị, chuẩn kiến thức phổ thông, có ghi xấp xỉ. */
  fact: string;
  factEn: string;
  /**
   * Cảnh là mô hình minh hoạ (nguyên tử/hạt nhân/proton/quark) chứ
   * không phải cấu trúc đo được trực tiếp — panel ghi rõ điều này.
   */
  illustrative?: boolean;
};

function levelMetres(id: string): number {
  const level = ZOOM_LEVELS.find((l) => l.id === id);
  if (!level) throw new Error(`dual-zoom: thiếu cấp ${id} trong zoom-levels`);
  return level.metres;
}

/**
 * Các trạm phía ra, từ con người ra ngoài. Bốn trạm sau là bốn cấp của
 * hành trình thu phóng, đi ngược chiều và lấy đúng kích thước ở đó.
 */
export const OUT_STOPS: DualStop[] = [
  {
    id: "human",
    name: "Con người",
    nameEn: "A human",
    metres: HUMAN_METRES,
    caption: "Cao 1,7 m — điểm bắt đầu của cả hai cú thu phóng",
    captionEn: "1.7 m tall — where both zooms begin",
    explain: "Mốc bắt đầu của cả hai cú thu phóng: mọi khoảng cách trên thang đều tính từ tầm vóc con người.",
    explainEn: "The starting point of both zooms: every distance on the scale is measured from human size.",
    fact: "Cơ thể người gồm khoảng 37 nghìn tỉ tế bào.",
    factEn: "The human body contains roughly 37 trillion cells.",
    href: "/human-atlas",
  },
  {
    id: "earth",
    name: "Trái Đất",
    nameEn: "Earth",
    metres: levelMetres("earth"),
    caption: "Đường kính 12.756 km",
    captionEn: "12,756 km across",
    explain: "Hành tinh quê nhà — trạm đầu tiên phía ra, lớn hơn con người khoảng bảy triệu lần theo đường kính.",
    explainEn: "Our home planet — the first outward stop, about seven million times wider than a human is tall.",
    fact: "Khoảng 71% bề mặt Trái Đất được đại dương bao phủ.",
    factEn: "About 71% of Earth's surface is covered by ocean.",
    href: "/earth-live",
  },
  {
    id: "solar-system",
    name: "Hệ Mặt Trời",
    nameEn: "The Solar System",
    metres: levelMetres("solar-system"),
    caption: "Đường kính quỹ đạo Hải Vương tinh ~9 tỉ km",
    captionEn: "Neptune's orbit spans ~9 billion km",
    explain: "Mặt Trời và tám hành tinh; trạm này lấy đường kính quỹ đạo Hải Vương tinh làm kích thước đặc trưng.",
    explainEn: "The Sun and eight planets; this stop uses the diameter of Neptune's orbit as its characteristic size.",
    fact: "Mặt Trời chiếm khoảng 99,86% khối lượng của toàn Hệ Mặt Trời.",
    factEn: "The Sun holds about 99.86% of the Solar System's mass.",
    href: "/solar-system",
  },
  {
    id: "milky-way",
    name: "Ngân Hà",
    nameEn: "The Milky Way",
    metres: levelMetres("milky-way"),
    caption: "Đường kính 105.000 năm ánh sáng · chứa 100–400 tỉ ngôi sao",
    captionEn: "105,000 light-years across · 100–400 billion stars",
    explain: "Thiên hà xoắn ốc chứa Hệ Mặt Trời; Mặt Trời nằm ở một nhánh xoắn, cách tâm khoảng 26.700 năm ánh sáng.",
    explainEn: "The spiral galaxy containing the Solar System; the Sun sits in a spiral arm about 26,700 light-years from the centre.",
    fact: "Mặt Trời mất khoảng 230 triệu năm để quay một vòng quanh tâm Ngân Hà.",
    factEn: "The Sun takes about 230 million years to orbit the Milky Way's centre once.",
    href: "/milky-way",
  },
  {
    id: "galaxy-group",
    name: "Nhóm thiên hà địa phương",
    nameEn: "The Local Group",
    // Nhóm Địa phương rộng khoảng 10 triệu năm ánh sáng
    // (10^7 ly x 9,46x10^15 m/ly ~ 9,5x10^22 m) — giá trị đặc trưng
    // được dùng phổ biến cho đường kính của nhóm.
    metres: 9.5e22,
    caption: "Rộng khoảng 10 triệu năm ánh sáng · hơn 80 thiên hà, phần lớn là thiên hà lùn",
    captionEn: "About 10 million light-years across · over 80 galaxies, most of them dwarfs",
    explain: "Cụm thiên hà chứa Ngân Hà và thiên hà Andromeda, bị trọng lực giữ lại với nhau thay vì bị giãn nở vũ trụ kéo xa.",
    explainEn: "The galaxy group containing the Milky Way and Andromeda, held together by gravity instead of being pulled apart by cosmic expansion.",
    fact: "Andromeda đang tiến về phía Ngân Hà và hai thiên hà dự kiến sẽ sáp nhập sau khoảng 4–5 tỉ năm nữa.",
    factEn: "Andromeda is moving toward the Milky Way, and the two galaxies are expected to merge in about 4–5 billion years.",
    href: "/space-map",
  },
  {
    id: "universe",
    name: "Vũ trụ quan sát được",
    nameEn: "The observable universe",
    metres: levelMetres("universe"),
    caption: "Đường kính 93 tỉ năm ánh sáng — rìa của mọi thứ ta nhìn thấy",
    captionEn: "93 billion light-years across — the edge of everything we can see",
    explain: "Phần vũ trụ mà ánh sáng đã kịp tới được chỗ ta — không phải toàn bộ vũ trụ, mà là chân trời quan sát của ta.",
    explainEn: "The part of the universe whose light has had time to reach us — not the whole universe, but our observable horizon.",
    fact: "Vũ trụ quan sát được rộng 93 tỉ năm ánh sáng dù vũ trụ mới khoảng 13,8 tỉ năm tuổi, vì không gian đã giãn nở trong lúc ánh sáng đi.",
    factEn: "The observable universe is 93 billion light-years across even though the universe is about 13.8 billion years old, because space expanded while the light travelled.",
    href: "/universe",
  },
];

/**
 * Các trạm phía vào, từ lòng bàn tay xuống. Kích thước là đường kính
 * đặc trưng; trạm cuối không phải một vật mà là giới hạn đo: quark nhỏ
 * hơn 10⁻¹⁸ m và chưa thấy cấu trúc nào bên trong.
 */
export const IN_STOPS: DualStop[] = [
  {
    id: "palm",
    name: "Lòng bàn tay",
    nameEn: "The palm",
    metres: HUMAN_METRES,
    caption: "Cú phóng vào bắt đầu từ đây",
    captionEn: "The inward zoom begins here",
    explain: "Cú phóng vào bắt đầu từ lòng bàn tay — nơi reel gốc bắt đầu, và là bề mặt cơ thể gần mắt ta nhất.",
    explainEn: "The inward zoom begins in the palm — where the original reel began, and the body surface closest to our eyes.",
    fact: "Vân tay của mỗi người là duy nhất, kể cả giữa hai anh em sinh đôi cùng trứng.",
    factEn: "Every person's fingerprints are unique, even between identical twins.",
  },
  {
    id: "organ",
    name: "Cơ quan",
    nameEn: "An organ",
    // Tim người dài khoảng 12 cm — cơ quan đặc trưng ở thang 0,1 m.
    metres: 0.12,
    caption: "Trái tim dài khoảng 12 cm — cơ quan ở thang một phần mười mét",
    captionEn: "The heart is about 12 cm long — an organ at the tenth-of-a-metre scale",
    explain: "Giữa cơ thể và tế bào là các cơ quan: những cấu trúc gồm nhiều loại mô phối hợp làm một việc, như tim bơm máu.",
    explainEn: "Between the body and the cell sit organs: structures of several tissue types working together at one job, like the heart pumping blood.",
    fact: "Tim người đập khoảng 100.000 lần mỗi ngày.",
    factEn: "The human heart beats about 100,000 times a day.",
    href: "/human-atlas",
  },
  {
    id: "cell",
    name: "Tế bào",
    nameEn: "A cell",
    metres: 1e-5,
    caption: "Đường kính ~10 micromét — một tế bào động vật điển hình",
    captionEn: "~10 micrometres across — a typical animal cell",
    explain: "Đơn vị sống nhỏ nhất: một tế bào động vật điển hình rộng khoảng 10 micromét, chứa nhân và các bào quan.",
    explainEn: "The smallest unit of life: a typical animal cell is about 10 micrometres across, holding a nucleus and organelles.",
    fact: "Hồng cầu người chỉ rộng 7–8 micromét và không có nhân.",
    factEn: "A human red blood cell is only 7–8 micrometres across and has no nucleus.",
    href: "/micro-world",
  },
  {
    id: "dna",
    name: "DNA",
    nameEn: "DNA",
    metres: 2e-9,
    caption: "Sợi xoắn kép rộng ~2 nanômét",
    captionEn: "The double helix is ~2 nanometres wide",
    explain: "Phân tử mang thông tin di truyền; bề rộng sợi xoắn kép khoảng 2 nanômét.",
    explainEn: "The molecule carrying genetic information; the double helix is about 2 nanometres wide.",
    fact: "DNA trong một tế bào người, nếu kéo thẳng, dài khoảng 2 mét.",
    factEn: "The DNA in one human cell, stretched out, would be about 2 metres long.",
    href: "/micro-world/dna",
  },
  {
    id: "molecule",
    name: "Phân tử",
    nameEn: "A molecule",
    // Phân tử nước rộng khoảng 0,28 nm (đường kính động học ~2,65 angstrom).
    metres: 2.8e-10,
    caption: "Phân tử nước rộng khoảng 0,28 nanômét — hai nguyên tử hiđrô gắn với một nguyên tử oxy",
    captionEn: "A water molecule is about 0.28 nanometres across — two hydrogen atoms bonded to one oxygen",
    explain: "Phân tử là nhóm nguyên tử gắn với nhau bằng liên kết hoá học; nước là phân tử nhỏ quen thuộc nhất.",
    explainEn: "A molecule is a group of atoms held together by chemical bonds; water is the most familiar small molecule.",
    fact: "Phân tử nước không thẳng: hai liên kết của nó tạo góc khoảng 104,5 độ.",
    factEn: "The water molecule is bent: its two bonds form an angle of about 104.5 degrees.",
    href: "/reaction-lab",
    illustrative: true,
  },
  {
    id: "atom",
    name: "Nguyên tử",
    nameEn: "An atom",
    metres: 1e-10,
    caption: "Đường kính ~0,1 nanômét · gần như toàn khoảng trống",
    captionEn: "~0.1 nanometres across · almost entirely empty space",
    href: "/electron-configuration",
    explain: "Đơn vị của nguyên tố hoá học: hạt nhân ở tâm, electron ở vùng bao quanh. Hình vẽ là mô hình minh hoạ — electron không chạy trên quỹ đạo tròn cố định.",
    explainEn: "The unit of a chemical element: a nucleus at the centre with electrons in the region around it. The drawing is an illustrative model — electrons do not travel on fixed circular orbits.",
    fact: "Nguyên tử gần như toàn khoảng trống: hạt nhân chỉ chiếm một phần rất nhỏ thể tích của nó.",
    factEn: "An atom is almost entirely empty space: its nucleus occupies only a tiny fraction of its volume.",
    illustrative: true,
  },
  {
    id: "nucleus",
    name: "Hạt nhân",
    nameEn: "The nucleus",
    metres: 1e-14,
    caption: "Đường kính ~10 femtômét — nhỏ hơn nguyên tử khoảng 10.000 lần",
    captionEn: "~10 femtometres across — some 10,000 times smaller than the atom",
    explain: "Cụm proton và neutron ở tâm nguyên tử, rộng khoảng 10 femtômét ở nguyên tử trung bình. Hình vẽ là mô hình minh hoạ.",
    explainEn: "The cluster of protons and neutrons at an atom's centre, about 10 femtometres across in a typical atom. The drawing is an illustrative model.",
    fact: "Hạt nhân chứa hơn 99,97% khối lượng của nguyên tử.",
    factEn: "The nucleus contains over 99.97% of an atom's mass.",
    illustrative: true,
  },
  {
    id: "proton",
    name: "Proton",
    nameEn: "A proton",
    metres: 1.7e-15,
    caption: "Đường kính ~1,7 femtômét — ba quark bị giữ chặt bên trong",
    captionEn: "~1.7 femtometres across — three quarks held tight inside",
    explain: "Hạt ở trong hạt nhân, gồm hai quark up và một quark down bị gluon giữ chặt. Hình vẽ là mô hình minh hoạ.",
    explainEn: "A particle inside the nucleus, made of two up quarks and one down quark held tight by gluons. The drawing is an illustrative model.",
    fact: "Phần lớn khối lượng proton đến từ năng lượng của gluon, không phải từ khối lượng nghỉ của ba quark.",
    factEn: "Most of a proton's mass comes from gluon energy, not from the rest mass of its three quarks.",
    illustrative: true,
  },
  {
    id: "quark-limit",
    name: "Quark — giới hạn hiểu biết",
    nameEn: "Quarks — the limit of knowledge",
    metres: IN_END_METRES,
    caption: "Nhỏ hơn 10⁻¹⁸ m — chưa đo được cấu trúc nào nhỏ hơn",
    captionEn: "Smaller than 10⁻¹⁸ m — no smaller structure has ever been measured",
    explain: "Quark là hạt cơ bản trong Mô hình Chuẩn; thực nghiệm chưa thấy cấu trúc nào bên trong chúng ở thang nhỏ hơn 10⁻¹⁸ m. Đây là giới hạn đo, không phải một vật có kích thước đó.",
    explainEn: "Quarks are elementary particles in the Standard Model; experiments have found no structure inside them below 10⁻¹⁸ m. This is a measurement limit, not an object of that size.",
    fact: "Nếu quark có cấu trúc bên trong, nó phải nhỏ hơn khoảng một phần nghìn đường kính proton.",
    factEn: "If quarks have internal structure, it must be smaller than about a thousandth of a proton's diameter.",
    illustrative: true,
    limit: true,
  },
];

/** Khoảng log từ con người tới một trạm: giá trị `d` khi tới trạm đó. */
export function stopDistance(stop: DualStop): number {
  return Math.abs(Math.log10(stop.metres) - LOG_HUMAN);
}

/** Số mũ nguyên hiển thị trên chip của trạm: 8,8×10²⁶ m → 27. */
export function stopExponent(stop: DualStop): number {
  return Math.round(Math.log10(stop.metres));
}

export type SceneBlend = {
  stop: DualStop;
  /** Độ mờ 0–1 của cảnh trạm này tại vị trí hiện tại. */
  opacity: number;
  /** Hệ số phóng của cảnh so với khung chuẩn. */
  scale: number;
};

/**
 * (Từ 2026-12-28 hình là phim liền mạch; hàm này chỉ còn quyết định lúc
 * nào ĐỔI TÊN trạm, qua `dominantStop`. Mốc chữ của phim cũng theo nó.)
 *
 * Hai cảnh cần vẽ cho một phía tại khoảng đã đi `d`, cùng độ mờ và hệ
 * số phóng của chúng — hoà mờ giữa hai trạm kề nhau như hành trình bốn
 * cấp vẫn làm, không giả vờ một cảnh liên tục theo tỉ lệ thật.
 *
 * `side` quyết định chiều phóng của cảnh đang rời đi: phía ra, vật vừa
 * qua thu nhỏ lại phía sau; phía vào, cấu trúc vừa qua phình ra quá
 * khung. Cảnh sắp tới ở cả hai phía đều lớn dần từ nhỏ.
 */
export function sceneBlend(
  stops: DualStop[],
  d: number,
  side: "out" | "in",
): SceneBlend[] {
  const span = side === "out" ? OUT_SPAN : IN_SPAN;
  const travelled = Math.min(clampD(d), span);
  const distances = stops.map(stopDistance);

  // Đoạn [i, i+1] chứa vị trí hiện tại; kẹp ở hai đầu.
  let i = 0;
  while (i < stops.length - 2 && travelled >= distances[i + 1]) i += 1;
  const from = stops[i];
  const to = stops[i + 1];
  const gap = distances[i + 1] - distances[i];
  const t = gap > 0 ? (travelled - distances[i]) / gap : 0;

  // Hoà mờ ở nửa sau của đoạn: trạm vừa qua giữ khung một lúc rồi mới
  // nhường cho trạm kế, thay vì mờ ngay khi vừa rời trạm.
  const fadeStart = 0.45;
  const raw = Math.min(Math.max((t - fadeStart) / (1 - fadeStart), 0), 1);
  const mix = raw * raw * (3 - 2 * raw); // smoothstep

  const drift = 0.14; // hệ số phóng mỗi bậc — gợi chuyển động, không phải tỉ lệ thật
  const fromScale =
    side === "out"
      ? Math.pow(10, -drift * (travelled - distances[i]))
      : Math.pow(10, drift * (travelled - distances[i]));
  const toScale = Math.pow(10, -drift * (distances[i + 1] - travelled));

  const clampScale = (s: number) => Math.min(Math.max(s, 0.3), 3);
  const blends: SceneBlend[] = [
    { stop: from, opacity: 1 - mix, scale: clampScale(fromScale) },
  ];
  if (mix > 0) {
    blends.push({ stop: to, opacity: mix, scale: clampScale(toScale) });
  }
  return blends;
}

/**
 * Trạm đang chiếm khung theo hoà mờ — chú thích và chip "đang ở đây"
 * theo trạm này, để chữ không gọi tên một cảnh chưa hiện rõ (giữa
 * Trái Đất và Hệ Mặt Trời, cảnh còn là Trái Đất thu nhỏ dù trạm gần
 * nhất theo khoảng log đã là Hệ Mặt Trời).
 */
export function dominantStop(
  stops: DualStop[],
  d: number,
  side: "out" | "in",
): DualStop {
  const blends = sceneBlend(stops, d, side);
  return blends.reduce((best, b) => (b.opacity > best.opacity ? b : best))
    .stop;
}

/**
 * Trạm gần nhất theo khoảng log, với phía vào đứng yên ở trạm giới hạn
 * một khi đã chạm đích.
 */
export function currentStop(
  stops: DualStop[],
  d: number,
  side: "out" | "in",
): DualStop {
  const span = side === "out" ? OUT_SPAN : IN_SPAN;
  const travelled = Math.min(clampD(d), span);
  let best = stops[0];
  let bestGap = Infinity;
  for (const stop of stops) {
    const gap = Math.abs(stopDistance(stop) - travelled);
    if (gap < bestGap) {
      bestGap = gap;
      best = stop;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Chế độ độc lập + tốc độ phát (nâng cấp 2026-12-14)                  */
/* ------------------------------------------------------------------ */

/**
 * Đồng bộ cùng tốc độ vẫn là MẶC ĐỊNH và là lõi trung thực của tác
 * phẩm (chủ sản phẩm chốt "giữ đúng cùng tốc độ"). Chế độ độc lập là
 * lựa chọn chủ động của người xem: mỗi phía có đầu phát riêng. Quay
 * lại đồng bộ thì hai phía khoá lại vào một khoảng log chung, lấy
 * khoảng của phía RA làm chuẩn (phía dài hơn, không bao giờ bị kẹp).
 */

export type DualMode = "sync" | "independent";
export type DualSide = "out" | "in";

/** Các tốc độ phát cho phép, nhân với 1 bậc/giây. */
export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

/** Khoảng đã đi của từng phía, mỗi phía tính theo thang của nó. */
export type DualState = { out: number; inn: number };

export function sideSpan(side: DualSide): number {
  return side === "out" ? OUT_SPAN : IN_SPAN;
}

/** Kẹp khoảng đã đi của một phía vào [0, span của phía đó]. */
export function clampSide(side: DualSide, d: number): number {
  return Math.min(Math.max(d, 0), sideSpan(side));
}

/** Số mũ log10(mét) của một phía tại khoảng riêng của nó. */
export function sideExponent(side: DualSide, d: number): number {
  const travelled = clampSide(side, d);
  return side === "out" ? LOG_HUMAN + travelled : LOG_HUMAN - travelled;
}

/**
 * Một phía đã tới đích của nó hay chưa. Dung sai nửa bước thanh tua
 * (0,01 bậc): kéo thanh tua tới cuối cho giá trị lượng tử hoá có thể
 * thấp hơn span một phần nghìn bậc, vẫn phải tính là hoàn thành.
 */
export function sideFinished(side: DualSide, d: number): boolean {
  return clampSide(side, d) >= sideSpan(side) - 0.005;
}

/**
 * Tiến trạng thái thêm `dtSeconds` giây ở `speed` lần tốc độ chuẩn.
 * Đồng bộ: một khoảng chung lái cả hai (phía vào kẹp ở giới hạn —
 * dừng chờ, đúng hành vi gốc). Độc lập: chỉ phía đang phát mới tiến;
 * phía đã về đích đứng yên ở trạng thái hoàn thành.
 */
export function advanceDual(
  state: DualState,
  dtSeconds: number,
  speed: PlaybackSpeed,
  mode: DualMode,
  playing: { out: boolean; inn: boolean },
): DualState {
  const step = Math.max(dtSeconds, 0) * ORDERS_PER_SECOND * speed;
  if (mode === "sync") {
    if (!playing.out && !playing.inn) return state;
    const d = clampSide("out", state.out + step);
    return { out: d, inn: Math.min(d, IN_SPAN) };
  }
  return {
    out: playing.out ? clampSide("out", state.out + step) : state.out,
    inn: playing.inn ? clampSide("in", state.inn + step) : state.inn,
  };
}

/** Khoá hai phía về đồng bộ: lấy khoảng phía ra làm khoảng chung. */
export function relockSync(state: DualState): DualState {
  const d = clampSide("out", state.out);
  return { out: d, inn: Math.min(d, IN_SPAN) };
}
