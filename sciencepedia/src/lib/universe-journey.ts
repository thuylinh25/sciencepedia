/**
 * Chuyến du hành qua vũ trụ ("Du hành") của trang /universe — Linh yêu cầu
 * 2026-12-14: "thêm chức năng du hành qua vũ trụ giống dải ngân hà".
 *
 * Ngôn ngữ tương tác mirror chuyến bay của trang Ngân Hà (nút Rocket trong
 * pill kính, thẻ lời dẫn nổi trên sân khấu, camera bay tới từng chặng rồi
 * dừng đọc), bổ sung tạm dừng/tiếp/lùi/Esc theo brief. Dữ kiện chặng +
 * máy trạng thái nằm ở đây, thuần tuý để test không cần DOM/WebGL;
 * `universe-scene.tsx` chỉ thi hành chuyển động camera.
 *
 * TRUNG THỰC DỮ LIỆU: cảnh là dữ liệu giả lập (nhãn "Dữ liệu giả lập" trên
 * trang). Các mốc có thật trong `COSMIC_LANDMARKS` mang khoảng cách đo thật
 * nhưng HƯỚNG đặt tuỳ ý cho dễ đọc — lời dẫn không được trình bày vị trí
 * trong mô hình như vị trí đo được; ghi chú giả lập nằm ở thẻ chú giải và
 * cuối trang, không lặp trong thẻ lời dẫn. Chặng sợi vật chất/toàn cảnh không gắn với một vật thể có tên nào:
 * sợi và khoảng rỗng là hình thái của toàn cảnh, camera chỉ lùi ra nhìn.
 */

import {
  COSMIC_LANDMARKS,
  landmarkPosition,
  type CosmicLandmark,
} from "@/lib/universe-data";

export type UniverseJourneyStop = {
  id: string;
  name: string;
  nameEn: string;
  /** Mốc có thật mà camera ngắm vào; null = chặng hình thái/toàn cảnh. */
  landmarkId: string | null;
  /** Điểm ngắm khi không có mốc (đơn vị cảnh); bỏ qua nếu có landmarkId. */
  target?: [number, number, number];
  /** Khoảng cách camera đứng cách điểm ngắm, đơn vị cảnh. */
  distance: number;
  /** Nâng camera lên trên điểm ngắm, đơn vị cảnh. */
  height: number;
  caption: string;
  captionEn: string;
};

/**
 * Bảy chặng theo thang tăng dần, mọi chặng đều trỏ vào thứ thật sự có
 * trong cảnh: sáu mốc gắn tên của `COSMIC_LANDMARKS` (Andromeda gộp vào
 * chặng Cụm địa phương vì hai mốc cách nhau 2,5 Mly — ở tỉ lệ cảnh này
 * chúng gần như trùng một điểm) cộng chặng sợi vật chất và toàn cảnh.
 */
