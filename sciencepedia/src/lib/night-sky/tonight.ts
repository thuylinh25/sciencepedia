import type {
  BodyName,
  BodyReport,
  MoonReport,
  SkyReport,
  StarReport,
} from "@/lib/night-sky/astro";
import { findCatalogEntry, type CatalogEntry } from "@/lib/night-sky/catalog";

/**
 * Mục gợi ý "Tối nay sẽ thấy" — hàm thuần xếp hạng các thiên thể
 * đáng xem trong ĐÊM của báo cáo panel, từ chính dữ kiện engine đã
 * tính (báo cáo hành tinh/Trăng của `astro.ts`, báo cáo sao qua
 * DefineStar, cấp sao tại thời điểm xem). Không một con số nào ở
 * đây tự nghĩ ra: giờ đẹp nhất là giờ qua kinh tuyến/mọc do engine
 * tìm, độ cao là độ cao tại lần qua kinh tuyến đó, câu lý do ghép từ
 * mẫu câu + sự kiện một dòng đã biên tập trong `catalog.ts`.
 *
 * ## Cửa sổ đêm
 *
 * Mọi ứng viên phải giao với khoảng tối của đêm đang xét:
 * `windowStart` là lúc trời tối hẳn (Mặt Trời xuống −18°) nếu mốc đó
 * còn ở phía trước, ngược lại là chính thời điểm neo của báo cáo;
 * `nightEnd` là lần Mặt Trời mọc tiếp theo. Thiên thể qua kinh
 * tuyến sau khi trời sáng (Sao Kim sao mai tháng 12/2026: đỉnh lúc
 * 08:53, sau bình minh 06:21) không bị loại — nó được gợi ý theo
 * giờ MỌC trước bình minh, điểm số giảm theo hệ số để không tranh
 * hạng với thiên thể đẹp nhất ngay trong đêm.
 *
 * ## Điểm số
 *
 * Chỉ để XẾP HẠNG nội bộ, không hiển thị: độ cao tại lần qua kinh
 * tuyến (trời cao = ít hơi nước, ít ô nhiễm sáng ở chân trời) +
 * độ sáng (cấp sao càng nhỏ càng dễ thấy) − phạt thiết bị (kính
 * thiên văn < ống nhòm < mắt thường). Sao và chòm sao chấm theo
 * cùng triết lý từ cấp sao danh mục.
 */

export type TonightEquipment = "naked-eye" | "binoculars" | "telescope";
export type TonightVisibility =
  | "very-easy"
  | "easy"
  | "challenging"
  | "patience";
export type TonightEntryKind =
  | "moon"
  | "planet"
  | "star"
  | "constellation"
  | "shower";

export type TonightEntry = {
  id: string;
  kind: TonightEntryKind;
  /** Id trong `catalog.ts` để bấm chọn trên khung trời; mưa sao
   *  băng trỏ tới chòm chứa điểm phát xạ. */
  catalogId: string | null;
  nameVi: string;
  nameEn: string;
  visibility: TonightVisibility;
  equipment: TonightEquipment;
  /** "culmination" = đẹp nhất lúc qua kinh tuyến; "rise" = thiên
   *  thể của rạng sáng, gợi ý theo giờ mọc; "peak" = mưa sao băng
   *  (bestTime khi đó là giờ mọc của điểm phát xạ, có thể null). */
  bestKind: "culmination" | "rise" | "peak";
  bestTime: Date | null;
  /** Giờ qua kinh tuyến — dòng phụ cho mục gợi ý theo giờ mọc. */
  culminationTime: Date | null;
  culminationAltDeg: number | null;
  /** Hướng tại lần qua kinh tuyến: Nam nếu xích vĩ ≤ vĩ độ người
   *  xem, ngược lại Bắc (qua kinh tuyến thì chỉ có hai hướng đó). */
  compassVi: string | null;
  compassEn: string | null;
  /** Mưa sao băng: ngày cực điểm danh nghĩa. */
  peakDate: Date | null;
  /** Mưa sao băng: đêm đang xét là đêm cực điểm (±1 ngày). */
  peakTonight?: boolean;
  magnitude: number | null;
  headlineVi: string;
  headlineEn: string;
  reasonVi: string;
  reasonEn: string;
  score: number;
};

