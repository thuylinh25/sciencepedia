/**
 * Lớp thiên văn của trang "Mô phỏng bầu trời": bọc `astronomy-engine` bản
 * vendor ở `public/night-sky/astronomy.browser.js` (MIT, xem `NOTICE.md`
 * trong thư mục đó) sau một API miền hẹp, có kiểu chặt.
 *
 * ## Vì sao bọc, không gọi thẳng biến toàn cục
 *
 * Engine là script thuần nạp bằng thẻ `<script>` và phơi ra `window.Astronomy`.
 * Nếu component nào cũng chạm vào biến toàn cục đó thì chữ ký của thư viện
 * (tên hàm, thứ tự tham số, `AstroTime` thay vì `Date`) rò khắp trang — đổi
 * thư viện là sửa khắp nơi. Ở đây chỉ còn các khái niệm của trang: độ cao,
 * phương vị, giờ mọc/lặn, pha trăng. Mọi giá trị đều do engine TÍNH từ
 * (nơi, lúc); tệp này không chứa một hằng số thiên văn nào tự nghĩ ra.
 *
 * ## Ngữ nghĩa "mọc / lặn" trong báo cáo
 *
 * `rise`/`set` của một thiên thể là cặp sự kiện của LƯỢT QUA bầu trời liên
 * quan tới thời điểm đang xem: thiên thể đang ở trên chân trời thì `rise`
 * là lần mọc đã bắt đầu lượt này (tìm ngược) và `set` là lần lặn sắp tới;
 * đang ở dưới chân trời thì `rise` là lần mọc sắp tới và `set` là lần lặn
 * kết thúc lượt đó. `culmination` là lần qua kinh tuyến của cùng lượt.
 * Gần cực, một thiên thể có thể không mọc/lặn trong cửa sổ tìm — khi đó
 * trường tương ứng là `null`, và UI phải nói "không mọc/lặn" thay vì bịa giờ.
 */

export type PlanetBodyName =
  | "Mercury"
  | "Venus"
  | "Mars"
  | "Jupiter"
  | "Saturn"
  | "Uranus"
  | "Neptune";

export type BodyName = "Sun" | "Moon" | PlanetBodyName;

export const PLANET_BODIES: readonly PlanetBodyName[] = [
  "Mercury",
  "Venus",
  "Mars",
  "Jupiter",
  "Saturn",
  "Uranus",
  "Neptune",
] as const;

export type SunState = "day" | "twilight" | "night";

export type BodyReport = {
  body: BodyName;
  /** Toạ độ xích đạo của chính thời điểm xem (engine đã gồm tiến động +
      quang sai) — cho thẻ thông tin; khác J2000 trong danh mục sao. */
  raHours: number;
  decDeg: number;
  altitudeDeg: number;
  azimuthDeg: number;
  compassVi: string;
  compassEn: string;
  rise: Date | null;
  set: Date | null;
  culmination: { time: Date; altitudeDeg: number } | null;
};

export type SunReport = {
  altitudeDeg: number;
  azimuthDeg: number;
  state: SunState;
  sunrise: Date | null;
  sunset: Date | null;
  /** Lúc Mặt Trời xuống tới −18° (hết tối thiên văn); null khi đã tối hẳn
      hoặc không xuống tới trong cửa sổ tìm (vùng cực vào mùa hè). */
  darkTime: Date | null;
};

export type MoonReport = BodyReport & {
  body: "Moon";
  illumFraction: number;
  phaseAngleDeg: number;
  phaseNameVi: string;
  phaseNameEn: string;
  nextFullMoon: Date | null;
  nextNewMoon: Date | null;
};

/** Ngưỡng phần sáng của Mặt Trăng mà dưới đó vệt sáng chỉ còn là một
    lưỡi liềm mảnh: trên trời thật gần như không thấy được, nhất là lúc
    chạng vạng — Trăng non 1% mà panel QA 2026-12-08 gặp là ví dụ. Một
    sự thật vật lý thì một ngưỡng duy nhất: tour dùng để không lấy
    Trăng mờ làm điểm dừng, panel dùng để không hứa "nhìn rõ bằng mắt
    thường" cho một mặt trăng như vậy. */
export const MOON_FAINT_ILLUMINATION = 0.05;

export function isMoonFaint(illumFraction: number): boolean {
  return illumFraction < MOON_FAINT_ILLUMINATION;
}

export type SkyReport = {
  sun: SunReport;
  moon: MoonReport;
  planets: BodyReport[];
};

/* ------------------------------------------------------------------ */
/* Lớp bọc kiểu chặt quanh biến toàn cục của engine                    */
/* ------------------------------------------------------------------ */

