/**
 * Hình học của lớp ẢNH THẬT (chế độ "Thực tế"): mỗi điểm ảnh trên khung
 * trời phải biết nó đang nhìn về hướng nào trên thiên cầu, để lấy đúng
 * mảnh của ảnh toàn cảnh Ngân Hà ESO (hệ toạ độ thiên hà) mà đắp vào.
 *
 * Chuỗi biến đổi, và vì sao mỗi mắt xích phải khớp với một nguồn khác:
 *
 * 1. Điểm ảnh → (phương vị, độ cao): hàm NGƯỢC của phép chiếu lập thể
 *    của chính VirtualSky (`xy2azel` trong `virtualsky.js`, gồm cả
 *    PATCH-SCIENCEPEDIA-2 — hệ số `f = 0.42·30/fov` — và
 *    PATCH-SCIENCEPEDIA-7 — tâm phép chiếu ở độ cao `el_off`, neo ở
 *    MÉP DƯỚI canvas). Lớp ảnh mà dùng phép chiếu "gần đúng" khác là
 *    sao trong ảnh lệch khỏi chấm sao engine vẽ ngay; ở đây sao chép
 *    từng dòng công thức của engine nên hai lớp khớp nhau theo cấu
 *    trúc, và kiểm thử vòng tròn (đi → về) chốt lại.
 * 2. (phương vị, độ cao) → (xích kinh, xích vĩ): hình học cầu chuẩn
 *    theo giờ sao địa phương + vĩ độ người xem.
 * 3. (xích kinh, xích vĩ) → (kinh độ, vĩ độ thiên hà): ma trận quay
 *    J2000 chuẩn (định nghĩa IAU qua cực thiên hà bắc tại
 *    RA 12h51,15m, Dec +27,13° và kinh độ gốc của tâm thiên hà) —
 *    kiểm thử chốt bằng tâm thiên hà, Đám mây Magellan Lớn và cực
 *    thiên cầu bắc, ba mốc độc lập nhau.
 *
 * Tệp này thuần toán, không DOM/WebGL: `photo-layer.tsx` cài cùng
 * công thức trong shader GLSL, còn kiểm thử chạy ở đây.
 */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export type StereoView = {
  /** Lệch phương vị nội bộ của engine (độ): phương vị tâm khung
      bằng `azOff + 180`. */
  azOffDeg: number;
  /** Lệch độ cao nội bộ của engine (độ, kẹp [-15, 85]). */
  elOffDeg: number;
  /** Góc nhìn hiện tại (độ, engine kẹp [1, 60]). */
  fovDeg: number;
};

/** Hệ số tỉ lệ của phép chiếu lập thể — đúng dòng PATCH-2 của engine. */
function stereoF(fovDeg: number): number {
  return typeof fovDeg === "number" && fovDeg > 0 ? (0.42 * 30) / fovDeg : 0.42;
}

/**
 * Chiều một hướng tuyệt đối (độ) ra điểm ảnh — bản cổng TS của
 * `azel2xy` khối 'stereo' trong virtualsky.js. Engine nhận phương vị
 * TƯƠNG ĐỐI (đã trừ `az_off`); hàm này nhận phương vị tuyệt đối cho
 * dễ dùng và tự trừ. Toạ độ px là điểm CSS, gốc trên–trái như canvas.
 */
export function stereoDirectionToPixel(
  azDeg: number,
  altDeg: number,
  w: number,
  h: number,
  view: StereoView,
): { x: number; y: number } {
  const f = stereoF(view.fovDeg);
  const az = (azDeg - view.azOffDeg) * D2R;
  const el = altDeg * D2R;
  const el1 = view.elOffDeg * D2R;
  const sinel1 = Math.sin(el1);
  const cosel1 = Math.cos(el1);
  const cosaz = Math.cos(az - Math.PI);
  const sinaz = Math.sin(az - Math.PI);
  const sinel = Math.sin(el);
  const cosel = Math.cos(el);
  const k = 2 / (1 + sinel1 * sinel + cosel1 * cosel * cosaz);
  return {
    x: w / 2 + f * k * h * cosel * sinaz,
    y: h - f * k * h * (cosel1 * sinel - sinel1 * cosel * cosaz),
  };
}

/**
 * Hàm ngược: điểm ảnh → hướng tuyệt đối — bản cổng TS của `xy2azel`
 * khối 'stereo'. Hệ toạ độ trung gian của engine đo từ tâm–đáy canvas
 * theo đơn vị chiều cao: X = (x − w/2)/h, Y = (h − y)/h; điểm neo
 * (X = Y = 0) là điểm tiếp xúc của phép chiếu, hướng
 * (phương vị = az_off + 180°, độ cao = el_off).
 */
export function stereoPixelToDirection(
  x: number,
  y: number,
  w: number,
  h: number,
  view: StereoView,
): { azDeg: number; altDeg: number } {
  const f = stereoF(view.fovDeg);
  const el1 = view.elOffDeg * D2R;
  const sinel1 = Math.sin(el1);
  const cosel1 = Math.cos(el1);
  const X = (x - w / 2) / h;
  const Y = (h - y) / h;
  const P = Math.sqrt(X * X + Y * Y);
  if (P < 1e-12) {
    // Đúng điểm neo: giới hạn của công thức khi P → 0 (mẫu số P ở
    // thành phần độ cao) — phương vị tương đối tiến về π.
    return {
      azDeg: normalizeDeg(view.azOffDeg + 180),
      altDeg: view.elOffDeg,
    };
  }
  const c = 2 * Math.atan2(P, 2 * f);
  const el = Math.asin(
    clamp(Math.cos(c) * sinel1 + (Y * Math.sin(c) * cosel1) / P, -1, 1),
  );
  const azRel =
    Math.PI +
    Math.atan2(
      X * Math.sin(c),
      P * cosel1 * Math.cos(c) - Y * sinel1 * Math.sin(c),
    );
  return {
    azDeg: normalizeDeg(azRel * R2D + view.azOffDeg),
    altDeg: el * R2D,
  };
}