export type TonightHighlight = {
  id: string;
  kind: "object" | "darkness" | "shower";
  /** Loại biểu tượng khi trình bày: kind của thiên thể nguồn, hoặc
   *  "darkness" cho dòng độ tối của đêm. */
  iconKind: TonightEntryKind | "darkness";
  catalogId: string | null;
  headlineVi: string;
  headlineEn: string;
  reasonVi: string;
  reasonEn: string;
};

export type TonightStarInput = {
  entry: CatalogEntry;
  report: StarReport;
};

export type TonightConstellationInput = {
  entry: CatalogEntry;
  report: StarReport;
};

export type TonightShowerInput = {
  id: string;
  nameVi: string;
  nameEn: string;
  radiantVi: string;
  radiantEn: string;
  radiantCatalogId: string | null;
  peak: Date;
  /** Dương = cực điểm ở phía trước, âm = vừa qua (từ events.ts). */
  daysToPeak: number;
  radiantRise: Date | null;
};

export type TonightInput = {
  /** Báo cáo mà panel đang hiển thị (ban ngày = báo cáo hoàng hôn). */
  report: SkyReport;
  /** Báo cáo Trăng dùng cho pha/độ sáng và dòng đêm không trăng —
   *  ban ngày lấy từ báo cáo giờ đang xem (giờ lặn của CHÍNH buổi
   *  tối nay), ban đêm trùng `report.moon`. */
  moon: MoonReport;
  /** Thời điểm neo của `report`. */
  anchor: Date;
  latitudeDeg: number;
  /** Cấp sao biểu kiến tại thời điểm xem cho Mặt Trăng + 7 hành
   *  tinh (từ `bodyMagnitudeDistance`). */
  magnitudes: ReadonlyMap<BodyName, number>;
  stars: readonly TonightStarInput[];
  constellations: readonly TonightConstellationInput[];
  shower: TonightShowerInput | null;
};

export type TonightDarkness = "moonless" | "bright" | "mixed";

export type TonightFeed = {
  entries: TonightEntry[];
  highlights: TonightHighlight[];
  moonPhaseNameVi: string;
  moonPhaseNameEn: string;
  moonIllumPct: number;
  /** Lúc trời tối hẳn của đêm đang xét; null khi báo cáo không cho
   *  (đã tối hẳn từ trước thời điểm neo, hoặc vùng cực). */
  darkTime: Date | null;
  darkness: TonightDarkness;
};

const HOUR_MS = 3_600_000;
const MAX_ENTRIES = 5;
/** Dưới độ cao qua kinh tuyến này, hơi nước và ô nhiễm sáng ở chân
 *  trời làm thiên thể mất hẳn vẻ đẹp — không gợi ý. */
const MIN_BODY_CULMINATION_DEG = 12;
const MIN_STAR_CULMINATION_DEG = 30;
const MIN_CONSTELLATION_CULMINATION_DEG = 35;
/** Trăng sáng dưới mức này thì không phải một "cảnh" để gợi ý —
 *  giá trị của nó nằm ở dòng đêm không trăng. */
const MIN_MOON_ILLUM_TO_FEATURE = 0.04;

const EQUIPMENT_PENALTY: Record<TonightEquipment, number> = {
  "naked-eye": 0,
  binoculars: 8,
  telescope: 16,
};

function fmtNum(value: number, vi: boolean): string {
  return value.toLocaleString(vi ? "vi-VN" : "en-US", {
    maximumFractionDigits: 2,
  });
}

function culminationCompass(
  decDeg: number,
  latitudeDeg: number,
): { vi: string; en: string } {
  return decDeg <= latitudeDeg
    ? { vi: "Nam", en: "South" }
    : { vi: "Bắc", en: "North" };
}

function equipmentForBody(body: BodyName): TonightEquipment {
  if (body === "Uranus") return "binoculars";
  if (body === "Neptune") return "telescope";
  return "naked-eye";
}