type AstroTimeLike = { date: Date };

export type RawAstronomy = {
  Observer: new (latitude: number, longitude: number, height: number) => object;
  Body: Record<string, string>;
  Equator: (
    body: string,
    date: Date,
    observer: object,
    ofdate: boolean,
    aberration: boolean,
  ) => { ra: number; dec: number; dist: number };
  Horizon: (
    date: Date,
    observer: object,
    ra: number,
    dec: number,
  ) => { azimuth: number; altitude: number };
  SearchRiseSet: (
    body: string,
    observer: object,
    direction: number,
    dateStart: Date,
    limitDays: number,
  ) => AstroTimeLike | null;
  SearchHourAngle: (
    body: string,
    observer: object,
    hourAngle: number,
    dateStart: Date,
    direction?: number,
  ) => { time: AstroTimeLike; hor: { altitude: number; azimuth: number } };
  GeoVector: (
    body: string,
    date: Date,
    aberration: boolean,
  ) => { x: number; y: number; z: number };
  DefineStar: (
    body: string,
    ra: number,
    dec: number,
    distance: number,
  ) => void;
  MoonPhase: (date: Date) => number;
  /** Giờ sao tại Greenwich (giờ thập phân, 0–24) — lớp ảnh thật dùng
      cộng kinh độ ra giờ sao địa phương để đổi phương vị/độ cao sang
      xích kinh/xích vĩ. */
  SiderealTime: (date: Date) => number;
  Illumination: (
    body: string,
    date: Date,
  ) => {
    phase_fraction: number;
    phase_angle: number;
    mag: number;
    geo_dist: number;
  };
  SearchAltitude: (
    body: string,
    observer: object,
    direction: number,
    dateStart: Date,
    limitDays: number,
    altitude: number,
  ) => AstroTimeLike | null;
  SearchMoonPhase: (
    targetLon: number,
    dateStart: Date,
    limitDays: number,
  ) => AstroTimeLike | null;
  Seasons: (date: Date) => {
    mar_equinox: AstroTimeLike;
    jun_solstice: AstroTimeLike;
    sep_equinox: AstroTimeLike;
    dec_solstice: AstroTimeLike;
  };
  SearchLunarApsis: (
    dateStart: Date,
  ) => { time: AstroTimeLike; kind: number; dist_km: number } | null;
  NextLunarApsis: (apsis: {
    time: AstroTimeLike;
    kind: number;
    dist_km: number;
  }) => { time: AstroTimeLike; kind: number; dist_km: number } | null;
};

declare global {
  interface Window {
    Astronomy?: unknown;
  }
}

const REQUIRED_MEMBERS = [
  "Observer",
  "Body",
  "Equator",
  "Horizon",
  "SearchRiseSet",
  "SearchHourAngle",
  "MoonPhase",
  "SiderealTime",
  "GeoVector",
  "DefineStar",
  "Illumination",
  "SearchAltitude",
  "SearchMoonPhase",
  "Seasons",
  "SearchLunarApsis",
  "NextLunarApsis",
] as const;

/** Kiểm chứng hình dạng của biến toàn cục rồi mới tin — biên dữ liệu ngoài
    thì không `any`, chỉ `unknown` đã qua kiểm. */
export function asAstronomy(raw: unknown): RawAstronomy {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Astronomy engine không sẵn sàng");
  }
  const record = raw as Record<string, unknown>;
  for (const member of REQUIRED_MEMBERS) {
    if (typeof record[member] !== "function" && member !== "Body") {
      throw new Error(`Astronomy engine thiếu thành viên ${member}`);
    }
  }
  if (typeof record.Body !== "object" || record.Body === null) {
    throw new Error("Astronomy engine thiếu bảng Body");
  }
  return raw as RawAstronomy;
}

const ENGINE_SRC = "/night-sky/astronomy.browser.js";
let engineLoad: Promise<RawAstronomy> | null = null;

/** Nạp engine một lần cho cả trang (chỉ phía client). */
export function loadAstronomy(): Promise<RawAstronomy> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Astronomy engine chỉ chạy ở client"));
  }
  if (window.Astronomy) {
    try {
      return Promise.resolve(asAstronomy(window.Astronomy));
    } catch {
      return Promise.reject(new Error("Astronomy engine hỏng định dạng"));
    }
  }
  engineLoad ??= new Promise<RawAstronomy>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = ENGINE_SRC;
    script.async = false;
    script.onload = () => {
      try {
        resolve(asAstronomy(window.Astronomy));
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Nạp engine hỏng"));
      }
    };
    script.onerror = () => reject(new Error(`Không nạp được ${ENGINE_SRC}`));
    document.head.appendChild(script);
  });
  return engineLoad;
}