export const UNIVERSE_JOURNEY_STOPS: UniverseJourneyStop[] = [
  {
    id: "milky-way",
    name: "Ngân Hà — nhà của chúng ta",
    nameEn: "The Milky Way — our home",
    landmarkId: "milky-way",
    distance: 11,
    height: 3.5,
    caption:
      "Chuyến bay bắt đầu tại vòng ngắm vàng: Ngân Hà của chúng ta. Ở tỉ lệ này cả thiên hà nhỏ hơn một điểm ảnh — chấm sáng chỉ là dấu vị trí.",
    captionEn:
      "The journey starts at the yellow reticle: our Milky Way. At this scale the whole galaxy is smaller than a pixel — the marker is only a position flag.",
  },
  {
    id: "local-group",
    name: "Cụm địa phương",
    nameEn: "The Local Group",
    landmarkId: "local-group",
    distance: 15,
    height: 5,
    caption:
      "Khoảng 80 thiên hà liên kết hấp dẫn với nhau, Ngân Hà và Andromeda là hai thành viên lớn nhất. Andromeda cách chúng ta 2,5 triệu năm ánh sáng và đang lao tới, sẽ sáp nhập sau khoảng 4,5 tỉ năm.",
    captionEn:
      "About 80 gravitationally bound galaxies, dominated by the Milky Way and Andromeda. Andromeda is 2.5 million light-years away and approaching — the two will merge in roughly 4.5 billion years.",
  },
  {
    id: "virgo",
    name: "Đám Virgo",
    nameEn: "The Virgo Cluster",
    landmarkId: "virgo",
    distance: 11,
    height: 4,
    caption:
      "Đám thiên hà gần nhất, cách chúng ta 54 triệu năm ánh sáng với khoảng 1.300 thiên hà. Cụm địa phương chỉ là một nhánh nhỏ ở rìa siêu đám mang tên nó.",
    captionEn:
      "The nearest galaxy cluster, 54 million light-years away with some 1,300 galaxies. The Local Group is only a small outlying branch of the supercluster named after it.",
  },
  {
    id: "filament",
    name: "Sợi vật chất",
    nameEn: "Matter filaments",
    landmarkId: null,
    target: [0, 0, 0],
    distance: 22,
    height: 8,
    caption:
      "Lùi ra xa hơn, thiên hà không rải đều: chúng tụ dọc theo những sợi khí và vật chất tối dày hàng chục triệu năm ánh sáng, bao quanh các khoảng rỗng gần như không có thiên hà. Đây là hình thái giả lập của mạng vũ trụ, không phải bản đồ đo được.",
    captionEn:
      "Pull back further and galaxies are not spread evenly: they gather along filaments of gas and dark matter tens of millions of light-years thick, around voids with almost no galaxies. This is a simulated morphology of the cosmic web, not a measured map.",
  },
  {
    id: "great-attractor",
    name: "Đại Thu Hút",
    nameEn: "The Great Attractor",
    landmarkId: "great-attractor",
    distance: 13,
    height: 4.5,
    caption:
      "Cách chúng ta khoảng 250 triệu năm ánh sáng là điểm hút mà toàn bộ siêu đám Laniakea — gồm cả Ngân Hà — đang rơi về phía đó với tốc độ khoảng 600 km/s.",
    captionEn:
      "Some 250 million light-years away lies the gravitational focus that all of Laniakea — the Milky Way included — is falling toward at around 600 km/s.",
  },
  {
    id: "coma",
    name: "Đám Coma",
    nameEn: "The Coma Cluster",
    landmarkId: "coma",
    distance: 12,
    height: 4,
    caption:
      "Đám thiên hà cách chúng ta 320 triệu năm ánh sáng. Năm 1933, Fritz Zwicky nhận ra các thiên hà ở đây chuyển động quá nhanh so với khối lượng nhìn thấy — bằng chứng đầu tiên về vật chất tối.",
    captionEn:
      "A galaxy cluster 320 million light-years away. In 1933 Fritz Zwicky noticed its galaxies moved too fast for their visible mass — the first evidence for dark matter.",
  },
  {
    id: "cosmic-web",
    name: "Toàn cảnh mạng vũ trụ",
    nameEn: "The cosmic web in full",
    landmarkId: null,
    target: [0, 0, 0],
    distance: 55,
    height: 16,
    caption:
      "Khối mô phỏng này có bán kính 480 triệu năm ánh sáng — vẫn chỉ là một lát cắt nhỏ của vũ trụ quan sát được (bán kính 46,5 tỉ năm ánh sáng). Sợi, nút và khoảng rỗng là cấu trúc thật của vũ trụ ở quy mô lớn; vị trí từng nút ở đây là giả lập.",
    captionEn:
      "This simulated volume has a radius of 480 million light-years — still a small slice of the observable universe (46.5 billion light-years in radius). Filaments, nodes and voids are the real large-scale structure; the individual node positions here are simulated.",
  },
];

/** Mốc có thật của một chặng, hoặc null với chặng hình thái/toàn cảnh. */
export function journeyLandmark(
  stop: UniverseJourneyStop,
): CosmicLandmark | null {
  if (!stop.landmarkId) return null;
  return COSMIC_LANDMARKS.find((item) => item.id === stop.landmarkId) ?? null;
}

