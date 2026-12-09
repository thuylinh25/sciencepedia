import type { LearnStar } from "./learn-stars-data";

/**
 * Hình học của hình nối (sơ đồ que) cho chế độ "Học chòm sao" (PR-G):
 * đọc `lines_latin.json` của engine, định thứ tự VẼ cho các đoạn, và
 * chiếu hình lên mặt phẳng tiếp tuyến (gnomonic) quanh tâm chòm để vẽ
 * bằng SVG. Mọi hàm thuần dữ liệu, kiểm thử được.
 *
 * ## Kiểm chứng thứ tự đoạn (điểm build-time mà bản thiết kế dặn dò)
 *
 * Thứ tự đoạn trong `lines_latin.json` là thứ tự hình học của nguồn
 * dữ liệu gốc, KHÔNG phải thứ tự vẽ tự nhiên: Thiên Hậu tình cờ là một
 * chuỗi liền (8886–6686–4427–3179–746), nhưng Đại Hùng nhảy qua lại
 * giữa gáo và cán, Lạp Hộ rẽ nhánh ở vai/đai lưng. Vẽ theo đúng thứ tự
 * tệp sẽ khiến "bút" nhảy lung tung giữa các phần không kề nhau.
 * `traceOrder` vì thế sắp lại các đoạn bằng thuật toán tham lam theo
 * liên thông: đi tiếp từ đầu mút vừa vẽ khi được, hết đường mới nhảy
 * sang đoạn chưa vẽ gần nhất còn nối được với phần đã vẽ. Bài học
 * không cần bảng thứ tự vẽ riêng cho từng chòm — thứ tự suy ra từ
 * chính hình học, và kiểm thử chốt tính chất của nó (đủ đoạn, không
 * trùng, tính liên thông tham lam) thay vì chốt một danh sách cứng.
 */

export type FigureSegment = readonly [number, number];

export type ConstellationFigure = {
  /** Viết tắt IAU, ví dụ "Ori" — khoá của `lines_latin.json`. */
  abbr: string;
  centreRaDeg: number;
  centreDecDeg: number;
  segments: FigureSegment[];
  /** Mọi số HIP là đầu mút của ít nhất một đoạn. */
  vertexHips: number[];
};

/** Một dòng của `lines_latin.json`: [viết tắt, RA tâm (độ), Dec tâm
    (độ), rồi các cặp HIP nối tiếp nhau thành từng đoạn]. */
type LinesRow = [string, number, number, ...number[]];

/**
 * Đọc dữ liệu `lines_latin.json` (định dạng của engine) thành bản đồ
 * viết tắt → hình. Dữ liệu hỏng hình dạng thì bỏ qua dòng đó thay vì
 * sập cả trang — hình thiếu một chòm chỉ làm mất bài của chòm đó.
 */
export function parseLinesJson(data: unknown): Map<string, ConstellationFigure> {
  const figures = new Map<string, ConstellationFigure>();
  const rows = (data as { lines?: unknown })?.lines;
  if (!Array.isArray(rows)) return figures;
  for (const row of rows as LinesRow[]) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const [abbr, centreRaDeg, centreDecDeg, ...hips] = row;
    if (typeof abbr !== "string") continue;
    const segments: FigureSegment[] = [];
    const vertices = new Set<number>();
    for (let i = 0; i + 1 < hips.length; i += 2) {
      const a = hips[i];
      const b = hips[i + 1];
      if (typeof a !== "number" || typeof b !== "number" || a === b) continue;
      segments.push([a, b]);
      vertices.add(a);
      vertices.add(b);
    }
    if (segments.length === 0) continue;
    figures.set(abbr, {
      abbr,
      centreRaDeg,
      centreDecDeg,
      segments,
      vertexHips: [...vertices],
    });
  }
  return figures;
}

/**
 * Thứ tự vẽ tham lam theo liên thông (xem ghi chú đầu tệp): bắt đầu ở
 * đoạn đầu tiên của tệp; mỗi bước ưu tiên đoạn chưa vẽ chứa đầu mút
 * vừa vẽ xong (đi tiếp như một nét bút), không có thì lấy đoạn chưa vẽ
 * đầu tiên nối được với bất kỳ đỉnh nào đã vẽ, hết nữa mới nhảy sang
 * đoạn chưa vẽ đầu tiên còn lại. Tất định theo thứ tự tệp.
 */
export function traceOrder(segments: readonly FigureSegment[]): FigureSegment[] {
  if (segments.length === 0) return [];
  const remaining = [...segments];
  const ordered: FigureSegment[] = [remaining.shift()!];
  const drawnVertices = new Set<number>(ordered[0]);
  let pen = ordered[0][1];
  while (remaining.length > 0) {
    let index = remaining.findIndex(([a, b]) => a === pen || b === pen);
    if (index < 0) {
      index = remaining.findIndex(
        ([a, b]) => drawnVertices.has(a) || drawnVertices.has(b),
      );
    }
    if (index < 0) index = 0;
    const [segment] = remaining.splice(index, 1);
    ordered.push(segment);
    // Đầu bút đi tiếp từ đầu mút XA điểm chạm: nếu đoạn nối bằng đỉnh
    // đã vẽ thì bước sang đỉnh còn lại; nhảy đoạn thì đứng ở đầu cuối.
    pen =
      segment[0] === pen || drawnVertices.has(segment[0])
        ? segment[1]
        : segment[0];
    drawnVertices.add(segment[0]);
    drawnVertices.add(segment[1]);
  }
  return ordered;
}