function planetBrightnessClause(
  magnitude: number,
  equipment: TonightEquipment,
): { vi: string; en: string } {
  if (equipment === "telescope") {
    return {
      vi: "Quá mờ với mắt thường — một mục tiêu cho kính thiên văn.",
      en: "Too faint for the naked eye — a telescope target.",
    };
  }
  if (equipment === "binoculars") {
    return {
      vi: "Mờ với mắt thường — ống nhòm sẽ hiện một đốm xanh lục nhỏ.",
      en: "Faint to the eye — binoculars show a small greenish disc.",
    };
  }
  if (magnitude <= -2.5) {
    return {
      vi: "Điểm sáng nổi bật nhất trên bầu trời đêm nay.",
      en: "The most striking point of light in tonight's sky.",
    };
  }
  if (magnitude <= 0.8) {
    return {
      vi: "Rất sáng, nhận ra ngay khi trời tối hẳn.",
      en: "Very bright — easy to pick out once the sky is fully dark.",
    };
  }
  if (magnitude <= 2) {
    return {
      vi: "Sáng rõ trên nền trời tối.",
      en: "Clearly visible against a dark sky.",
    };
  }
  return {
    vi: "Thấy bằng mắt thường ở nơi ít ô nhiễm ánh sáng.",
    en: "Visible to the naked eye away from light pollution.",
  };
}

function bodyVisibility(
  body: BodyName,
  magnitude: number,
  culminationAltDeg: number,
  equipment: TonightEquipment,
): TonightVisibility {
  if (equipment !== "naked-eye") return "challenging";
  if (body === "Mercury") {
    return culminationAltDeg >= 20 ? "easy" : "challenging";
  }
  if (magnitude <= 1.0 && culminationAltDeg >= 30) return "very-easy";
  if (magnitude <= 2.2 && culminationAltDeg >= 15) return "easy";
  if (magnitude <= 3.5) return "easy";
  return "challenging";
}

function moonReason(phaseAngleDeg: number): { vi: string; en: string } {
  const index = Math.floor((((phaseAngleDeg % 360) + 360) % 360 + 22.5) / 45) % 8;
  switch (index) {
    case 4:
      return {
        vi: "Trăng tròn sáng suốt đêm — đẹp để ngắm, nhưng ánh trăng làm lu mờ các sao mờ.",
        en: "A full Moon shining all night — beautiful to look at, though its glare washes out faint stars.",
      };
    case 3:
    case 5:
      return {
        vi: "Trăng khuyết sáng rõ — các miệng hố dọc đường phân sáng–tối hiện rất nét qua ống nhòm.",
        en: "A bright gibbous Moon — craters along the light–dark boundary stand out sharply in binoculars.",
      };
    case 2:
      return {
        vi: "Trăng thượng huyền — nửa sáng hiện rõ các miệng hố dọc đường phân sáng–tối.",
        en: "A first-quarter Moon — the lit half shows craters crisply along the terminator.",
      };
    case 6:
      return {
        vi: "Trăng hạ huyền — mọc lúc nửa đêm, đẹp nhất vào rạng sáng.",
        en: "A last-quarter Moon — it rises around midnight and looks best before dawn.",
      };
    case 1:
      return {
        vi: "Lưỡi liềm đầu tháng mảnh và thấp sau hoàng hôn — đẹp nhất lúc chạng vạng.",
        en: "A slim waxing crescent low after sunset — loveliest in twilight.",
      };
    case 7:
      return {
        vi: "Lưỡi liềm cuối tháng — mọc trước bình minh ở phía Đông.",
        en: "A waning crescent — it rises in the east before dawn.",
      };
    default:
      return {
        vi: "Vệ tinh tự nhiên duy nhất của Trái Đất, luôn đáng ngắm khi trời quang.",
        en: "Earth's only natural satellite — always worth a look on a clear night.",
      };
  }
}

type Window = { start: number; end: number };

