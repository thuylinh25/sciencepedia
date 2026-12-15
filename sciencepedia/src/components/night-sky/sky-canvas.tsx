"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";

import { zoomFov } from "@/components/night-sky/sky-format";
import {
  nearestPickCandidateId,
  type PickCandidate,
  type ProjectedPoint,
} from "@/lib/night-sky/pick";
import {
  NARROW_SKY_WIDTH_PX,
  PROMINENT_CONSTELLATION_LABELS,
} from "@/lib/night-sky/label-filter";
import { METEOR_SHOWERS } from "@/lib/night-sky/showers";
import {
  PhotoLayer,
  type PhotoViewState,
} from "@/components/night-sky/photo-layer";

/**
 * Khung bầu trời — đảo client bọc engine VirtualSky tự host ở
 * `public/night-sky/` (xem `NOTICE.md` trong thư mục đó về nguồn và giấy
 * phép).
 *
 * ## Vì sao bọc sau một interface hẹp
 *
 * Đây là quyết định kiến trúc chính của trang (xem tài liệu phân tích):
 * phần còn lại của trang chỉ biết `setObserver` / `setTime` / `resize` /
 * `destroy`, không biết engine là VirtualSky. Phase 3 thay engine bằng
 * renderer tự viết thì chỉ tệp này thay đổi. Đừng để bất kỳ component nào
 * khác chạm vào biến toàn cục `S` hay instance VirtualSky.
 *
 * ## Cách engine tự tìm dữ liệu
 *
 * VirtualSky suy thư mục dữ liệu từ `src` của chính thẻ script
 * `virtualsky.js` rồi nạp `stars.json`, `lines_latin.json`, … theo đường
 * dẫn tương đối. Nạp script từ `/night-sky/` là mọi tệp dữ liệu đi theo
 * đúng origin của Sciencepedia — không một request nào ra ngoài.
 *
 * ## Hai cái bẫy của engine khi nhúng vào trang có form
 *
 * - Phím tắt của nó bắt ở cấp `document` (gõ "c" trong ô nhập cũng bật/tắt
 *   chòm sao), nên instance được tạo với `keyboard: false`. Kéo chuột và
 *   cảm ứng vẫn nguyên.
 * - `createSky` gán thẳng `window.onresize`; lúc huỷ instance phải nhả nó
 *   ra, kẻo trang khác giữ một handler trỏ vào canvas đã tháo.
 */

type VirtualSkyInstance = {
  setLatitude: (lat: number) => void;
  setLongitude: (lon: number) => void;
  setClock: (date: Date) => void;
  resize: () => void;
  changeAzimuth: (inc: number) => void;
  /** Lệch phương vị nội bộ của engine: nó tự cập nhật khi người đọc kéo
      khung và khi `changeAzimuth` chạy. Phương vị tâm khung = az_off + 180
      (xem ghi chú ở `currentAzimuth` trong `createSkyEngine`). */
  az_off: number;
  el_off: number;
  /** Góc nhìn hiện tại (độ). `setFOV` của engine tự kẹp vào [1, 60] và
      KHÔNG tự vẽ lại — muốn hiện ngay phải gọi `draw()` sau đó. */
  fov: number;
  setFOV: (fov: number) => void;
  draw: () => void;
  /** PATCH-SCIENCEPEDIA-10: bật/tắt chế độ nền ảnh thật — engine bỏ
      qua lớp tô nền trời + gradient khí quyển, canvas trong suốt ở
      nơi không vẽ gì để lớp ảnh WebGL bên dưới hiện lên. */
  setPhotoMode: (on: boolean) => void;
  /** PATCH-SCIENCEPEDIA-11: danh sách trắng nhãn chòm sao (viết tắt
      IAU) — đặt thì chỉ các chòm trong danh sách mới được in nhãn;
      null/không đặt = in tất cả như bản gốc. */
  labelfilter?: string[] | null;
  /** PATCH-SCIENCEPEDIA-13: danh sách trắng điểm phát xạ (mã IAU) —
      đặt thì chỉ các trận trong danh sách mới được vẽ; null/không
      đặt = vẽ tất cả như bản gốc. */
  showerfilter?: string[] | null;
  /** PATCH-SCIENCEPEDIA-13: tiền tố nhãn điểm phát xạ theo ngôn ngữ. */
  showerlabelprefix?: string;
  /** Kích thước canvas theo điểm CSS — phép chiếu cần để tính px. */
  wide: number;
  tall: number;
  /** Phép chiếu của chính engine (constructor gắn từ projection đang
      chọn): nhận phương vị TƯƠNG ĐỐI (đã trừ az_off) + độ cao, đều là
      radian, trả toạ độ px CSS. Dấu chỉ thiên thể phụ (sao chổi) chiếu
      qua đúng hàm này để không bao giờ lệch khỏi hình engine vẽ. */
  azel2xy: (
    az: number,
    el: number,
    w: number,
    h: number,
  ) => { x: number; y: number };
};

declare global {
  interface Window {
    S?: {
      virtualsky: (options: Record<string, unknown>) => VirtualSkyInstance;
    };
  }
}

/** Toạ độ xích đạo tại con trỏ, do engine vẽ tự tính từ phép chiếu của
    nó (`callback.cursor`): RA/Dec đều là ĐỘ thập phân. `x`/`y` là vị trí
    con trỏ theo px trong hệ toạ độ của chính canvas (engine gắn vào sự
    kiện qua `getXY`) — ô đọc bám theo con trỏ nhờ hai số này; null khi
    sự kiện không mang theo. */
export type SkyCursorPos = {
  raDeg: number;
  decDeg: number;
  x: number | null;
  y: number | null;
};