/* ------------------------------------------------------------------ */
/* Hướng la bàn và pha trăng — bảng biên tập, không phải hằng số đo    */
/* ------------------------------------------------------------------ */

const COMPASS: ReadonlyArray<{ vi: string; en: string }> = [
  { vi: "Bắc", en: "North" },
  { vi: "Đông Bắc", en: "Northeast" },
  { vi: "Đông", en: "East" },
  { vi: "Đông Nam", en: "Southeast" },
  { vi: "Nam", en: "South" },
  { vi: "Tây Nam", en: "Southwest" },
  { vi: "Tây", en: "West" },
  { vi: "Tây Bắc", en: "Northwest" },
];

/** Chỉ số hướng 0–7 (0 = Bắc, tăng theo chiều kim đồng hồ) theo phương vị. */
export function compassIndexFor(azimuthDeg: number): number {
  const normalized = ((azimuthDeg % 360) + 360) % 360;
  return Math.floor((normalized + 22.5) / 45) % 8;
}

/** Tên hướng 8 hướng theo phương vị (0° = Bắc, 90° = Đông). */
export function compassFor(azimuthDeg: number): { vi: string; en: string } {
  return COMPASS[compassIndexFor(azimuthDeg)];
}

/** Tên hướng theo chỉ số 0–7 — cho HUD và câu hỏi trắc nghiệm dùng chỉ số. */
export function compassName(index: number): { vi: string; en: string } {
  return COMPASS[((index % 8) + 8) % 8];
}

const MOON_PHASES: ReadonlyArray<{ vi: string; en: string }> = [
  { vi: "Trăng non", en: "New Moon" },
  { vi: "Lưỡi liềm đầu tháng", en: "Waxing Crescent" },
  { vi: "Thượng huyền", en: "First Quarter" },
  { vi: "Trăng khuyết đầu tháng", en: "Waxing Gibbous" },
  { vi: "Trăng tròn", en: "Full Moon" },
  { vi: "Trăng khuyết cuối tháng", en: "Waning Gibbous" },
  { vi: "Hạ huyền", en: "Last Quarter" },
  { vi: "Lưỡi liềm cuối tháng", en: "Waning Crescent" },
];

/** Chỉ số khoảng pha 0–7 theo góc pha (0° = trăng non, 180° = trăng tròn). */
export function moonPhaseIndexFor(phaseAngleDeg: number): number {
  const normalized = ((phaseAngleDeg % 360) + 360) % 360;
  return Math.floor((normalized + 22.5) / 45) % 8;
}

/** Tám khoảng pha biên tập theo góc pha (0° = trăng non, 180° = trăng tròn). */
export function moonPhaseName(phaseAngleDeg: number): {
  vi: string;
  en: string;
} {
  return MOON_PHASES[moonPhaseIndexFor(phaseAngleDeg)];
}

/** Tên pha theo chỉ số 0–7 — cho câu hỏi trắc nghiệm dùng chỉ số. */
export function moonPhaseNameAt(index: number): { vi: string; en: string } {
  return MOON_PHASES[((index % 8) + 8) % 8];
}

/* ------------------------------------------------------------------ */
/* Tính toán miền                                                      */
/* ------------------------------------------------------------------ */

function safe<T>(fn: () => T | null): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

function altAzOf(
  engine: RawAstronomy,
  observer: object,
  body: string,
  date: Date,
): {
  raHours: number;
  decDeg: number;
  altitudeDeg: number;
  azimuthDeg: number;
} {
  const equator = engine.Equator(body, date, observer, true, true);
  const horizon = engine.Horizon(date, observer, equator.ra, equator.dec);
  return {
    raHours: equator.ra,
    decDeg: equator.dec,
    altitudeDeg: horizon.altitude,
    azimuthDeg: horizon.azimuth,
  };
}

/** Cặp mọc/lặn + lần qua kinh tuyến của LƯỢT QUA bầu trời liên quan tới
    thời điểm đang xem — dùng chung cho thiên thể hệ Mặt Trời và sao cố
    định (qua DefineStar). Ngữ nghĩa đầy đủ ở đầu tệp. */