function bodyCandidate(
  rep: BodyReport,
  magnitude: number | undefined,
  input: TonightInput,
  window: Window,
  formatTime: (d: Date) => string,
): TonightEntry | null {
  const culm = rep.culmination;
  if (!culm || culm.altitudeDeg < MIN_BODY_CULMINATION_DEG) return null;
  const rise = rep.rise?.getTime() ?? Number.NEGATIVE_INFINITY;
  const set = rep.set?.getTime() ?? Number.POSITIVE_INFINITY;
  if (set <= window.start || rise >= window.end) return null;

  const isMoon = rep.body === "Moon";
  if (isMoon && input.moon.illumFraction < MIN_MOON_ILLUM_TO_FEATURE) {
    return null;
  }
  const mag = magnitude ?? 3;
  const equipment = isMoon ? "naked-eye" : equipmentForBody(rep.body);
  const culmTime = culm.time.getTime();

  let bestKind: "culmination" | "rise";
  let bestTime: Date;
  let score: number;
  if (culmTime <= window.end + HOUR_MS) {
    bestKind = "culmination";
    bestTime = culm.time;
    score =
      culm.altitudeDeg * 0.6 +
      (isMoon
        ? input.moon.illumFraction * 30
        : (5 - mag) * 5 - EQUIPMENT_PENALTY[equipment]) +
      (rep.altitudeDeg > 0 ? 6 : 0);
  } else if (rise >= window.start && rise < window.end && rep.rise) {
    // Đỉnh của lượt qua rơi vào ban ngày (sao mai): gợi ý theo giờ
    // mọc trước bình minh, điểm độ cao giảm hệ số vì đỉnh thật
    // không nhìn được.
    bestKind = "rise";
    bestTime = rep.rise;
    score =
      culm.altitudeDeg * 0.36 +
      (5 - mag) * 5 -
      EQUIPMENT_PENALTY[equipment];
  } else {
    return null;
  }

  const catalog = findCatalogEntry(rep.body.toLowerCase());
  const nameVi = catalog?.nameVi ?? rep.body;
  const nameEn = catalog?.nameEn ?? rep.body;
  const compass = culminationCompass(rep.decDeg, input.latitudeDeg);

  let reasonVi: string;
  let reasonEn: string;
  if (isMoon) {
    const reason = moonReason(input.moon.phaseAngleDeg);
    reasonVi = reason.vi;
    reasonEn = reason.en;
  } else {
    const clause = planetBrightnessClause(mag, equipment);
    const factVi = catalog?.factVi;
    const factEn = catalog?.factEn;
    reasonVi =
      (bestKind === "rise"
        ? "Thiên thể của rạng sáng — mọc trước bình minh. "
        : "") +
      clause.vi +
      (factVi ? ` ${factVi}` : "");
    reasonEn =
      (bestKind === "rise"
        ? "A dawn object — it rises before sunrise. "
        : "") +
      clause.en +
      (factEn ? ` ${factEn}` : "");
  }

  return {
    id: catalog?.id ?? rep.body.toLowerCase(),
    kind: isMoon ? "moon" : "planet",
    catalogId: catalog?.id ?? null,
    nameVi,
    nameEn,
    visibility: isMoon
      ? input.moon.illumFraction >= 0.4
        ? "very-easy"
        : "easy"
      : bodyVisibility(rep.body, mag, culm.altitudeDeg, equipment),
    equipment,
    bestKind,
    bestTime,
    culminationTime: culm.time,
    culminationAltDeg: culm.altitudeDeg,
    compassVi: compass.vi,
    compassEn: compass.en,
    peakDate: null,
    magnitude: magnitude ?? null,
    headlineVi:
      bestKind === "culmination"
        ? `${nameVi} lên cao nhất ${formatTime(bestTime)}`
        : `${nameVi} mọc ${formatTime(bestTime)}`,
    headlineEn:
      bestKind === "culmination"
        ? `${nameEn} is highest at ${formatTime(bestTime)}`
        : `${nameEn} rises at ${formatTime(bestTime)}`,
    reasonVi,
    reasonEn,
    score,
  };
}