export type ProjectedPoint = { x: number; y: number };

export type ProjectedFigure = {
  /** Kích thước viewBox: bề ngang luôn 100, bề cao theo tỉ lệ thật
      của hình sau khi chiếu (kẹp 54–160 để chòm quá dài/quá dẹt vẫn
      đọc được). */
  width: 100;
  height: number;
  points: ReadonlyMap<number, ProjectedPoint>;
  /** Các đoạn theo thứ tự vẽ của `traceOrder`. */
  orderedSegments: FigureSegment[];
};

/**
 * Gộp nhiều hình nối thành một hình chung quanh tâm trung bình —
 * cho bài gộp Tam giác mùa hè: ba chòm phải nằm trong CÙNG một khung
 * chiếu thì tam giác nối ba sao neo mới thành hình. Một hình thì trả
 * chính nó.
 */
export function combineFigures(
  figures: readonly ConstellationFigure[],
): ConstellationFigure | null {
  if (figures.length === 0) return null;
  if (figures.length === 1) return figures[0];
  const segments = figures.flatMap((figure) => figure.segments);
  const vertices = new Set<number>();
  for (const [a, b] of segments) {
    vertices.add(a);
    vertices.add(b);
  }
  return {
    abbr: figures.map((figure) => figure.abbr).join("+"),
    centreRaDeg:
      figures.reduce((sum, f) => sum + f.centreRaDeg, 0) / figures.length,
    centreDecDeg:
      figures.reduce((sum, f) => sum + f.centreDecDeg, 0) / figures.length,
    segments,
    vertexHips: [...vertices],
  };
}

const DEG = Math.PI / 180;

/**
 * Chiếu hình nối lên mặt phẳng tiếp tuyến tại tâm chòm (phép chiếu
 * gnomonic — cùng họ phép chiếu mà các bản đồ sao dùng cho một vùng
 * trời nhỏ): xích kinh tăng về phía TRÁI như khi ngước nhìn trời thật
 * (Đông ở tay trái khi quay mặt về Nam), xích vĩ tăng lên trên. Hình
 * được co giãn ĐỀU hai trục (không bóp méo hình tượng) và căn giữa
 * trong viewBox với lề 8 đơn vị.
 */
export function projectFigure(
  figure: ConstellationFigure,
  stars: Readonly<Record<number, LearnStar>>,
): ProjectedFigure {
  const ra0 = figure.centreRaDeg * DEG;
  const dec0 = figure.centreDecDeg * DEG;
  const raw = new Map<number, { x: number; y: number }>();
  for (const hip of figure.vertexHips) {
    const star = stars[hip];
    if (!star) continue;
    const ra = star.raDeg * DEG;
    const dec = star.decDeg * DEG;
    const deltaRa = ra - ra0;
    const denom =
      Math.sin(dec0) * Math.sin(dec) +
      Math.cos(dec0) * Math.cos(dec) * Math.cos(deltaRa);
    // Đỉnh ở quá xa tâm (> ~80°) thì phép chiếu gnomonic nổ — hình
    // nối của một chòm không bao giờ tới đó; bỏ qua cho an toàn.
    if (denom <= 0.17) continue;
    const x =
      (Math.cos(dec) * Math.sin(deltaRa)) / denom;
    const y =
      (Math.cos(dec0) * Math.sin(dec) -
        Math.sin(dec0) * Math.cos(dec) * Math.cos(deltaRa)) /
      denom;
    // Đảo dấu x: trên trời thật, xích kinh tăng về phía Đông = phía
    // trái của người ngước nhìn (mặt quay về Nam, Đông bên trái).
    raw.set(hip, { x: -x, y });
  }

  const xs = [...raw.values()].map((p) => p.x);
  const ys = [...raw.values()].map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const PAD = 8;
  const scale = (100 - PAD * 2) / spanX;
  const height = Math.min(160, Math.max(54, spanY * scale + PAD * 2));
  // Nếu bề cao bị kẹp, co lại theo trục dọc cho vừa thay vì tràn.
  const scaleY = Math.min(scale, (height - PAD * 2) / spanY);
  const usedScale = Math.min(scale, scaleY);
  const offsetX = (100 - spanX * usedScale) / 2;
  const offsetY = (height - spanY * usedScale) / 2;

  const points = new Map<number, ProjectedPoint>();
  for (const [hip, p] of raw) {
    points.set(hip, {
      x: offsetX + (p.x - minX) * usedScale,
      y: height - (offsetY + (p.y - minY) * usedScale),
    });
  }
  return {
    width: 100,
    height,
    points,
    orderedSegments: traceOrder(figure.segments),
  };
}

/** Bán kính chấm sao trên sơ đồ (đơn vị viewBox) theo cấp sao biểu
    kiến: sao sáng nhất (cấp −1,5) ≈ 2,6; sao cấp 5 ≈ 0,9. */
export function starRadiusForMag(magnitude: number): number {
  return Math.min(2.6, Math.max(0.85, 2.35 - 0.42 * magnitude));
}
