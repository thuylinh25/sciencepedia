import {
  DEFAULT_LOCATION,
  SKY_LOCATIONS,
  findSkyLocation,
  type SkyLocation,
} from "./locations";

/**
 * Lựa chọn nơi quan sát của người đọc, lưu ngay trong trình duyệt.
 *
 * Linh báo 2026-12-12: đang ở Việt Trì nhưng trang luôn mở ở Hà Nội. Trước
 * bản sửa này trang chỉ có mặc định Hà Nội, `?loc` của liên kết chia sẻ và
 * nút định vị thủ công; lựa chọn không sống qua lần tải lại. Thứ tự quyết
 * định khi mở trang nay là:
 *
 *   1. `?loc` hợp lệ — liên kết được chia sẻ phải mở đúng khung cảnh người
 *      gửi đang xem, kể cả khi máy người nhận đã lưu một nơi khác. Mở liên
 *      kết KHÔNG ghi đè lựa chọn đã lưu của người nhận.
 *   2. Lựa chọn đã lưu trong localStorage (nơi danh mục người đọc tự chọn,
 *      hoặc toạ độ định vị lần trước).
 *   3. Định vị trình duyệt — chỉ xin quyền khi chưa có hai nguồn trên.
 *   4. Mặc định Hà Nội khi định vị bị từ chối/không hỗ trợ/hết thời gian.
 *
 * Toạ độ chỉ nằm trong localStorage của chính trình duyệt này: không lên
 * URL (xem ghi chú trạng thái URL trong `night-sky.tsx`), không gửi máy
 * chủ, không qua dịch vụ geocoding nào.
 */

export const SKY_LOCATION_STORAGE_KEY = "night-sky-location-v1";

/** Chỉ gắn tên thành phố danh mục khi toạ độ thật sự ở gần thành phố đó.
 *  Việt Trì cách tâm Hà Nội khoảng 57 km nên phải mang nhãn chung "Vị trí của
 *  bạn", không được mượn tên Hà Nội chỉ vì đó là mục gần nhất. */
export const NEAREST_PRESET_LABEL_MAX_KM = 30;

export type CustomSkyLocation = {
  lat: number;
  lon: number;
  tz: string;
  /** Thành phố danh mục đủ gần để dùng làm nhãn, nếu có. Toạ độ tính trời
   *  vẫn là toạ độ thật, không phải tâm thành phố. */
  nearestId?: string;
};

export type SavedSkyLocation =
  | { kind: "preset"; id: string }
  | ({ kind: "custom" } & CustomSkyLocation);

export type InitialLocationDecision =
  | { source: "url"; id: string }
  | { source: "saved"; saved: SavedSkyLocation }
  | { source: "geolocation"; fallbackId: string };

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function isValidCoordinates(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lon === "number" &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180
  );
}

function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || tz.length === 0) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Đọc lựa chọn đã lưu; dữ liệu hỏng/cũ lạ đều coi như chưa từng lưu để
 *  trang rơi về định vị/mặc định thay vì sập vì một khoá localStorage. */
export function parseSavedSkyLocation(
  raw: string | null,
): SavedSkyLocation | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  if (record.kind === "preset") {
    return typeof record.id === "string" && findSkyLocation(record.id)
      ? { kind: "preset", id: record.id }
      : null;
  }
  if (record.kind === "custom") {
    if (!isValidCoordinates(record.lat, record.lon)) return null;
    if (!isValidTimeZone(record.tz)) return null;
    const nearestId =
      typeof record.nearestId === "string" &&
      findSkyLocation(record.nearestId)
        ? record.nearestId
        : undefined;
    return {
      kind: "custom",
      lat: record.lat as number,
      lon: record.lon as number,
      tz: record.tz,
      ...(nearestId ? { nearestId } : {}),
    };
  }
  return null;
}

export function loadSavedSkyLocation(
  storage: StorageLike,
): SavedSkyLocation | null {
  try {
    return parseSavedSkyLocation(storage.getItem(SKY_LOCATION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function persistSkyLocation(
  storage: StorageLike,
  saved: SavedSkyLocation,
): void {
  try {
    storage.setItem(SKY_LOCATION_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // localStorage đầy/bị chặn: trang vẫn chạy với lựa chọn trong phiên.
  }
}

/** Khoảng cách vòng tròn lớn (haversine), km. */
export function distanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

/** Thành phố danh mục gần nhất CHỈ khi đủ gần để gắn nhãn trung thực. */
export function nearestPresetWithinLabelRange(
  lat: number,
  lon: number,
): SkyLocation | undefined {
  let nearest: SkyLocation | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;
  for (const location of SKY_LOCATIONS) {
    const distance = distanceKm({ lat, lon }, location);
    if (distance < nearestDistance) {
      nearest = location;
      nearestDistance = distance;
    }
  }
  return nearestDistance <= NEAREST_PRESET_LABEL_MAX_KM ? nearest : undefined;
}

export function customLocationFromCoordinates(
  lat: number,
  lon: number,
  tz: string,
): CustomSkyLocation {
  const nearest = nearestPresetWithinLabelRange(lat, lon);
  return { lat, lon, tz, ...(nearest ? { nearestId: nearest.id } : {}) };
}

/** Nhãn hiển thị của một vị trí định vị: tên thành phố khi thật sự ở gần,
 *  còn lại nhãn chung theo ngôn ngữ giao diện. */
export function customLocationLabel(
  custom: CustomSkyLocation,
  isEnglish: boolean,
  genericLabel: string,
): string {
  const nearest = custom.nearestId
    ? findSkyLocation(custom.nearestId)
    : undefined;
  if (!nearest) return genericLabel;
  return isEnglish ? nearest.nameEn : nearest.name;
}

/**
 * Quyết định nơi quan sát lúc mở trang. Định vị là bất đồng bộ nên quyết
 * định thứ ba chỉ nói "hãy xin định vị, trong lúc chờ/từ chối thì đứng ở
 * mặc định" — component thực thi phần xin quyền.
 */
export function resolveInitialLocation(input: {
  locParam: string | null;
  saved: SavedSkyLocation | null;
}): InitialLocationDecision {
  if (input.locParam && findSkyLocation(input.locParam)) {
    return { source: "url", id: input.locParam };
  }
  if (input.saved) return { source: "saved", saved: input.saved };
  return { source: "geolocation", fallbackId: DEFAULT_LOCATION.id };
}