function starCandidate(
  star: TonightStarInput,
  input: TonightInput,
  window: Window,
  formatTime: (d: Date) => string,
): TonightEntry | null {
  const { entry, report } = star;
  const culm = report.culmination;
  const mag = entry.magnitude ?? 3;
  const anchorYear = input.anchor.getFullYear();
  if (!culm || culm.altitudeDeg < MIN_STAR_CULMINATION_DEG) return null;
  const culmTime = culm.time.getTime();
  if (culmTime < window.start - 2 * HOUR_MS || culmTime > window.end + HOUR_MS) {
    return null;
  }
  const rise = report.rise?.getTime() ?? Number.NEGATIVE_INFINITY;
  const set = report.set?.getTime() ?? Number.POSITIVE_INFINITY;
  if (set <= window.start || rise >= window.end) return null;

  const score =
    culm.altitudeDeg * 0.5 + (3 - mag) * 8 + (report.altitudeDeg > 0 ? 4 : 0);
  const reason =
    entry.distanceLy !== undefined
      ? {
          vi: `Cách Trái Đất khoảng ${fmtNum(entry.distanceLy, true)} năm ánh sáng — ánh sáng bạn thấy tối nay đã rời nó từ khoảng năm ${anchorYear - Math.round(entry.distanceLy)}.`,
          en: `About ${fmtNum(entry.distanceLy, false)} light-years away — the light you see tonight left it around the year ${anchorYear - Math.round(entry.distanceLy)}.`,
        }
      : {
          vi: "Một trong những sao sáng nhất của bầu trời đêm.",
          en: "One of the brightest stars in the night sky.",
        };

  return {
    id: entry.id,
    kind: "star",
    catalogId: entry.id,
    nameVi: entry.nameVi,
    nameEn: entry.nameEn,
    visibility: mag <= 0.5 && culm.altitudeDeg >= 40 ? "very-easy" : "easy",
    equipment: "naked-eye",
    bestKind: "culmination",
    bestTime: culm.time,
    culminationTime: culm.time,
    culminationAltDeg: culm.altitudeDeg,
    compassVi: culminationCompass(entry.decDeg ?? 0, input.latitudeDeg).vi,
    compassEn: culminationCompass(entry.decDeg ?? 0, input.latitudeDeg).en,
    peakDate: null,
    magnitude: mag,
    headlineVi: `${entry.nameVi} lên cao nhất ${formatTime(culm.time)}`,
    headlineEn: `${entry.nameEn} is highest at ${formatTime(culm.time)}`,
    reasonVi: reason.vi,
    reasonEn: reason.en,
    score,
  };
}

function constellationCandidate(
  centre: TonightConstellationInput,
  members: TonightStarInput[],
  input: TonightInput,
  window: Window,
  formatTime: (d: Date) => string,
): TonightEntry | null {
  const culm = centre.report.culmination;
  if (!culm || culm.altitudeDeg < MIN_CONSTELLATION_CULMINATION_DEG) {
    return null;
  }
  const culmTime = culm.time.getTime();
  if (culmTime < window.start - 2 * HOUR_MS || culmTime > window.end + HOUR_MS) {
    return null;
  }
  const sorted = [...members].sort(
    (a, b) => (a.entry.magnitude ?? 9) - (b.entry.magnitude ?? 9),
  );
  const brightest = sorted[0];
  const second = sorted[1];
  if (!brightest || !second) return null;
  const compass = culminationCompass(centre.entry.decDeg ?? 0, input.latitudeDeg);
  // Cộng 10: một chòm sao nguyên vẹn (hình thù để nhận diện, nhiều
  // sao để lần theo) là một "cảnh" giàu hơn bất kỳ sao đơn lẻ nào
  // cùng độ sáng — không cộng đủ thì Lạp Hộ thua một sao đơn như
  // Aldebaran trong chính đêm nó đẹp nhất (kiểm chứng 07/12/2026).
  const score =
    culm.altitudeDeg * 0.5 + (3 - (brightest.entry.magnitude ?? 3)) * 8 + 10;

  return {
    id: centre.entry.id,
    kind: "constellation",
    catalogId: centre.entry.id,
    nameVi: centre.entry.nameVi,
    nameEn: centre.entry.nameEn,
    visibility: "easy",
    equipment: "naked-eye",
    bestKind: "culmination",
    bestTime: culm.time,
    culminationTime: culm.time,
    culminationAltDeg: culm.altitudeDeg,
    compassVi: compass.vi,
    compassEn: compass.en,
    peakDate: null,
    magnitude: null,
    headlineVi: `Chòm ${centre.entry.nameVi} lên cao nhất ${formatTime(culm.time)}`,
    headlineEn: `${centre.entry.nameEn} is highest at ${formatTime(culm.time)}`,
    reasonVi: `Tìm theo hai sao sáng nhất của chòm: ${brightest.entry.nameVi} và ${second.entry.nameVi}.`,
    reasonEn: `Find it by the constellation's two brightest stars: ${brightest.entry.nameEn} and ${second.entry.nameEn}.`,
    score,
  };
}

