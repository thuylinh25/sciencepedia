import {
  equatorialAltAz,
  nextSunrise,
  nextSunset,
  type RawAstronomy,
} from "./astro";

/**
 * "Tìm tối nay" của một bài học (PR-G, nhịp 5): khả thi sống của tâm
 * chòm sao cho ĐÊM NAY tại nơi đang xem — cùng một thứ engine Tonight
 * dùng để xếp hạng (độ cao của tâm chòm qua `equatorialAltAz`), nhưng
 * tính cho đúng một chòm và quét cả cửa sổ tối để tìm giờ lên cao
 * nhất, thay vì một thời điểm. Mọi con số đều từ astronomy-engine;
 * mô-đun này chỉ quét và phân hạng.
 */

export type LessonTonightBand = "great" | "good" | "low" | "below";

export type LessonTonight = {
  band: LessonTonightBand;
  /** Độ cao lớn nhất của tâm chòm trong cửa sổ tối nay (độ). */
  maxAltDeg: number;
  /** Thời điểm lên cao nhất trong cửa sổ tối; null khi không có cửa sổ. */
  bestTime: Date | null;
  /** Độ cao + hướng tại thời điểm đang xem. */
  nowAltDeg: number;
  nowCompassVi: string;
  nowCompassEn: string;
};

/** Phân hạng theo độ cao cực đại: ≥ 45° là vùng trời đẹp; 25–45°
    ngắm tốt; 5–25° thấp, phải chọn nơi thoáng hướng đó; dưới nữa coi
    như tối nay không tìm được. */
export function tonightBandFor(maxAltDeg: number): LessonTonightBand {
  if (maxAltDeg >= 45) return "great";
  if (maxAltDeg >= 25) return "good";
  if (maxAltDeg > 5) return "low";
  return "below";
}

const STEP_MS = 15 * 60_000;

/**
 * Quét cửa sổ tối của đêm nay: từ hoàng hôn kế tiếp (hoặc từ bây giờ
 * nếu trời đã tối) tới bình minh sau đó, lấy mẫu mỗi 15 phút. `now`
 * là thời điểm đang xem của trang — người đọc xem trước giờ tối thì
 * cửa sổ vẫn là đêm sắp tới, đúng như thẻ "Tối nay sẽ thấy".
 */
export function lessonTonight(
  engine: RawAstronomy,
  lat: number,
  lon: number,
  raHours: number,
  decDeg: number,
  now: Date,
): LessonTonight {
  const nowPos = equatorialAltAz(engine, raHours, decDeg, lat, lon, now);
  const sunset = nextSunset(engine, lat, lon, now);
  const start =
    sunset && sunset.getTime() > now.getTime() ? sunset : now;
  const sunrise = nextSunrise(engine, lat, lon, start);
  const end = sunrise
    ? sunrise.getTime()
    : start.getTime() + 12 * 3_600_000;

  let maxAltDeg = -90;
  let bestTime: Date | null = null;
  for (let t = start.getTime(); t <= end; t += STEP_MS) {
    const pos = equatorialAltAz(engine, raHours, decDeg, lat, lon, new Date(t));
    if (pos.altitudeDeg > maxAltDeg) {
      maxAltDeg = pos.altitudeDeg;
      bestTime = new Date(t);
    }
  }
  // Cửa sổ rỗng (không quét được điểm nào) — dùng chính hiện tại.
  if (bestTime === null) {
    maxAltDeg = nowPos.altitudeDeg;
    bestTime = now;
  }
  return {
    band: tonightBandFor(maxAltDeg),
    maxAltDeg,
    bestTime,
    nowAltDeg: nowPos.altitudeDeg,
    nowCompassVi: nowPos.compassVi,
    nowCompassEn: nowPos.compassEn,
  };
}