/** Điểm camera ngắm vào ở một chặng, đơn vị cảnh. */
export function journeyTarget(
  stop: UniverseJourneyStop,
): [number, number, number] {
  const landmark = journeyLandmark(stop);
  if (landmark) return landmarkPosition(landmark);
  return stop.target ?? [0, 0, 0];
}

/* ---------------------------------------------------------- Máy trạng thái
 * Thuần tuý: component giữ state này, scene chỉ đọc step/paused để bay.
 * `playingBefore` nhớ trạng thái quay của mô hình trước chuyến bay để
 * khôi phục khi thoát — trong lúc du hành mạng vũ trụ phải đứng yên,
 * nếu không mốc đích tự trôi khỏi điểm ngắm (cùng lý do trang Ngân Hà
 * dừng thiên hà khi bay). */

export type UniverseJourneyState = {
  active: boolean;
  step: number;
  paused: boolean;
  /** Mô hình có đang quay trước khi bắt đầu du hành không. */
  playingBefore: boolean;
};

export const IDLE_JOURNEY: UniverseJourneyState = {
  active: false,
  step: 0,
  paused: false,
  playingBefore: true,
};

export type UniverseJourneyAction =
  | { type: "start"; playingBefore: boolean }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "toggle-pause" }
  /** Người dùng tự kéo cảnh: tạm dừng, không huỷ chuyến bay. */
  | { type: "user-drag" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "goto"; step: number }
  /** Hết thời gian dừng ở một chặng (scene gọi); chặng cuối thì kết thúc. */
  | { type: "advance" }
  | { type: "exit" };

export function journeyReducer(
  state: UniverseJourneyState,
  action: UniverseJourneyAction,
  total: number = UNIVERSE_JOURNEY_STOPS.length,
): UniverseJourneyState {
  switch (action.type) {
    case "start":
      return {
        active: true,
        step: 0,
        paused: false,
        playingBefore: action.playingBefore,
      };
    case "exit":
      return state.active ? { ...IDLE_JOURNEY, playingBefore: state.playingBefore } : state;
    case "pause":
    case "user-drag":
      return state.active && !state.paused ? { ...state, paused: true } : state;
    case "resume":
      return state.active && state.paused ? { ...state, paused: false } : state;
    case "toggle-pause":
      return state.active ? { ...state, paused: !state.paused } : state;
    case "next":
    case "advance": {
      if (!state.active) return state;
      if (state.step >= total - 1) {
        return { ...IDLE_JOURNEY, playingBefore: state.playingBefore };
      }
      return { ...state, step: state.step + 1 };
    }
    case "prev":
      if (!state.active || state.step <= 0) return state;
      return { ...state, step: state.step - 1 };
    case "goto": {
      if (!state.active) return state;
      const step = Math.min(Math.max(action.step, 0), total - 1);
      return step === state.step ? state : { ...state, step };
    }
  }
}

/**
 * Góc quay mạng vũ trụ cần đưa về khi chuyến du hành bắt đầu — cùng
 * lý do với chuyến bay Ngân Hà: mạng quay tự do trước chuyến đi và
 * chỉ dừng khi du hành, còn toạ độ mốc đích là toạ độ chưa quay.
 * Không đưa về bội số 2π gần nhất thì camera ngắm một điểm, mốc thật
 * nằm ở điểm khác và nhãn chỉ đích chỉ sai chỗ.
 */
export function journeyHomeRotation(rotationY: number): number {
  return Math.round(rotationY / (Math.PI * 2)) * Math.PI * 2;
}

/**
 * Vòng khoanh vùng cho chặng không gắn mốc có tên (sợi vật chất, toàn
 * cảnh mạng vũ trụ): chủ thể là hình thái của cả vùng nên nhãn chỉ
 * vào vùng bằng vòng lớn quanh tâm cảnh, không giả vờ chỉ một vật
 * thể. Null với chặng có mốc — mốc tự mang nhãn + đường chỉ của nó.
 */
export function journeyRegionMarker(
  stop: UniverseJourneyStop,
): { ringRadius: number; labelHeight: number } | null {
  if (stop.landmarkId) return null;
  return stop.id === "cosmic-web"
    ? { ringRadius: 20, labelHeight: 15 }
    : { ringRadius: 9, labelHeight: 6.5 };
}