function showerCandidate(
  shower: TonightShowerInput,
  darkness: TonightDarkness,
): TonightEntry {
  const peakNight = Math.abs(shower.daysToPeak) <= 1;
  const building = shower.daysToPeak > 1;
  // Quanh cực điểm (±4 ngày) trận mưa là sự kiện của tuần — điểm
  // sàn giữ nó trong danh sách gợi ý thay vì bị các hành tinh
  // thường trực đẩy ra; xa cực điểm thì chỉ là một gợi ý phụ.
  const score = peakNight
    ? 66
    : shower.daysToPeak >= -4 && shower.daysToPeak <= 4
      ? 60
      : building
        ? 47
        : 42;
  const moonClause =
    darkness === "moonless"
      ? {
          vi: "Đêm tối, ít trăng — rất thuận lợi để canh sao băng.",
          en: "A dark, moonless night — ideal for watching for meteors.",
        }
      : darkness === "bright"
        ? {
            vi: "Trăng sáng sẽ làm mờ các vệt sao băng mờ — hãy canh những vệt sáng nhất.",
            en: "Bright moonlight will wash out faint meteors — watch for the bright ones.",
          }
        : {
            vi: "Ánh trăng vừa phải — vẫn canh được những vệt sao băng sáng.",
            en: "Moderate moonlight — bright meteors are still well worth watching for.",
          };
  return {
    id: `shower-${shower.id}`,
    kind: "shower",
    catalogId: shower.radiantCatalogId,
    nameVi: shower.nameVi,
    nameEn: shower.nameEn,
    visibility: "patience",
    equipment: "naked-eye",
    bestKind: "peak",
    bestTime: shower.radiantRise,
    culminationTime: null,
    culminationAltDeg: null,
    compassVi: null,
    compassEn: null,
    peakDate: shower.peak,
    peakTonight: peakNight,
    magnitude: null,
    headlineVi: `${shower.nameVi}${peakNight ? " — đêm cực điểm" : building ? " — đang vào mùa" : " — cuối mùa"}`,
    headlineEn: `${shower.nameEn}${peakNight ? " — peak night" : building ? " — season building" : " — season's tail"}`,
    reasonVi: `Sao băng tỏa ra từ chòm ${shower.radiantVi}, nơi đó lên cao dần về khuya nên càng muộn càng thấy nhiều. ${moonClause.vi}`,
    reasonEn: `The meteors radiate from ${shower.radiantEn}, and that point climbs higher as the night goes on, so later is better. ${moonClause.en}`,
    score,
  };
}

