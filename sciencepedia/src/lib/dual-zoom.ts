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
    href: "/human-atlas",
  },
  {
    id: "earth",
    name: "Trái Đất",
    nameEn: "Earth",
    metres: levelMetres("earth"),
    caption: "Đường kính 12.756 km",
    captionEn: "12,756 km across",
    href: "/earth-live",
  },
  {
    id: "solar-system",
    name: "Hệ Mặt Trời",
    nameEn: "The Solar System",
    metres: levelMetres("solar-system"),
    caption: "Đường kính quỹ đạo Hải Vương tinh ~9 tỉ km",
    captionEn: "Neptune's orbit spans ~9 billion km",
    href: "/solar-system",
  },
  {
    id: "milky-way",
    name: "Ngân Hà",
    nameEn: "The Milky Way",
    metres: levelMetres("milky-way"),
    caption: "Đường kính 105.000 năm ánh sáng · chứa 100–400 tỉ ngôi sao",
    captionEn: "105,000 light-years across · 100–400 billion stars",
    href: "/milky-way",
  },
  {
    id: "universe",
    name: "Vũ trụ quan sát được",
    nameEn: "The observable universe",
    metres: levelMetres("universe"),
    caption: "Đường kính 93 tỉ năm ánh sáng — rìa của mọi thứ ta nhìn thấy",
    captionEn: "93 billion light-years across — the edge of everything we can see",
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
  },
  {
    id: "cell",
    name: "Tế bào",
    nameEn: "A cell",
    metres: 1e-5,
    caption: "Đường kính ~10 micromét — một tế bào động vật điển hình",
    captionEn: "~10 micrometres across — a typical animal cell",
    href: "/micro-world",
  },
  {
    id: "dna",
    name: "DNA",
    nameEn: "DNA",
    metres: 2e-9,
    caption: "Sợi xoắn kép rộng ~2 nanômét",
    captionEn: "The double helix is ~2 nanometres wide",
    href: "/micro-world/dna",
  },
  {
    id: "atom",
    name: "Nguyên tử",
    nameEn: "An atom",
    metres: 1e-10,
    caption: "Đường kính ~0,1 nanômét · gần như toàn khoảng trống",
    captionEn: "~0.1 nanometres across · almost entirely empty space",
  },
  {
    id: "nucleus",
    name: "Hạt nhân",
    nameEn: "The nucleus",
    metres: 1e-14,
    caption: "Đường kính ~10 femtômét — nhỏ hơn nguyên tử khoảng 10.000 lần",
    captionEn: "~10 femtometres across — some 10,000 times smaller than the atom",
  },
  {
    id: "proton",
    name: "Proton",
    nameEn: "A proton",
    metres: 1.7e-15,
    caption: "Đường kính ~1,7 femtômét — ba quark bị giữ chặt bên trong",
    captionEn: "~1.7 femtometres across — three quarks held tight inside",
  },
  {
    id: "quark-limit",
    name: "Quark — giới hạn hiểu biết",
    nameEn: "Quarks — the limit of knowledge",
    metres: IN_END_METRES,
    caption: "Nhỏ hơn 10⁻¹⁸ m — chưa đo được cấu trúc nào nhỏ hơn",
    captionEn: "Smaller than 10⁻¹⁸ m — no smaller structure has ever been measured",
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