/**
 * (phương vị, độ cao) → (xích kinh giờ, xích vĩ độ) cho người xem ở
 * vĩ độ `latDeg` tại giờ sao địa phương `lstHours`. Công thức cầu
 * chuẩn với phương vị đo từ Bắc theo chiều Đông — cùng quy ước với
 * `Horizon()` của astronomy-engine mà phần còn lại của trang dùng.
 */
export function altAzToRaDec(
  altDeg: number,
  azDeg: number,
  lstHours: number,
  latDeg: number,
): { raHours: number; decDeg: number } {
  const alt = altDeg * D2R;
  const az = azDeg * D2R;
  const lat = latDeg * D2R;
  const sinDec =
    Math.sin(alt) * Math.sin(lat) + Math.cos(alt) * Math.cos(lat) * Math.cos(az);
  const dec = Math.asin(clamp(sinDec, -1, 1));
  // Góc giờ qua hai thành phần chiếu lên khung xích đạo địa phương —
  // atan2 giữ đúng góc phần tư ở cả vùng quanh thiên đỉnh/cực, nơi
  // công thức acos thuần mất dấu.
  const hourAngle = Math.atan2(
    -Math.cos(alt) * Math.sin(az),
    Math.sin(alt) * Math.cos(lat) -
      Math.cos(alt) * Math.cos(az) * Math.sin(lat),
  );
  const raHours = normalizeHours(lstHours - hourAngle / D2R / 15);
  return { raHours, decDeg: dec * R2D };
}

/**
 * Ma trận quay xích đạo J2000 → thiên hà (hằng số chuẩn, ví dụ như
 * bảng A.1 của Binney & Merrifield / số liệu Hipparcos của ESA):
 * hàng i là thành phần của trục thiên hà thứ i trong hệ xích đạo.
 */
const GALACTIC_ROTATION: ReadonlyArray<readonly [number, number, number]> = [
  [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];

/** (xích kinh giờ, xích vĩ độ) → (kinh độ, vĩ độ thiên hà, độ). */
export function raDecToGalactic(
  raHours: number,
  decDeg: number,
): { lDeg: number; bDeg: number } {
  const ra = raHours * 15 * D2R;
  const dec = decDeg * D2R;
  const eq: readonly [number, number, number] = [
    Math.cos(dec) * Math.cos(ra),
    Math.cos(dec) * Math.sin(ra),
    Math.sin(dec),
  ];
  const [gx, gy, gz] = GALACTIC_ROTATION.map(
    (row) => row[0] * eq[0] + row[1] * eq[1] + row[2] * eq[2],
  ) as [number, number, number];
  return {
    lDeg: normalizeDeg(Math.atan2(gy, gx) * R2D),
    bDeg: Math.asin(clamp(gz, -1, 1)) * R2D,
  };
}

/** Cả chuỗi: hướng nhìn (phương vị/độ cao) → toạ độ thiên hà. */
export function directionToGalactic(
  altDeg: number,
  azDeg: number,
  lstHours: number,
  latDeg: number,
): { lDeg: number; bDeg: number } {
  const { raHours, decDeg } = altAzToRaDec(altDeg, azDeg, lstHours, latDeg);
  return raDecToGalactic(raHours, decDeg);
}

/**
 * Dấu của trục u trong ảnh toàn cảnh ESO: ảnh vẽ bầu trời NHÌN TỪ
 * TRONG thiên cầu ra (quy ước bản đồ sao) nên kinh độ thiên hà tăng
 * về phía TRÁI của ảnh — tâm thiên hà (l = 0) ở giữa ảnh, l = 180°
 * ở hai mép nối. u = 0,5 − l/360 ứng với dấu −1 ở đây.
 *
 * Đây là hằng số DUY NHẤT phải lật nếu ảnh chụp kiểm chứng trên bản
 * xem trước cho thấy dải Ngân Hà bị gương so với nhãn chòm sao:
 * đổi thành 1 — shader trong photo-layer.tsx nội suy thẳng hằng số
 * này vào mã GLSL nên một chỗ sửa là đủ cả hai nơi.
 */
export const PANORAMA_U_SIGN = -1;

/**
 * (kinh độ, vĩ độ thiên hà) → toạ độ mẫu (u, v) của ảnh toàn cảnh
 * equirectangular 2:1. v tính theo quy ước WebGL với
 * `UNPACK_FLIP_Y_WEBGL = true` khi nạp ảnh: v = 1 là hàng trên cùng
 * của ảnh (b = +90°), v = 0 là hàng dưới cùng (b = −90°).
 */
export function galacticToPanoramaUv(
  lDeg: number,
  bDeg: number,
): { u: number; v: number } {
  const uRaw = 0.5 + (PANORAMA_U_SIGN * lDeg) / 360;
  return { u: ((uRaw % 1) + 1) % 1, v: 0.5 + bDeg / 180 };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function normalizeHours(hours: number): number {
  return ((hours % 24) + 24) % 24;
}