/** Thiên thể phụ cần chấm dấu lên khung (hiện có sao chổi Halley):
    vị trí tuyệt đối theo độ cao/phương vị; đuôi hướng ra xa Mặt Trời. */
export type SkyMarkerTarget = {
  altDeg: number;
  azDeg: number;
  sunAltDeg: number;
  sunAzDeg: number;
};

/** Vị trí dấu trên khung: % theo khung + góc đuôi trên màn hình (độ,
    0 = hướng sang phải, tăng theo chiều kim đồng hồ như CSS rotate). */
export type SkyMarkerPos = {
  xPct: number;
  yPct: number;
  tailAngleDeg: number;
};

/** Vị trí vòng ngắm của thiên thể đang chọn: chỉ % theo khung — vòng
    ngắm không có đuôi như dấu sao chổi. */
export type SkySelectionPos = {
  xPct: number;
  yPct: number;
};

/** Engine handle — thứ duy nhất phần còn lại của trang được phép giữ. */
export type SkyEngine = {
  setObserver: (lat: number, lon: number) => void;
  setTime: (date: Date) => void;
  setAzimuth: (azimuthDeg: number) => void;
  /** Đặt độ cao tâm khung (độ, PATCH-SCIENCEPEDIA-7 trong engine —
      kéo dọc). Kẹp [-15, 85] ở cả hai lớp. */
  setElevation: (elevationDeg: number) => void;
  /** Độ cao tâm khung hiện tại (độ) — đọc sống từ `el_off`. */
  getElevation: () => number;
  /** Phương vị tâm khung hiện tại (độ, 0 = Bắc) — đọc sống cho HUD la bàn. */
  getAzimuth: () => number;
  /** Góc nhìn hiện tại (độ) — đọc sống cho cụm nút thu phóng. */
  getFov: () => number;
  /** Chiếu một (độ cao, phương vị) tuyệt đối sang toạ độ khung bằng
      phép chiếu của engine; null khi engine chưa sẵn sàng. */
  projectAltAz: (
    altitudeDeg: number,
    azimuthDeg: number,
  ) => { xPct: number; yPct: number; xPx: number; yPx: number } | null;
  /** Thu/phóng theo hệ số: factor > 1 là phóng to (góc nhìn hẹp lại).
      Trả góc nhìn THẬT sau khi engine đã kẹp vào [1, 60]. */
  zoomBy: (factor: number) => number;
  setFov: (fovDeg: number) => number;
  /** Bật/tắt nền ảnh thật trong engine (PATCH-SCIENCEPEDIA-10). */
  setPhotoMode: (on: boolean) => void;
  resize: () => void;
  destroy: () => void;
};

/** Phần trạng thái lớp ảnh thật mà SkyCanvas không tự biết: giờ sao
    địa phương + vĩ độ (trang tính từ astronomy-engine và người xem). */
export type SkyPhotoView = {
  lstHours: number;
  latDeg: number;
};

/** Typography của nhãn trong canvas (PATCH-SCIENCEPEDIA-12 của
    engine): stack font ghi tường minh thay vì kế thừa mơ hồ từ CSS
    của trang, cỡ chữ nhãn to hơn 15% so với thang gốc của engine để
    đọc rõ trên nền ảnh thật. Độ đậm theo lớp nhãn do engine tự áp:
    nhãn thiên thể semibold 600, tên chòm sao medium 500 kèm giãn
    chữ nhẹ 0,35px. Đổi hai hằng số này là đổi toàn bộ chữ trong
    khung trời — đừng sửa rải rác trong engine. */
const SKY_LABEL_FONT_FAMILY =
  '"Inter", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
const SKY_LABEL_SIZE_SCALE = 1.15;

/** Điểm phát xạ mưa sao băng (PATCH-SCIENCEPEDIA-13): engine chỉ vẽ
    8 trận lớn trong `lib/night-sky/showers.ts` — tệp dữ liệu của
    engine còn nhiều trận nhỏ tên chưa Việt hoá. Tiền tố nhãn đi theo
    ngôn ngữ của engine (engine được tạo lại khi đổi ngôn ngữ). */
const SKY_SHOWER_CODES = METEOR_SHOWERS.map((shower) => shower.code);
const SKY_SHOWER_LABEL_PREFIX = {
  vi: "Nơi sao băng tỏa ra · ",
  en: "Meteors radiate from · ",
} as const;