export function buildTonightFeed(
  input: TonightInput,
  formatTime: (d: Date) => string,
): TonightFeed {
  const { report, moon, anchor } = input;
  const anchorMs = anchor.getTime();
  const darkTime = report.sun.darkTime;
  const window: Window = {
    start:
      darkTime && darkTime.getTime() > anchorMs ? darkTime.getTime() : anchorMs,
    end:
      report.sun.sunrise && report.sun.sunrise.getTime() > anchorMs
        ? report.sun.sunrise.getTime()
        : anchorMs + 12 * HOUR_MS,
  };

  /* Phân loại độ tối của đêm theo Trăng: không mọc trong đêm thì
   * dù pha nào trời cũng tối; còn lại theo tỉ lệ sáng. */
  const moonRise = moon.rise?.getTime() ?? Number.NEGATIVE_INFINITY;
  const moonSet = moon.set?.getTime() ?? Number.POSITIVE_INFINITY;
  const moonUpTonight = moonSet > window.start && moonRise < window.end;
  const darkness: TonightDarkness = !moonUpTonight
    ? "moonless"
    : moon.illumFraction <= 0.3
      ? "moonless"
      : moon.illumFraction >= 0.75
        ? "bright"
        : "mixed";

  const candidates: TonightEntry[] = [];

  const moonEntry = bodyCandidate(
    moon,
    input.magnitudes.get("Moon"),
    input,
    window,
    formatTime,
  );
  if (moonEntry) candidates.push(moonEntry);
  for (const planet of report.planets) {
    const candidate = bodyCandidate(
      planet,
      input.magnitudes.get(planet.body),
      input,
      window,
      formatTime,
    );
    if (candidate) candidates.push(candidate);
  }

  /* Sao: sao nào thuộc một chòm có từ hai sao ứng viên trở lên và
   * tâm chòm qua kinh tuyến đủ cao thì nhường chỗ cho chính chòm
   * đó (một chòm sao là một "cảnh" giàu hơn một điểm sáng). */
  const starEntries = new Map<string, TonightEntry>();
  for (const star of input.stars) {
    const candidate = starCandidate(star, input, window, formatTime);
    if (candidate) starEntries.set(star.entry.id, candidate);
  }
  const membersByConstellation = new Map<string, TonightStarInput[]>();
  for (const star of input.stars) {
    if (!star.entry.constellationId) continue;
    if (!starEntries.has(star.entry.id)) continue;
    const list = membersByConstellation.get(star.entry.constellationId) ?? [];
    list.push(star);
    membersByConstellation.set(star.entry.constellationId, list);
  }
  const absorbedStarIds = new Set<string>();
  const constellationCandidates: TonightEntry[] = [];
  for (const centre of input.constellations) {
    const members = membersByConstellation.get(centre.entry.id) ?? [];
    if (members.length < 2) continue;
    const candidate = constellationCandidate(
      centre,
      members,
      input,
      window,
      formatTime,
    );
    if (!candidate) continue;
    constellationCandidates.push(candidate);
    for (const member of members) absorbedStarIds.add(member.entry.id);
  }
  /* Đêm quanh cực điểm mưa sao băng (±4 ngày): chòm chứa điểm
   * phát xạ nhường khung cho chính trận mưa — cùng một vùng trời,
   * nhưng trận mưa mới là câu chuyện của đêm đó; các sao thành
   * viên quay lại tranh suất sao đơn như thường. */
  if (input.shower && Math.abs(input.shower.daysToPeak) <= 4) {
    const radiantId = input.shower.radiantCatalogId;
    const index = constellationCandidates.findIndex(
      (entry) => entry.id === radiantId,
    );
    if (index >= 0) {
      constellationCandidates.splice(index, 1);
      for (const member of membersByConstellation.get(radiantId ?? "") ?? []) {
        absorbedStarIds.delete(member.entry.id);
      }
    }
  }
  candidates.push(...constellationCandidates);
  const loneStars = [...starEntries.values()]
    .filter((entry) => !absorbedStarIds.has(entry.id))
    .sort((a, b) => b.score - a.score);
  const hasConstellation = candidates.some(
    (entry) => entry.kind === "constellation",
  );
  for (const star of loneStars.slice(0, hasConstellation ? 1 : 2)) {
    candidates.push(star);
  }

  let showerEntry: TonightEntry | null = null;
  if (input.shower) {
    showerEntry = showerCandidate(input.shower, darkness);
    candidates.push(showerEntry);
  }

  candidates.sort((a, b) => b.score - a.score || a.nameVi.localeCompare(b.nameVi));
  const entries = candidates.slice(0, MAX_ENTRIES);

  /* Đêm cực điểm: trận mưa là câu chuyện của đêm đó — nếu bị lọt
   * khỏi 5 mục đầu, nó chiếm chỗ của mục sao/chòm sao thấp nhất
   * (hành tinh và Trăng là neo của bầu trời, không bị thay). */
  if (
    showerEntry?.peakTonight &&
    !entries.includes(showerEntry)
  ) {
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      if (entries[i].kind === "star" || entries[i].kind === "constellation") {
        entries[i] = showerEntry;
        entries.sort(
          (a, b) => b.score - a.score || a.nameVi.localeCompare(b.nameVi),
        );
        break;
      }
    }
  }

  /* Điểm nhấn cho trạng thái ban ngày (trailer): thiên thể đứng
   * đầu + độ tối của đêm + trận mưa (nếu có), tối đa 3 dòng. */
  const highlights: TonightHighlight[] = [];
  const top = candidates[0];
  if (top) {
    highlights.push({
      id: `hl-${top.id}`,
      kind: "object",
      iconKind: top.kind,
      catalogId: top.catalogId,
      headlineVi: top.headlineVi,
      headlineEn: top.headlineEn,
      reasonVi: top.reasonVi,
      reasonEn: top.reasonEn,
    });
  }
  highlights.push(darknessHighlight(input, darkness, window, formatTime));
  const third = showerEntry ?? candidates[1];
  if (third && third.id !== top?.id) {
    highlights.push({
      id: `hl-${third.id}`,
      kind: third.kind === "shower" ? "shower" : "object",
      iconKind: third.kind,
      catalogId: third.catalogId,
      headlineVi: third.headlineVi,
      headlineEn: third.headlineEn,
      reasonVi: third.reasonVi,
      reasonEn: third.reasonEn,
    });
  }

  return {
    entries,
    highlights: highlights.slice(0, 3),
    moonPhaseNameVi: moon.phaseNameVi,
    moonPhaseNameEn: moon.phaseNameEn,
    moonIllumPct: Math.round(moon.illumFraction * 100),
    darkTime,
    darkness,
  };
}