function passEvents(
  engine: RawAstronomy,
  observer: object,
  body: string,
  date: Date,
  up: boolean,
): {
  rise: Date | null;
  set: Date | null;
  culmination: { time: Date; altitudeDeg: number } | null;
} {
  const nextRise = safe(
    () => engine.SearchRiseSet(body, observer, 1, date, 2)?.date ?? null,
  );
  const prevRise = safe(
    () => engine.SearchRiseSet(body, observer, 1, date, -2)?.date ?? null,
  );
  const nextSet = safe(
    () => engine.SearchRiseSet(body, observer, -1, date, 2)?.date ?? null,
  );

  const nextTransit = safe(() =>
    engine.SearchHourAngle(body, observer, 0, date, 1),
  );
  let culmination: { time: Date; altitudeDeg: number } | null = nextTransit
    ? { time: nextTransit.time.date, altitudeDeg: nextTransit.hor.altitude }
    : null;
  // Đang ở trên trời mà lần qua kinh tuyến tới lại rơi sau lần lặn tới thì
  // đó là đỉnh của LƯỢT SAU — đỉnh của lượt này là lần qua kinh tuyến trước.
  if (up && culmination && nextSet && culmination.time > nextSet) {
    const prevTransit = safe(() =>
      engine.SearchHourAngle(body, observer, 0, date, -1),
    );
    if (prevTransit) {
      culmination = {
        time: prevTransit.time.date,
        altitudeDeg: prevTransit.hor.altitude,
      };
    }
  }

  return { rise: up ? prevRise : nextRise, set: nextSet, culmination };
}

function bodyReport(
  engine: RawAstronomy,
  observer: object,
  body: BodyName,
  date: Date,
): BodyReport {
  const { raHours, decDeg, altitudeDeg, azimuthDeg } = altAzOf(
    engine,
    observer,
    body,
    date,
  );
  const compass = compassFor(azimuthDeg);
  const events = passEvents(engine, observer, body, date, altitudeDeg > 0);

  return {
    body,
    raHours,
    decDeg,
    altitudeDeg,
    azimuthDeg,
    compassVi: compass.vi,
    compassEn: compass.en,
    ...events,
  };
}

/** Độ cao/phương vị của một điểm cố định trên vòm trời (sao, tâm chòm sao)
    cho bởi xích kinh/xích vĩ J2000 — cho panel thông tin, không qua engine vẽ. */
export function equatorialAltAz(
  engine: RawAstronomy,
  raHours: number,
  decDeg: number,
  lat: number,
  lon: number,
  date: Date,
): { altitudeDeg: number; azimuthDeg: number; compassVi: string; compassEn: string } {
  const observer = new engine.Observer(lat, lon, 0);
  const horizon = engine.Horizon(date, observer, raHours, decDeg);
  const compass = compassFor(horizon.azimuth);
  return {
    altitudeDeg: horizon.altitude,
    azimuthDeg: horizon.azimuth,
    compassVi: compass.vi,
    compassEn: compass.en,
  };
}

/** Báo cáo đầy đủ cho một nơi + một lúc: Mặt Trời, Mặt Trăng, 7 hành tinh. */
export function skyReport(
  engine: RawAstronomy,
  lat: number,
  lon: number,
  date: Date,
): SkyReport {
  const observer = new engine.Observer(lat, lon, 0);

  const sunBase = bodyReport(engine, observer, "Sun", date);
  const sunState: SunState =
    sunBase.altitudeDeg > 0
      ? "day"
      : sunBase.altitudeDeg > -12
        ? "twilight"
        : "night";
  const darkTime =
    sunBase.altitudeDeg > -18
      ? safe(
          () =>
            engine.SearchAltitude("Sun", observer, -1, date, 1.5, -18)?.date ??
            null,
        )
      : null;

  const moonBase = bodyReport(engine, observer, "Moon", date);
  const illumination = engine.Illumination("Moon", date);
  const phaseAngleDeg = engine.MoonPhase(date);
  const phaseName = moonPhaseName(phaseAngleDeg);

  return {
    sun: {
      altitudeDeg: sunBase.altitudeDeg,
      azimuthDeg: sunBase.azimuthDeg,
      state: sunState,
      sunrise: sunBase.rise,
      sunset: sunBase.set,
      darkTime,
    },
    moon: {
      ...moonBase,
      body: "Moon",
      illumFraction: illumination.phase_fraction,
      phaseAngleDeg,
      phaseNameVi: phaseName.vi,
      phaseNameEn: phaseName.en,
      nextFullMoon: safe(
        () => engine.SearchMoonPhase(180, date, 40)?.date ?? null,
      ),
      nextNewMoon: safe(
        () => engine.SearchMoonPhase(0, date, 40)?.date ?? null,
      ),
    },
    planets: PLANET_BODIES.map((body) =>
      bodyReport(engine, observer, body, date),
    ),
  };
}

