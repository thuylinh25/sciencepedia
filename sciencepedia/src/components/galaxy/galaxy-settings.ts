export type CameraView = "top" | "side" | "free";

export type GalaxySettings = {
  playing: boolean;
  speed: number;
  showLabels: boolean;
  showSun: boolean;
  showObjects: boolean;
  view: CameraView;
  /** Chuyến bay tự động qua các chặng trong TOUR_STOPS */
  tour: boolean;
  /**
   * Chế độ khoa học: thêm mặt phẳng thiên hà, hai mặt biên độ dao động và
   * các con số kèm hệ số phóng đại đang dùng.
   */
  scientific: boolean;
};

/**
 * Mặc định trang Ngân Hà mọi thiết bị (Linh 2026-12-22): lớp Tinh vân &
 * cụm sao tắt khi mở trang, kể cả desktop; người dùng bật tay trong tuỳ
 * chọn mới hiện. Trước đây chỉ mobile tắt, desktop hiện.
 */
export const DEFAULT_GALAXY_SETTINGS: GalaxySettings = {
  playing: true,
  speed: 1,
  showLabels: true,
  showSun: true,
  showObjects: false,
  view: "free",
  tour: false,
  scientific: false,
};
