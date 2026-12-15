import { ELEMENTS, type ChemElement } from "./elements";

/**
 * Hình học thuần cho chế độ bản đồ của bảng tuần hoàn (điện thoại lớn /
 * tablet, kiểm toán UX di động 2026-12-09 Major 4): lưới 18 cột được vẽ
 * ở kích thước tự nhiên cố định rồi thu/phóng + kéo bằng transform, thay
 * cho cuộn ngang 1020px trước đây. Mọi hàm ở đây không chạm DOM để kiểm
 * thử đơn vị được.
 */

/** Cạnh ô (px) ở kích thước tự nhiên của bản đồ và khe giữa các ô. */
export const MAP_TILE_PX = 56;
export const MAP_GAP_PX = 4;
export const MAP_COLS = 18;
/** 10 hàng dữ kiện: 7 hàng chính + 1 hàng khe (ypos 8) + 2 hàng f (9/10). */
export const MAP_ROWS = 10;
/** Chiều cao hàng khe giữa bảng chính và dãy f (khớp `h-2.5` của lưới). */
export const MAP_SPACER_PX = 10;

/** Phóng tối đa so với mức vừa khít chiều ngang. */
export const MAP_MAX_ZOOM = 2.5;

export interface MapSize {
  width: number;
  height: number;
}

export interface MapTransform {
  scale: number;
  tx: number;
  ty: number;
}