function darknessHighlight(
  input: TonightInput,
  darkness: TonightDarkness,
  window: Window,
  formatTime: (d: Date) => string,
): TonightHighlight {
  const { moon } = input;
  const pct = Math.round(moon.illumFraction * 100);
  if (darkness === "moonless") {
    const moonRise = moon.rise?.getTime() ?? Number.POSITIVE_INFINITY;
    const moonSet = moon.set?.getTime() ?? Number.NEGATIVE_INFINITY;
    let setClauseVi = "";
    let setClauseEn = "";
    if (moonSet <= window.start + HOUR_MS && moonSet >= window.start - 14 * HOUR_MS) {
      setClauseVi = ` và lặn từ ${formatTime(moon.set as Date)}`;
      setClauseEn = ` and sets as early as ${formatTime(moon.set as Date)}`;
    } else if (moonRise >= window.start + 2 * HOUR_MS && moonRise < window.end) {
      setClauseVi = `, mãi ${formatTime(moon.rise as Date)} mới mọc`;
      setClauseEn = ` and does not rise until ${formatTime(moon.rise as Date)}`;
    }
    return {
      id: "hl-darkness",
      kind: "darkness",
      iconKind: "darkness",
      catalogId: "moon",
      headlineVi:
        moon.illumFraction <= 0.3
          ? "Đêm gần như không trăng"
          : "Đêm không trăng",
      headlineEn:
        moon.illumFraction <= 0.3
          ? "A nearly moonless night"
          : "A moonless night",
      reasonVi: `Trăng chỉ sáng ${pct}%${setClauseVi} — trời tối sâu, dịp tốt để thấy các sao mờ và dải Ngân Hà.`,
      reasonEn: `The Moon is only ${pct}% lit${setClauseEn} — deep darkness, a fine chance for faint stars and the Milky Way.`,
    };
  }
  if (darkness === "bright") {
    return {
      id: "hl-darkness",
      kind: "darkness",
      iconKind: "darkness",
      catalogId: "moon",
      headlineVi: "Đêm trăng sáng",
      headlineEn: "A bright-Moon night",
      reasonVi: `${moon.phaseNameVi} sáng ${pct}% — ánh trăng làm bầu trời sáng hơn, các sao mờ sẽ khó thấy; hợp nhất để ngắm Trăng và các hành tinh sáng.`,
      reasonEn: `${moon.phaseNameEn} at ${pct}% — moonlight brightens the sky and faint stars fade; best for the Moon itself and the bright planets.`,
    };
  }
  return {
    id: "hl-darkness",
    kind: "darkness",
    iconKind: "darkness",
    catalogId: "moon",
    headlineVi: `${moon.phaseNameVi} · sáng ${pct}%`,
    headlineEn: `${moon.phaseNameEn} · ${pct}% lit`,
    reasonVi:
      "Ánh trăng vừa phải — các hành tinh và sao sáng vẫn nổi bật, sao mờ cần nơi tối hơn một chút.",
    reasonEn:
      "Moderate moonlight — planets and bright stars still stand out; faint stars want a slightly darker spot.",
  };
}