const ENGINE_ID = "night-sky-starmap";
const ENGINE_SCRIPTS = [
  "/night-sky/stuquery.min.js",
  "/night-sky/virtualsky.js",
] as const;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Không nạp được ${src}`));
    document.head.appendChild(script);
  });
}

/* Nạp một lần cho cả trang: chuyển trang đi rồi quay lại không nạp lại.
   Nhưng lần nạp HỎNG thì không được cache: giữ promise đã reject là nút
   "Thử lại" (TOOL-03) bấm bao nhiêu lần cũng nhận lại đúng lỗi cũ. */
let engineLoad: Promise<void> | null = null;
function ensureEngineScripts(): Promise<void> {
  if (window.S?.virtualsky) return Promise.resolve();
  engineLoad ??= (async () => {
    for (const src of ENGINE_SCRIPTS) await loadScript(src);
  })().catch((error: unknown) => {
    engineLoad = null;
    throw error;
  });
  return engineLoad;
}

/** Quá hạn này mà engine chưa dựng xong thì báo lỗi trong khung thay vì
    để chữ "đang dựng bầu trời" quay vô hạn (TOOL-03). Script engine tự
    host cùng origin nên 20 giây là rất rộng; engine về muộn sau hạn
    vẫn được nhận (xem nhánh `.then` trong SkyCanvas). */
const ENGINE_LOAD_TIMEOUT_MS = 20_000;

async function createSkyEngine(
  element: HTMLElement,
  options: {
    latitude: number;
    longitude: number;
    time: Date;
    lang: string;
    /** Nhận toạ độ tại con trỏ mỗi lần chuột di chuyển trên canvas;
        `null` = con trỏ đã rời canvas, hoặc điểm đó nằm ngoài vùng
        phép chiếu tính ngược được (engine không cho số thì không bịa). */
    onCursor: (pos: SkyCursorPos | null) => void;
    /** Bấm (không kéo) lên khung: trang nhận id của thiên thể gần
        điểm bấm nhất trong danh sách nó đưa qua `getPickCandidates`. */
    onPick: (id: string) => void;
    /** Danh sách thiên thể chọn được — đọc tại lúc bấm chứ không
        chốt lúc tạo instance, vì vị trí đổi theo giờ đang xem. */
    getPickCandidates: () => readonly PickCandidate[];
    /** Chọn CHÒM SAO tại điểm bấm — chỉ gọi khi không thiên thể điểm
        nào trúng, vì chòm sao là vùng diện tích (ranh giới IAU), điểm
        bấm nằm trong vùng của nó là trúng. Trang sở hữu dữ liệu ranh
        giới + phép đổi toạ độ; ở đây chỉ chuyển điểm bấm + hàm chiếu. */
    pickConstellation: (
      x: number,
      y: number,
      project: (altDeg: number, azDeg: number) => ProjectedPoint,
      bounds: { width: number; height: number },
    ) => string | null;
    /** Trạng thái nền ảnh thật tại lúc tạo instance (trang bật chế
        độ Thực tế trước khi engine dựng xong vẫn áp đúng). */
    photoMode: boolean;
  },
): Promise<SkyEngine> {
  await ensureEngineScripts();
  const S = window.S;
  if (!S?.virtualsky) throw new Error("VirtualSky không khởi tạo được");

  /* Phép chiếu dùng chung cho `projectAltAz` của handle và callback
     click ở dưới: instance chưa tồn tại khi khai báo options của
     engine, nên đi qua một biến gán ngay sau khi instance tạo xong —
     callback chỉ chạy khi người đọc bấm, tức là sau đó rất lâu. */
  let projectImpl: (
    altitudeDeg: number,
    azimuthDeg: number,
  ) => { xPct: number; yPct: number; xPx: number; yPx: number } | null =
    () => null;

  /* Điểm pointerdown gần nhất trên khung — để phân biệt BẤM với KÉO:
     engine bắn sự kiện click cả sau một cú kéo xoay trời, nên không
     lọc thì mỗi lần kéo xong là một thiên thể bị chọn oan. */
  let downClient: { x: number; y: number } | null = null;
  const trackPointerDown = (event: PointerEvent) => {
    downClient = { x: event.clientX, y: event.clientY };
  };
  element.addEventListener("pointerdown", trackPointerDown);

  const instance = S.virtualsky({
    id: ENGINE_ID,
    latitude: options.latitude,
    longitude: options.longitude,
    clock: options.time,
    projection: "stereo",
    az: 180,
    showplanets: true,
    showplanetlabels: true,
    constellations: true,
    constellationlabels: true,
    cardinalpoints: true,
    live: false,
    transparent: true,
    photoMode: options.photoMode,
    labelfont: SKY_LABEL_FONT_FAMILY,
    labelscale: SKY_LABEL_SIZE_SCALE,
    meteorshowers: true,
    showerfilter: SKY_SHOWER_CODES,
    showerlabelprefix:
      SKY_SHOWER_LABEL_PREFIX[
        options.lang === "en" ? "en" : "vi"
      ],
    keyboard: false,
    lang: options.lang,
    // Trang tự lo phần chữ: dòng ngày giờ + toạ độ engine vẽ ở góc
    // khung đè lên HUD của trang và bị cắt ở mép; ghi công LCO đã có
    // ở đoạn ghi công dưới khung nên tắt cả ba trong canvas.
    showdate: false,
    showposition: false,
    credit: false,
    callback: {
      // Engine gọi hàm này ở MỖI mousemove với sự kiện đã gắn sẵn
      // `ra`/`dec` (độ) — xem `getXYProperties` trong virtualsky.js.
      // Nó chỉ chạy trên đường chuột; cảm ứng không qua đây, nên ô đọc
      // toạ độ tự nhiên không bao giờ hiện trên thiết bị cảm ứng.
      cursor: (event: {
        ra?: unknown;
        dec?: unknown;
        x?: unknown;
        y?: unknown;
      }) => {
        const ra = event?.ra;
        const dec = event?.dec;
        const px = (value: unknown): number | null =>
          typeof value === "number" && Number.isFinite(value) ? value : null;
        options.onCursor(
          typeof ra === "number" &&
            Number.isFinite(ra) &&
            typeof dec === "number" &&
            Number.isFinite(dec)
            ? { raDeg: ra, decDeg: dec, x: px(event?.x), y: px(event?.y) }
            : null,
        );
      },
      mouseout: () => options.onCursor(null),
      // Engine gọi ở mỗi click với sự kiện đã gắn `x`/`y` (px trong
      // hệ toạ độ canvas) — cùng khuôn `getXY` với cursor ở trên.
      click: (event: {
        x?: unknown;
        y?: unknown;
        clientX?: unknown;
        clientY?: unknown;
        originalEvent?: { clientX?: unknown; clientY?: unknown };
      }) => {
        const num = (value: unknown): number | null =>
          typeof value === "number" && Number.isFinite(value) ? value : null;
        const clickX = num(event?.x);
        const clickY = num(event?.y);
        if (clickX === null || clickY === null) return;
        // Lọc kéo: điểm nhả chuột lệch điểm nhấn quá 7px (hệ toạ độ
        // viewport) là một cú kéo xoay trời, không phải cú bấm chọn.
        const clientX =
          num(event?.clientX) ?? num(event?.originalEvent?.clientX);
        const clientY =
          num(event?.clientY) ?? num(event?.originalEvent?.clientY);
        if (downClient && clientX !== null && clientY !== null) {
          if (Math.hypot(clientX - downClient.x, clientY - downClient.y) > 7)
            return;
        }
        if (!instance.wide || !instance.tall) return;
        const bounds = { width: instance.wide, height: instance.tall };
        const candidates = options.getPickCandidates();
        const pointId =
          candidates.length > 0
            ? nearestPickCandidateId(
                candidates,
                (altDeg, azDeg) => projectImpl(altDeg, azDeg),
                clickX,
                clickY,
                22,
                bounds,
              )
            : null;
        // Thiên thể điểm (sao/hành tinh) luôn thắng: chỉ khi không
        // trúng điểm nào mới hỏi vùng chòm sao — một ngôi sao nằm
        // trong vùng chòm của nó vẫn phải chọn ngôi sao, không phải
        // cả chòm.
        const id =
          pointId ??
          options.pickConstellation(
            clickX,
            clickY,
            (altDeg, azDeg) => projectImpl(altDeg, azDeg),
            bounds,
          );
        if (id) options.onPick(id);
      },
    },
  });

  /* Lọc nhãn chòm sao ở khung hẹp (PATCH-SCIENCEPEDIA-11): engine vẽ
     nhãn cho mọi chòm trong khung mà không né chồng nhau — ở bề
     ngang điện thoại các nhãn đè nhau không đọc được (Linh báo
     2026-12-04, mockup đã duyệt). Khung dưới 640px thì chỉ các chòm
     trong danh sách nổi bật mới có nhãn; đường kẻ + vùng bấm chọn
     không đổi. Theo dõi qua sự kiện resize của cửa sổ + lần áp đầu
     lúc tạo instance; trạng thái hẹp/rộng được nhớ để không vẽ lại
     thừa theo từng sự kiện resize. */
  let labelFilterNarrow: boolean | null = null;
  const applyLabelFilter = () => {
    const narrow =
      element.clientWidth > 0 && element.clientWidth < NARROW_SKY_WIDTH_PX;
    if (narrow === labelFilterNarrow) return;
    labelFilterNarrow = narrow;
    instance.labelfilter = narrow
      ? [...PROMINENT_CONSTELLATION_LABELS]
      : null;
    instance.draw();
  };
  applyLabelFilter();
  window.addEventListener("resize", applyLabelFilter);

  /* Giờ đang chọn, giữ ở đây để setObserver vẽ lại bằng đúng giờ đó chứ
     không phải giờ lúc tạo instance. */
  let currentClock = options.time;
  /* Phương vị tâm khung hiện tại. Engine chỉ có `changeAzimuth(inc)` cộng
     dồn vào `az_off`, mà lúc khởi tạo nó đặt `az_off = az − 180` (az là
     phương vị tâm khung, 0 = Bắc) — nên phương vị tâm khung luôn bằng
     `az_off + 180`, và muốn tới một phương vị tuyệt đối thì cộng phần chênh
     ngắn nhất. Giá trị đầu 180 khớp tuỳ chọn `az` truyền lúc tạo instance. */
  let currentAzimuth = 180;
  projectImpl = (altitudeDeg, azimuthDeg) => {
    if (
      typeof instance.azel2xy !== "function" ||
      !instance.wide ||
      !instance.tall
    )
      return null;
    const pos = instance.azel2xy(
      ((azimuthDeg - instance.az_off) * Math.PI) / 180,
      (altitudeDeg * Math.PI) / 180,
      instance.wide,
      instance.tall,
    );
    if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y))
      return null;
    return {
      xPct: (pos.x / instance.wide) * 100,
      yPct: (pos.y / instance.tall) * 100,
      xPx: pos.x,
      yPx: pos.y,
    };
  };
  let zoomAnim: number | null = null;

  return {
    setObserver(lat, lon) {
      instance.setLatitude(lat);
      instance.setLongitude(lon);
      // setLatitude/setLongitude của engine không tự vẽ lại; setClock vẽ.
      instance.setClock(currentClock);
    },
    setTime(date) {
      currentClock = date;
      instance.setClock(date);
    },
    setAzimuth(azimuthDeg) {
      const target = ((azimuthDeg % 360) + 360) % 360;
      const delta = ((target - currentAzimuth + 540) % 360) - 180;
      if (delta !== 0) instance.changeAzimuth(delta);
      currentAzimuth = target;
    },
    setElevation(elevationDeg) {
      instance.el_off = Math.max(-15, Math.min(85, elevationDeg));
      instance.draw();
    },
    getElevation() {
      return instance.el_off ?? 0;
    },
    getAzimuth() {
      // Đọc thẳng az_off thay vì biến theo dõi của ta: người đọc kéo khung
      // thì chỉ engine biết, biến `currentAzimuth` ở trên không hề hay.
      return (((instance.az_off + 180) % 360) + 360) % 360;
    },
    projectAltAz(altitudeDeg, azimuthDeg) {
      return projectImpl(altitudeDeg, azimuthDeg);
    },
    getFov() {
      return instance.fov;
    },
    zoomBy(factor) {
      // setFOV kẹp [1, 60] nhưng không vẽ lại — draw() chốt khung mới.
      // Nội suy hình học trong ~300 ms: chuyển động là bằng chứng mắt
      // thấy được của thu phóng (cắt cứng từng bị nhầm là "không zoom").
      // PATCH-SCIENCEPEDIA-2 trong virtualsky.js khiến setFOV đổi thật
      // hình vẽ của phép chiếu stereo; ở đây chỉ lo phần chuyển động.
      const from = instance.fov;
      const to = zoomFov(from, factor);
      if (zoomAnim !== null) cancelAnimationFrame(zoomAnim);
      zoomAnim = null;
      const reduce =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (to === from || reduce) {
        instance.setFOV(to);
        instance.draw();
        return instance.fov;
      }
      const started = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / 300);
        const eased = 1 - Math.pow(1 - t, 3);
        instance.setFOV(from * Math.pow(to / from, eased));
        instance.draw();
        if (t < 1) {
          zoomAnim = requestAnimationFrame(step);
        } else {
          zoomAnim = null;
          instance.setFOV(to);
          instance.draw();
        }
      };
      zoomAnim = requestAnimationFrame(step);
      return to;
    },
    setFov(fovDeg) {
      // Đặt góc nhìn tuyệt đối cho pinch: huỷ animation thu phóng
      // đang chạy (nếu có) rồi áp ngay — cử chỉ cần đáp tức thì,
      // không nội suy 300 ms như nút bấm/con lăn.
      if (zoomAnim !== null) cancelAnimationFrame(zoomAnim);
      zoomAnim = null;
      const target = Math.min(60, Math.max(1, fovDeg));
      instance.setFOV(target);
      instance.draw();
      return instance.fov;
    },
    setPhotoMode(on) {
      instance.setPhotoMode(on);
    },
    resize() {
      applyLabelFilter();
      instance.resize();
    },
    destroy() {
      element.removeEventListener("pointerdown", trackPointerDown);
      window.removeEventListener("resize", applyLabelFilter);
      if (zoomAnim !== null) cancelAnimationFrame(zoomAnim);
      zoomAnim = null;
      // Mọi lớp phủ của engine (canvas, hộp thông tin, trợ giúp, ghi công)
      // đều nằm trong container — làm rỗng là tháo sạch.
      element.innerHTML = "";
      // createSky đã ghi đè window.onresize bằng handler của instance này.
      window.onresize = null;
    },
  };
}

export function SkyCanvas({
  latitude,
  longitude,
  time,
  lang,
  onReady,
  onErrorChange,
  onAzimuth,
  onFov,
  onCursor,
  pickCandidates,
  pickConstellation,
  onPick,
  focusRequest,
  zoomRequest,
  fovRequest,
  elevationRequest,
  markerTarget,
  onMarkerPos,
  selectionTarget,
  onSelectionPos,
  photoMode,
  photoView,
  onPhotoReady,
  onPhotoError,
}: {
  latitude: number;
  longitude: number;
  time: Date;
  lang: string;
  onReady?: () => void;
  /** Engine nạp/dựng hỏng (hoặc quá hạn chờ) thì báo `true` để trang tắt
      lớp chữ "đang tải" và nhường khung cho trạng thái lỗi + nút thử lại
      ngay trong SkyCanvas; thử lại hoặc engine về muộn thì báo `false`
      (TOOL-03 — trước đây lỗi bị nuốt, chữ loading quay vô hạn). */
  onErrorChange?: (failed: boolean) => void;
  /** Báo phương vị tâm khung cho HUD la bàn: gọi khi lệch ≥ 0,5° so với
      lần báo trước, thăm dò 4 lần/giây — đủ mượt cho một con số đọc tham
      khảo mà không bắt React dựng lại theo từng khung hình kéo. */
  onAzimuth?: (azimuthDeg: number) => void;
  /** Báo góc nhìn cho cụm nút thu phóng: cùng nhịp thăm dò với phương
      vị, gọi khi lệch ≥ 0,5° so với lần báo trước. */
  onFov?: (fovDeg: number) => void;
  /** Toạ độ tại con trỏ theo từng mousemove của engine — nhịp nhanh
      hơn nhịp render nhiều, nên phía nhận phải cập nhật kiểu ra lệnh
      (ghi thẳng DOM), không setState theo từng lần gọi. */
  onCursor?: (pos: SkyCursorPos | null) => void;
  /** Thiên thể chọn được bằng cách bấm thẳng lên khung (trang tính
      vị trí hiện tại của chúng); SkyCanvas khớp điểm bấm trong không
      gian màn hình rồi gọi `onPick` với id của thiên thể trúng. */
  pickCandidates?: readonly PickCandidate[];
  /** Chọn chòm sao tại điểm bấm (vùng ranh giới) — xem
      `createSkyEngine`; trang tính và trả id, hoặc null. */
  pickConstellation?: (
    x: number,
    y: number,
    project: (altDeg: number, azDeg: number) => ProjectedPoint,
    bounds: { width: number; height: number },
  ) => string | null;
  onPick?: (id: string) => void;
  /** Yêu cầu xoay tâm khung tới một phương vị (chọn thiên thể đang ở trên
      chân trời). `nonce` đổi mỗi lần yêu cầu để chọn lại cùng một thiên thể
      vẫn xoay lại được sau khi người đọc đã kéo khung đi chỗ khác. */
  focusRequest?: { azimuthDeg: number; altitudeDeg?: number; nonce: number } | null;
  /** Yêu cầu thu/phóng theo hệ số (nút bấm và con lăn chuột trên khung
      đều gửi qua đây). `nonce` như ở `focusRequest`. */
  zoomRequest?: { factor: number; nonce: number } | null;
  /** Yêu cầu đặt góc nhìn tuyệt đối (pinch cảm ứng gửi liên tục). */
  fovRequest?: { fovDeg: number; nonce: number } | null;
  /** Yêu cầu đặt độ cao tâm khung (la bàn bật thì về 0). Mẫu như
      `fovRequest`. */
  elevationRequest?: { elevationDeg: number; nonce: number } | null;
  /** Thiên thể phụ cần chấm dấu (sao chổi) — SkyCanvas chiếu lại theo
      nhịp thăm dò và báo vị trí qua `onMarkerPos`; null là không dấu. */
  markerTarget?: SkyMarkerTarget | null;
  onMarkerPos?: (pos: SkyMarkerPos | null) => void;
  /** Thiên thể đang chọn cần vòng ngắm — cùng cơ chế thăm dò với dấu
      sao chổi nhưng kênh riêng để hai dấu cùng hiện được. */
  selectionTarget?: { altDeg: number; azDeg: number } | null;
  onSelectionPos?: (pos: SkySelectionPos | null) => void;
  /** Chế độ nền ảnh thật: người đọc đang chọn "Thực tế". Lớp ảnh chỉ
      gắn (và bắt đầu tải ảnh) từ lần bật đầu tiên, sau đó giữ gắn để
      bật lại tức thì; nền engine chỉ chuyển sang trong suốt khi ảnh
      đã tải xong — trước đó vẫn là sơ đồ như thường. */
  photoMode?: boolean;
  /** Giờ sao + vĩ độ cho lớp ảnh (trang tính); null = chưa tính được
      (astronomy-engine chưa nạp) — lớp ảnh bỏ qua khung hình đó. */
  photoView?: SkyPhotoView | null;
  onPhotoReady?: () => void;
  onPhotoError?: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SkyEngine | null>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const errorChangeRef = useRef(onErrorChange);
  errorChangeRef.current = onErrorChange;
  const t = useTranslations("nightSky");
  /* Trạng thái lỗi của engine + số lần thử: tăng `attempt` là effect
     dựng engine chạy lại từ đầu (gắn lại engine vào khung). */
  const [engineFailed, setEngineFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const azimuthRef = useRef(onAzimuth);
  azimuthRef.current = onAzimuth;
  const fovRef = useRef(onFov);
  fovRef.current = onFov;
  const cursorRef = useRef(onCursor);
  cursorRef.current = onCursor;
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const pickCandidatesRef = useRef(pickCandidates);
  pickCandidatesRef.current = pickCandidates;
  const constellationPickRef = useRef(pickConstellation);
  constellationPickRef.current = pickConstellation;
  const markerRef = useRef(markerTarget);
  markerRef.current = markerTarget;
  const markerPosRef = useRef(onMarkerPos);
  markerPosRef.current = onMarkerPos;
  const selectionRef = useRef(selectionTarget);
  selectionRef.current = selectionTarget;
  const selectionPosRef = useRef(onSelectionPos);
  selectionPosRef.current = onSelectionPos;
  const photoModeRef = useRef(photoMode);
  photoModeRef.current = photoMode;
  const photoViewRef = useRef(photoView);
  photoViewRef.current = photoView;
  const photoReadyCbRef = useRef(onPhotoReady);
  photoReadyCbRef.current = onPhotoReady;
  const photoErrorCbRef = useRef(onPhotoError);
  photoErrorCbRef.current = onPhotoError;
  /* Lớp ảnh đã từng được bật (gắn một lần, giữ lại) + ảnh đã tải
     xong chưa — hai mốc này cùng `photoMode` quyết định khi nào nền
     engine được phép trong suốt. */
  const [photoSeen, setPhotoSeen] = useState(false);
  const [photoReady, setPhotoReady] = useState(false);
  const photoReadyRef = useRef(false);

  /* Trạng thái khung nhìn cho lớp ảnh: az/el/fov đọc sống từ engine
     (kéo khung không qua React), giờ sao + vĩ độ qua ref của trang. */
  const getPhotoViewState = useCallback((): PhotoViewState | null => {
    const engine = engineRef.current;
    const view = photoViewRef.current;
    if (!engine || !view) return null;
    return {
      // getAzimuth là phương vị TÂM khung = az_off + 180.
      azOffDeg: engine.getAzimuth() - 180,
      elOffDeg: engine.getElevation(),
      fovDeg: engine.getFov(),
      lstHours: view.lstHours,
      latDeg: view.latDeg,
    };
  }, []);
  /* Giá trị mới nhất, để instance tạo bất đồng bộ xong không áp trạng thái cũ. */
  const latestRef = useRef({ latitude, longitude, time });
  latestRef.current = { latitude, longitude, time };

  useEffect(() => {
    const element = mountRef.current;
    if (!element) return;
    let cancelled = false;
    let settled = false;
    let engine: SkyEngine | null = null;
    let azimuthPoll: number | null = null;
    const failTimer = window.setTimeout(() => {
      if (cancelled || settled) return;
      // Quá hạn chờ: báo lỗi trung thực + nút thử lại thay vì loading
      // vô hạn. Engine về muộn sau đó vẫn được nhận ở nhánh `.then`.
      setEngineFailed(true);
      errorChangeRef.current?.(true);
    }, ENGINE_LOAD_TIMEOUT_MS);

    void createSkyEngine(element, {
      ...latestRef.current,
      lang,
      // Callback của engine được chốt một lần lúc tạo instance; chuyển
      // tiếp qua ref để nó luôn gọi bản handler mới nhất của trang cha.
      onCursor: (pos) => cursorRef.current?.(pos),
      onPick: (id) => pickRef.current?.(id),
      getPickCandidates: () => pickCandidatesRef.current ?? [],
      pickConstellation: (x, y, project, bounds) =>
        constellationPickRef.current?.(x, y, project, bounds) ?? null,
      photoMode: !!(photoModeRef.current && photoReadyRef.current),
    })
      .then((created) => {
        settled = true;
        window.clearTimeout(failTimer);
        if (cancelled) {
          created.destroy();
          return;
        }
        // Engine về muộn sau khi đã báo quá hạn: nhận thật, gỡ lỗi.
        setEngineFailed(false);
        errorChangeRef.current?.(false);
        engine = created;
        engineRef.current = created;
        const latest = latestRef.current;
        created.setObserver(latest.latitude, latest.longitude);
        created.setTime(latest.time);
        created.setPhotoMode(
          !!(photoModeRef.current && photoReadyRef.current),
        );
        readyRef.current?.();

        // Thăm dò phương vị + góc nhìn cho HUD: kéo khung không bắn sự
        // kiện nào ra ngoài, nên chỉ còn cách đọc lại theo nhịp thưa.
        let lastAzimuth = created.getAzimuth();
        azimuthRef.current?.(lastAzimuth);
        let lastFov = created.getFov();
        fovRef.current?.(lastFov);
        let lastMarkerKey = "";
        let lastSelectionKey = "";
        azimuthPoll = window.setInterval(() => {
          const azimuth = created.getAzimuth();
          if (Math.abs(azimuth - lastAzimuth) >= 0.5) {
            lastAzimuth = azimuth;
            azimuthRef.current?.(azimuth);
          }
          const fov = created.getFov();
          if (Math.abs(fov - lastFov) >= 0.5) {
            lastFov = fov;
            fovRef.current?.(fov);
          }
          // Dấu thiên thể phụ: kéo khung không bắn sự kiện nào ra
          // ngoài nên phải chiếu lại theo nhịp thăm dò; chỉ báo lên
          // khi vị trí đổi đủ rõ để khỏi bắt React dựng lại vô ích.
          const target = markerRef.current;
          let markerKey = "off";
          let markerPayload: SkyMarkerPos | null = null;
          if (target) {
            const p = created.projectAltAz(target.altDeg, target.azDeg);
            if (p) {
              const sun = created.projectAltAz(
                target.sunAltDeg,
                target.sunAzDeg,
              );
              const tailAngleDeg = sun
                ? (Math.atan2(p.yPx - sun.yPx, p.xPx - sun.xPx) * 180) /
                  Math.PI
                : -45;
              markerPayload = {
                xPct: p.xPct,
                yPct: p.yPct,
                tailAngleDeg,
              };
              markerKey = `${p.xPct.toFixed(1)}|${p.yPct.toFixed(1)}|${tailAngleDeg.toFixed(0)}`;
            }
          }
          if (markerKey !== lastMarkerKey) {
            lastMarkerKey = markerKey;
            markerPosRef.current?.(markerPayload);
          }
          // Vòng ngắm của thiên thể đang chọn: cùng nhịp thăm dò và
          // cùng luật chỉ-báo-khi-đổi-đủ-rõ với dấu sao chổi ở trên.
          const selTarget = selectionRef.current;
          let selectionKey = "off";
          let selectionPayload: SkySelectionPos | null = null;
          if (selTarget) {
            const p = created.projectAltAz(selTarget.altDeg, selTarget.azDeg);
            if (p) {
              selectionPayload = { xPct: p.xPct, yPct: p.yPct };
              selectionKey = `${p.xPct.toFixed(1)}|${p.yPct.toFixed(1)}`;
            }
          }
          if (selectionKey !== lastSelectionKey) {
            lastSelectionKey = selectionKey;
            selectionPosRef.current?.(selectionPayload);
          }
        }, 250);
      })
      .catch((error: unknown) => {
        settled = true;
        window.clearTimeout(failTimer);
        if (cancelled) return;
        // Nạp engine hỏng (mất mạng giữa chừng): báo lỗi ngay trong
        // khung + nút thử lại (TOOL-03), không nuốt lỗi để chữ loading
        // quay vô hạn như trước.
        console.error("[night-sky] không dựng được khung trời:", error);
        setEngineFailed(true);
        errorChangeRef.current?.(true);
      });

    const onFullscreenChange = () => {
      // Toàn màn hình đổi kích thước khung mà không phải lúc nào cũng kèm
      // sự kiện resize của cửa sổ — gọi thẳng resize của engine cho chắc.
      // Hai nhịp: chuyển cảnh toàn màn hình có thể ổn định muộn hơn một
      // khung hình, nhịp 150 ms vớt trường hợp canvas đo khung quá sớm.
      requestAnimationFrame(() => engineRef.current?.resize());
      setTimeout(() => engineRef.current?.resize(), 150);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);

    return () => {
      cancelled = true;
      window.clearTimeout(failTimer);
      if (azimuthPoll !== null) window.clearInterval(azimuthPoll);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      engine?.destroy();
      engineRef.current = null;
    };
  }, [lang, attempt]);

  useEffect(() => {
    engineRef.current?.setObserver(latitude, longitude);
  }, [latitude, longitude]);

  /* Bật chế độ Thực tế lần đầu thì gắn lớp ảnh (và bắt đầu tải);
     giữ gắn sau đó để bật lại không phải tải lại. */
  useEffect(() => {
    if (photoMode) setPhotoSeen(true);
  }, [photoMode]);

  /* Nền engine chỉ trong suốt khi người đọc đang ở chế độ Thực tế
     VÀ ảnh đã sẵn sàng — đang tải thì cứ để sơ đồ vẽ như thường,
     không chớp một khung trời trống. */
  useEffect(() => {
    engineRef.current?.setPhotoMode(!!photoMode && photoReady);
  }, [photoMode, photoReady]);

  useEffect(() => {
    // Gộp theo khung hình: kéo thanh trượt thời gian hay chạy thời gian
    // đổi `time` nhanh hơn nhịp vẽ — engine chỉ cần nhận giá trị mới nhất
    // của mỗi khung hình, không cần nhận đủ mọi giá trị trung gian.
    const frame = requestAnimationFrame(() => {
      engineRef.current?.setTime(time);
    });
    return () => cancelAnimationFrame(frame);
  }, [time]);

  useEffect(() => {
    if (focusRequest) {
      const engine = engineRef.current;
      engine?.setAzimuth(focusRequest.azimuthDeg);
      // Đưa thiên thể đích vào ĐÚNG giữa khung theo chiều dọc
      // (PATCH-SCIENCEPEDIA-7): phép chiếu neo el_off ở mép dưới
      // khung nên độ cao tại tâm là el_off + cMid, và muốn đích ở
      // tâm thì el_off = alt − cMid. Nhưng el_off bị kẹp ở −15 mà
      // cMid rất lớn ở góc nhìn rộng (61,5° tại fov 30; 99,9° tại
      // fov 60) nên phép đặt đó chạm kẹp với hầu hết thiên thể ở
      // cao vừa và thấp. Trước đây khi đó ta bỏ qua không nâng
      // khung ("dải giữa" rộng ±55% cMid) — đích chỉ gần giữa, và
      // phóng to sau đó khuếch đại độ lệch còn lại cho tới khi đẩy
      // đích ra khỏi khung (QA production 2026-10-29: chọn Sao Thổ
      // rồi phóng to, nó trượt khỏi mép dưới ở fov 9). Nay: nếu
      // phép đặt chạm kẹp, thu hẹp góc nhìn tới mức RỘNG NHẤT còn
      // đặt giữa chính xác được (fov ≤ 50,4·tan((alt+15)/2), sàn
      // 12° để vật sát chân trời vẫn giữ ngữ cảnh) rồi mới đặt
      // el_off. Zoom sau đó giữ nguyên tâm nhờ bù trong setFOV.
      if (engine && focusRequest.altitudeDeg !== undefined) {
        const alt = focusRequest.altitudeDeg;
        const cMidAt = (fv: number) =>
          (2 * Math.atan(0.25 / ((0.42 * 30) / Math.max(1, fv))) * 180) /
          Math.PI;
        let fov = engine.getFov();
        if (alt - cMidAt(fov) < -15) {
          const needed = 50.4 * Math.tan(((alt + 15) * Math.PI) / 360);
          const target = Math.max(12, Math.min(fov, needed));
          if (target < fov) {
            engine.setFov(target);
            fov = target;
          }
        }
        engine.setElevation(alt - cMidAt(fov));
      }
    }
  }, [focusRequest]);

  useEffect(() => {
    if (zoomRequest) {
      engineRef.current?.zoomBy(zoomRequest.factor);
    }
  }, [zoomRequest]);

  useEffect(() => {
    if (fovRequest) {
      engineRef.current?.setFov(fovRequest.fovDeg);
    }
  }, [fovRequest]);

  useEffect(() => {
    if (elevationRequest) {
      engineRef.current?.setElevation(elevationRequest.elevationDeg);
    }
  }, [elevationRequest]);

  /* Hai lớp div, cố ý: VirtualSky tự đặt `position: relative` dạng inline
     lên phần tử mang id của nó. Nếu phần tử đó chính là lớp `absolute
     inset-0`, inline style thắng class → nó thành relative, chiều cao suy
     từ nội dung (canvas), và `resize()` của engine đọc `offsetHeight` của
     container = chiều cao canvas cũ → canvas kẹt vĩnh viễn ở kích thước
     lúc khởi tạo (toàn màn hình chỉ phủ ~70% chiều cao, đổi kích thước
     cửa sổ cũng không theo — QA PR #167 bắt được). Lớp ngoài giữ nhiệm vụ
     căng đầy khung; lớp trong `h-full` là container của engine, chiều cao
     luôn bám khung dù engine có ghi đè position. Lớp ngoài căng đầy
     VÙNG TRỜI (wrapper flex-1 của trang) — sàn điều khiển đã là dải
     riêng dưới vùng trời ở mọi kích thước nên không cần biến thể
     theo breakpoint ở đây nữa.
     Lớp ảnh thật (khi đã từng bật) là một lớp `absolute inset-0` nữa
     nằm DƯỚI lớp engine (z-0 < z-scene): engine ở chế độ ảnh thật vẽ
     trong suốt (PATCH-SCIENCEPEDIA-10) nên sao/đường/nhãn của nó nổi
     trên ảnh, còn các lớp phủ DOM của trang (z ≥ 2) không đổi. */
  return (
    <>
      {photoSeen && (
        <div className="absolute inset-0 z-0">
          <PhotoLayer
            wanted={!!photoMode}
            getViewState={getPhotoViewState}
            onReady={() => {
              photoReadyRef.current = true;
              setPhotoReady(true);
              photoReadyCbRef.current?.();
            }}
            onError={() => photoErrorCbRef.current?.()}
          />
        </div>
      )}
      <div className="absolute inset-0 z-scene">
        <div ref={mountRef} id={ENGINE_ID} className="h-full w-full" />
      </div>
      {engineFailed && (
        <div
          role="alert"
          className="absolute inset-0 z-scene-overlay grid place-items-center px-6 text-center"
        >
          <div className="flex max-w-sm flex-col items-center gap-4">
            <p className="text-sm text-stage-dim">{t("engineError")}</p>
            <button
              type="button"
              onClick={() => {
                setEngineFailed(false);
                errorChangeRef.current?.(false);
                setAttempt((n) => n + 1);
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 text-sm font-medium text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RotateCcw className="size-4" aria-hidden />
              {t("engineRetry")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