/** Hộp theo tọa độ lưới 1-based (xpos/ypos của dữ kiện). */
export interface GridBox {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Kích thước tự nhiên (chưa transform) của toàn bộ lưới bản đồ. */
export function mapContentSize(): MapSize {
  return {
    width: MAP_COLS * MAP_TILE_PX + (MAP_COLS - 1) * MAP_GAP_PX,
    height: contentHeight(),
  };
}

function rowHeight(ypos: number): number {
  return ypos === 8 ? MAP_SPACER_PX : MAP_TILE_PX;
}

/** Đỉnh (px) của hàng `ypos` tính từ đỉnh lưới. */
export function rowTop(ypos: number): number {
  let y = 0;
  for (let r = 1; r < ypos; r++) y += rowHeight(r) + MAP_GAP_PX;
  return y;
}

function contentHeight(): number {
  return rowTop(MAP_ROWS) + rowHeight(MAP_ROWS);
}

/** Hình chữ nhật (px, chưa transform) của một ô theo tọa độ lưới. */
export function cellRect(xpos: number, ypos: number): PixelRect {
  return {
    x: (xpos - 1) * (MAP_TILE_PX + MAP_GAP_PX),
    y: rowTop(ypos),
    width: MAP_TILE_PX,
    height: rowHeight(ypos),
  };
}

/** Hình chữ nhật (px) bao một hộp lưới, tính cả khe giữa các ô. */
export function boxRect(box: GridBox): PixelRect {
  const left = cellRect(box.minCol, box.minRow);
  const right = cellRect(box.maxCol, box.maxRow);
  return {
    x: left.x,
    y: left.y,
    width: right.x + right.width - left.x,
    height: right.y + right.height - left.y,
  };
}

/* ------------------------------------------------------------------ */
/* Họ nguyên tố cho chip “Nhảy tới”                                    */
/* ------------------------------------------------------------------ */

export type FamilyId =
  | "alkali"
  | "alkaline-earth"
  | "transition"
  | "halogen"
  | "noble"
  | "lanthanide"
  | "actinide";

export const FAMILY_IDS: FamilyId[] = [
  "alkali",
  "alkaline-earth",
  "transition",
  "halogen",
  "noble",
  "lanthanide",
  "actinide",
];

/**
 * Thành viên của từng họ theo định nghĩa của bản duyệt:
 * kiềm = nhóm 1 trừ H; chuyển tiếp = nhóm 3–12 của bảng chính
 * (hàng f có `group` = 3 trong dữ kiện nên phải giới hạn ypos ≤ 7,
 * nếu không dãy Lantan/Actini sẽ lọt vào họ chuyển tiếp).
 */
export function familyElements(
  family: FamilyId,
  elements: ChemElement[] = ELEMENTS,
): ChemElement[] {
  switch (family) {
    case "alkali":
      return elements.filter((e) => e.group === 1 && e.number !== 1);
    case "alkaline-earth":
      return elements.filter((e) => e.group === 2);
    case "transition":
      return elements.filter(
        (e) => e.group >= 3 && e.group <= 12 && e.ypos <= 7,
      );
    case "halogen":
      return elements.filter((e) => e.group === 17);
    case "noble":
      return elements.filter((e) => e.group === 18);
    case "lanthanide":
      return elements.filter((e) => e.number >= 57 && e.number <= 71);
    case "actinide":
      return elements.filter((e) => e.number >= 89 && e.number <= 103);
  }
}

/** Hộp lưới bao mọi nguyên tố của họ; null khi họ rỗng. */
export function familyBox(
  family: FamilyId,
  elements: ChemElement[] = ELEMENTS,
): GridBox | null {
  const members = familyElements(family, elements);
  if (members.length === 0) return null;
  return {
    minCol: Math.min(...members.map((e) => e.xpos)),
    maxCol: Math.max(...members.map((e) => e.xpos)),
    minRow: Math.min(...members.map((e) => e.ypos)),
    maxRow: Math.max(...members.map((e) => e.ypos)),
  };
}

/* ------------------------------------------------------------------ */
/* Toán viewport: kẹp transform, đóng khung, minimap                   */
/* ------------------------------------------------------------------ */

/** Mức thu nhỏ nhất: lưới vừa khít chiều ngang viewport. */
export function fitScale(viewport: MapSize): number {
  if (viewport.width <= 0) return 1;
  return viewport.width / mapContentSize().width;
}

export function clampScale(scale: number, viewport: MapSize): number {
  const min = fitScale(viewport);
  return Math.min(Math.max(scale, min), min * MAP_MAX_ZOOM);
}

function clampAxis(t: number, scaled: number, view: number): number {
  if (scaled <= view) return (view - scaled) / 2; // nhỏ hơn khung: căn giữa
  return Math.min(Math.max(t, view - scaled), 0);
}

/**
 * Kẹp transform để lưới không bao giờ bị kéo ra khỏi viewport:
 * scale trong [vừa khít, vừa khít × 2.5]; mỗi trục hoặc căn giữa
 * (khi nội dung nhỏ hơn khung) hoặc trượt trong đoạn [view − scaled, 0].
 */
export function clampTransform(t: MapTransform, viewport: MapSize): MapTransform {
  if (viewport.width <= 0 || viewport.height <= 0) return t;
  const content = mapContentSize();
  const scale = clampScale(t.scale, viewport);
  return {
    scale,
    tx: clampAxis(t.tx, content.width * scale, viewport.width),
    ty: clampAxis(t.ty, content.height * scale, viewport.height),
  };
}

/**
 * Sàn chạm của ô khi MỞ bản đồ (MOB-05): ở 640–1023px mức vừa-khít
 * toàn bảng cho ô ~37–43px, dưới sàn 44px — chạm nhầm nguyên tố kề.
 * Mở đầu phóng tới ô đúng 44px (bảng tràn khung, kéo/chụm như bản đồ
 * thật); người dùng vẫn chụm thu về vừa-khít được nếu muốn thấy toàn
 * bảng — đó là lựa chọn của họ, không phải mặc định.
 */
export const MAP_MIN_TOUCH_CELL_PX = 44;

/** Transform ban đầu: vừa khít chiều ngang nhưng ô không dưới sàn chạm. */
export function initialTransform(viewport: MapSize): MapTransform {
  const scale = Math.max(
    fitScale(viewport),
    MAP_MIN_TOUCH_CELL_PX / MAP_TILE_PX,
  );
  return clampTransform({ scale, tx: 0, ty: 0 }, viewport);
}

/**
 * Transform đóng khung một hộp lưới vào viewport: phóng to vừa đủ để
 * hộp (cộng lề `padding` px mỗi phía) nằm trọn trong khung, căn giữa,
 * rồi kẹp theo luật viewport.
 */
export function frameBox(
  box: GridBox,
  viewport: MapSize,
  padding = 24,
): MapTransform {
  const rect = boxRect(box);
  const min = fitScale(viewport);
  const fitW = (viewport.width - padding * 2) / rect.width;
  const fitH = (viewport.height - padding * 2) / rect.height;
  const scale = Math.min(Math.max(Math.min(fitW, fitH), min), min * MAP_MAX_ZOOM);
  return clampTransform(
    {
      scale,
      tx: viewport.width / 2 - (rect.x + rect.width / 2) * scale,
      ty: viewport.height / 2 - (rect.y + rect.height / 2) * scale,
    },
    viewport,
  );
}

/** Transform đưa một điểm nội dung (px) về giữa viewport, giữ nguyên scale. */
export function centerOnPoint(
  point: { x: number; y: number },
  scale: number,
  viewport: MapSize,
): MapTransform {
  return clampTransform(
    {
      scale,
      tx: viewport.width / 2 - point.x * scale,
      ty: viewport.height / 2 - point.y * scale,
    },
    viewport,
  );
}

/**
 * Dịch tối thiểu để một hình chữ nhật nội dung (px) hiện trọn trong
 * viewport; trả nguyên transform khi hình đã nằm trọn (có lề `margin`).
 */
export function panToReveal(
  t: MapTransform,
  viewport: MapSize,
  rect: PixelRect,
  margin = 8,
): MapTransform {
  const left = rect.x * t.scale + t.tx;
  const top = rect.y * t.scale + t.ty;
  const right = left + rect.width * t.scale;
  const bottom = top + rect.height * t.scale;
  let { tx, ty } = t;
  if (left < margin) tx += margin - left;
  else if (right > viewport.width - margin) tx -= right - (viewport.width - margin);
  if (top < margin) ty += margin - top;
  else if (bottom > viewport.height - margin) ty -= bottom - (viewport.height - margin);
  if (tx === t.tx && ty === t.ty) return t;
  const clamped = clampTransform({ scale: t.scale, tx, ty }, viewport);
  // Kẹp có thể xoá đúng phần dịch vừa tính (ví dụ trục đã căn giữa):
  // khi đó giữ nguyên object cũ để nơi gọi khỏi phải vẽ lại vô ích.
  return clamped.tx === t.tx && clamped.ty === t.ty && clamped.scale === t.scale
    ? t
    : clamped;
}

/** Vùng lưới đang nhìn thấy, theo % kích thước nội dung — cho minimap. */
export function minimapViewportRect(
  t: MapTransform,
  viewport: MapSize,
): { leftPct: number; topPct: number; widthPct: number; heightPct: number } {
  const content = mapContentSize();
  const clampPct = (v: number) => Math.min(Math.max(v, 0), 100);
  const left = clampPct((-t.tx / t.scale / content.width) * 100);
  const top = clampPct((-t.ty / t.scale / content.height) * 100);
  const right = clampPct(((viewport.width - t.tx) / t.scale / content.width) * 100);
  const bottom = clampPct(((viewport.height - t.ty) / t.scale / content.height) * 100);
  return {
    leftPct: left,
    topPct: top,
    widthPct: Math.max(right - left, 0),
    heightPct: Math.max(bottom - top, 0),
  };
}

/** Khoảng cột (nhóm) đang nhìn thấy, 1–18, suy từ transform — cho nhãn minimap. */
export function visibleColumnRange(
  t: MapTransform,
  viewport: MapSize,
): { from: number; to: number } {
  const step = MAP_TILE_PX + MAP_GAP_PX;
  const firstPx = -t.tx / t.scale;
  const lastPx = (viewport.width - t.tx) / t.scale;
  const clampCol = (v: number) => Math.min(Math.max(v, 1), MAP_COLS);
  return {
    from: clampCol(Math.floor(firstPx / step) + 1),
    to: clampCol(Math.ceil(lastPx / step)),
  };
}