/** Báo cáo riêng cho một thiên thể hệ Mặt Trời (panel thông tin). */
export function singleBodyReport(
  engine: RawAstronomy,
  body: BodyName,
  lat: number,
  lon: number,
  date: Date,
): BodyReport {
  return bodyReport(engine, new engine.Observer(lat, lon, 0), body, date);
}

/* ------------------------------------------------------------------ */
/* Cấp sao biểu kiến + khoảng cách tại thời điểm xem (thẻ thông tin)    */
/* ------------------------------------------------------------------ */

export type BodyMagnitudeDistance = {
  /** Cấp sao biểu kiến tại thời điểm xem, do chính engine tính
      (astronomy-engine cài công thức Mallama & Hilton 2018 trong
      `Illumination` — gồm cả hạng vành đai của Sao Thổ). Kiểm chứng
      03/12/2026 ~10:17 UTC so với số TheSkyLive công bố cùng thời điểm:
      Sao Thổ +0,60 so với +0,62; Sao Mộc −2,22/−2,21; Sao Kim
      −4,85/−4,86; Sao Hoả +0,44/+0,38 — hai nguồn vốn lệch nhau ở mức
      này, trang không tự chế công thức riêng. */
  magnitude: number;
  distanceAu: number;
  distanceKm: number;
};

const KM_PER_AU = 149_597_870.7;

/** Cấp sao biểu kiến + khoảng cách của một thiên thể hệ Mặt Trời tại
    thời điểm xem — cho thẻ thông tin. Áp dụng cả cho Mặt Trời (engine
    cho −26,77 vào đầu tháng 12/2026) và Mặt Trăng (−12,73 khi tròn). */
export function bodyMagnitudeDistance(
  engine: RawAstronomy,
  body: BodyName,
  date: Date,
): BodyMagnitudeDistance {
  const illum = engine.Illumination(body, date);
  return {
    magnitude: illum.mag,
    distanceAu: illum.geo_dist,
    distanceKm: illum.geo_dist * KM_PER_AU,
  };
}

/* ------------------------------------------------------------------ */
/* Báo cáo cho sao cố định (qua DefineStar của engine)                  */
/* ------------------------------------------------------------------ */

export type StarReport = {
  /** Toạ độ của CHÍNH thời điểm xem (engine đã gồm tiến động) — khác
      toạ độ J2000 trong danh mục. */
  raHours: number;
  decDeg: number;
  altitudeDeg: number;
  azimuthDeg: number;
  compassVi: string;
  compassEn: string;
  rise: Date | null;
  set: Date | null;
  culmination: { time: Date; altitudeDeg: number } | null;
};

/** Báo cáo đầy đủ cho một sao cố định: toạ độ theo thời điểm, độ cao /
    phương vị và cặp mọc–lặn của lượt qua bầu trời hiện tại. Sao quanh
    cực (như Polaris ở vĩ độ bắc) không mọc/lặn → rise/set là null. */
export function starReport(
  engine: RawAstronomy,
  raHours: number,
  decDeg: number,
  distanceLy: number,
  lat: number,
  lon: number,
  date: Date,
): StarReport {
  engine.DefineStar("Star1", raHours, decDeg, distanceLy);
  const observer = new engine.Observer(lat, lon, 0);
  const equator = engine.Equator("Star1", date, observer, true, true);
  const horizon = engine.Horizon(date, observer, equator.ra, equator.dec);
  const compass = compassFor(horizon.azimuth);
  const events = passEvents(engine, observer, "Star1", date, horizon.altitude > 0);
  return {
    raHours: equator.ra,
    decDeg: equator.dec,
    altitudeDeg: horizon.altitude,
    azimuthDeg: horizon.azimuth,
    compassVi: compass.vi,
    compassEn: compass.en,
    ...events,
  };
}

/** Lần Mặt Trời mọc tiếp theo sau `from` — nguyên liệu cho chip preset. */
export function nextSunrise(
  engine: RawAstronomy,
  lat: number,
  lon: number,
  from: Date,
): Date | null {
  const observer = new engine.Observer(lat, lon, 0);
  return safe(
    () => engine.SearchRiseSet("Sun", observer, 1, from, 2)?.date ?? null,
  );
}

/** Lần Mặt Trời lặn tiếp theo sau `from` — nguyên liệu cho chip preset. */
export function nextSunset(
  engine: RawAstronomy,
  lat: number,
  lon: number,
  from: Date,
): Date | null {
  const observer = new engine.Observer(lat, lon, 0);
  return safe(
    () => engine.SearchRiseSet("Sun", observer, -1, from, 2)?.date ?? null,
  );
}
