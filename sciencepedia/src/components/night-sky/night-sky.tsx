"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import {
  ArrowDown,
  Cake,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  GraduationCap,
  ImageUp,
  Link2,
  LocateFixed,
  Maximize,
  Minimize,
  Minus,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Sunset,
  X,
} from "lucide-react";

import type { Locale } from "@/i18n/routing";
import {
  DEFAULT_LOCATION,
  SKY_LOCATIONS,
  findSkyLocation,
  type SkyLocation,
} from "@/lib/night-sky/locations";
import {
  customLocationFromCoordinates,
  customLocationLabel,
  loadSavedSkyLocation,
  persistSkyLocation,
  resolveInitialLocation,
  type CustomSkyLocation,
} from "@/lib/night-sky/location-preference";
import {
  PLANET_BODIES,
  bodyMagnitudeDistance,
  compassFor,
  equatorialAltAz,
  loadAstronomy,
  nextSunrise,
  nextSunset,
  singleBodyReport,
  skyReport,
  starReport,
  type BodyName,
  type RawAstronomy,
  type SkyReport,
} from "@/lib/night-sky/astro";
import {
  browserTimeZone,
  dayWindowStartUtc,
  formatDateTimeInTz,
  formatTimeInTz,
  gmtOffsetLabel,
  localDayTimeUtc,
  utcToWallParts,
  wallTimeToUtc,
} from "@/lib/night-sky/timezone";
import {
  SKY_CATALOG,
  findCatalogEntry,
  type CatalogEntry,
} from "@/lib/night-sky/catalog";
import {
  constellationPickAtPoint,
  type ConstellationShape,
  type PickCandidate,
  type ProjectedPoint,
} from "@/lib/night-sky/pick";
import {
  CONSTELLATION_ID_BY_ABBR,
  parseBoundariesJson,
  type ConstellationPolygon,
} from "@/lib/night-sky/boundaries";
import {
  combineFigures,
  parseLinesJson,
  projectFigure,
  type ConstellationFigure,
  type ProjectedFigure,
} from "@/lib/night-sky/learn-geometry";
import { LEARN_STARS } from "@/lib/night-sky/learn-stars-data";
import {
  findLearnLesson,
  LEARN_LESSONS,
  resolveLearnAnchor,
  type LearnLesson,
} from "@/lib/night-sky/learn-content";
import {
  completeLearnLesson,
  initialLearnProgress,
  loadLearnProgress,
  numberedProgress,
  persistLearnProgress,
  setLearnBeat,
  startLearnLesson,
  suggestedNextLesson,
  type LearnProgressState,
} from "@/lib/night-sky/learn-progress";
import {
  lessonTonight,
  type LessonTonight,
} from "@/lib/night-sky/learn-tonight";
import { halleyReport, type CometReport } from "@/lib/night-sky/comets";
import {
  meteorShowerInSeason,
  upcomingSkyEvents,
  type SkyEvent,
} from "@/lib/night-sky/events";
import {
  buildTourForView,
  buildTourStops,
  type TourStop,
} from "@/lib/night-sky/tour";
import {
  remainingMs,
  startPlayback,
  stepPlayback,
  stopFraction,
  tourDwells,
  type TourPlayback,
  type TourPlaybackEvent,
} from "@/lib/night-sky/tour-player";
import {
  buildTonightFeed,
  type TonightFeed,
  type TonightShowerInput,
} from "@/lib/night-sky/tonight";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SkyCanvas,
  type SkyCursorPos,
  type SkyMarkerPos,
  type SkySelectionPos,
} from "@/components/night-sky/sky-canvas";
import { SkyDeck } from "@/components/night-sky/sky-deck";
import {
  HideUiButton,
  RestoreUiButton,
  useCompactDefaultHidden,
  useImmersiveChrome,
  useStageFullscreen,
} from "@/components/immersive/immersive-chrome";
import { SourceNote } from "@/components/immersive/stage-frame";
import { SkyCalendar } from "@/components/night-sky/sky-calendar";
import { SkyHints } from "@/components/night-sky/sky-hints";
import {
  advanceSkyHints,
  angularDeltaDeg,
  currentSkyHint,
  loadSkyHintsState,
  persistSkyHintsDone,
  type SkyHintEvent,
  type SkyHintsState,
} from "@/lib/night-sky/hints";
import { VisiblePanel } from "@/components/night-sky/visible-panel";
import { LearnSky } from "@/components/night-sky/learn-sky";
import {
  LearnPanel,
  BEAT_ANCHORS,
  BEAT_CHECK,
  type LearnView,
} from "@/components/night-sky/learn-panel";
import {
  ObjectPanel,
  type SelectedObjectData,
} from "@/components/night-sky/object-panel";
import {
  ShowerPanel,
  type SelectedShowerData,
} from "@/components/night-sky/shower-panel";
import {
  activeShowersAt,
  findShower,
  showerActivityAt,
  type ShowerActivity,
} from "@/lib/night-sky/showers";
import {
  fmtDayMonth,
  fmtDecDm,
  fmtDegrees,
  fmtEventTime,
  fmtRaHm,
  altitudeBand,
  altitudeBandLabel,
  headingFromOrientation,
  needsOrientationPermission,
  smoothHeading,
  daylightOverlay,
  placeCursorBox,
  pinchFov,
} from "@/components/night-sky/sky-format";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Vỏ trang "Mô phỏng bầu trời": thanh điều khiển của Sciencepedia lái
 * engine vẽ (VirtualSky qua `SkyCanvas`) và engine tính (astronomy-engine
 * qua `astro.ts`) — hai engine, hai việc: một cái VẼ bầu trời, một cái
 * TÍNH xem có gì trên bầu trời đó cho panel thông tin.
 *
 * ## Thời gian theo nơi đang xem
 *
 * Trạng thái `time` là một `Date` tuyệt đối, nhưng mọi thứ người đọc
 * thấy/gõ đều là giờ tường của nơi đang xem (`observer.tz`): ô nhập
 * datetime, dòng trạng thái, giờ mọc/lặn trong panel. Lớp đổi nằm ở
 * `timezone.ts`. Địa điểm tự định vị không có múi giờ danh mục — dùng múi
 * giờ của trình duyệt, vì người đọc đang đứng ở đó.
 *
 * ## Trạng thái trên URL
 *
 * `?loc=<id có sẵn>&t=<thời điểm ISO>`: đọc một lần lúc mount (liên kết
 * được chia sẻ mở đúng khung cảnh), ghi lại bằng `history.replaceState`
 * mỗi khi nơi/giờ đổi — không qua router nên trang tĩnh không bị biến
 * thành động. Toạ độ định vị KHÔNG bao giờ lên URL: liên kết chia sẻ chỉ
 * mang nơi danh mục, không mang vị trí cá nhân của người đọc.
 *
 * Nơi quan sát khi mở trang theo thứ tự: `?loc` của liên kết chia sẻ,
 * lựa chọn đã lưu trong localStorage, định vị trình duyệt (chỉ xin quyền
 * khi chưa có hai nguồn trên — Linh ở Việt Trì từng bị mở mặc định Hà Nội
 * mãi, 2026-12-12), cuối cùng mặc định Hà Nội nếu bị từ chối/không hỗ
 * trợ. Lựa chọn thủ công và toạ độ định vị được lưu lại trong chính trình
 * duyệt này; toạ độ không lên URL và không gửi máy chủ. Chi tiết thứ tự
 * và ngưỡng gắn nhãn thành phố gần nhất ở `location-preference.ts`.
 */

type Observer = Pick<SkyLocation, "lat" | "lon" | "tz"> & { label: string };

/** Ánh xạ ngược id chòm trong danh mục → viết tắt IAU (khoá của
    `lines_latin.json`), cho chế độ học tra hình nối theo chòm. */
const ABBR_BY_CONST_ID: Readonly<Record<string, string>> =
  Object.fromEntries(
    Object.entries(CONSTELLATION_ID_BY_ABBR).map(([abbr, id]) => [id, abbr]),
  );

/** Các trạng thái của bottom sheet trên màn hình nhỏ (xem phần panel
    ở dưới). Người dùng kéo/chạm chỉ chuyển được giữa HAI nấc của
    `USER_SHEET_ORDER` — peek (tay cầm + tiêu đề + sàn thời gian đã gộp
    vào peek) và expanded ~55dvh — theo §13.5 của kiểm toán UX di động
    2026-12-09 (Medium #2 phần 3, C-3). `full` (~88dvh) KHÔNG phải nấc
    người dùng: nó là trạng thái do nội dung quyết định
    (content-driven), chương trình tự đặt khi mở nội dung đọc dài
    không cần nhìn trời cùng lúc (sổ tay chòm sao trong panel học). */
type SheetSnap = "peek" | "expanded" | "full";
const USER_SHEET_ORDER: readonly SheetSnap[] = ["peek", "expanded"];

/** Thẻ "bầu trời ngày bạn sinh" đang mở — sinh tại chỗ từ ngày
    người đọc nhập. (Các khoảnh khắc lịch sử có sẵn của "máy thời
    gian" đã bỏ 2026-12-04 theo yêu cầu của Linh; chỉ giữ lại Ngày
    bạn sinh.) */
type ActiveMoment = { dateText: string };

/** Tour đang chạy: các điểm dừng + trạng thái máy phát (xem
 *  `tour-player.ts`: tự lướt theo thời lượng từng điểm, dừng khi
 *  người đọc chạm vào khung trời, kết thúc ở điểm cuối). */
type TourState = {
  stops: TourStop[];
  playback: TourPlayback;
};

/** Người đọc có chọn giảm chuyển động ở hệ điều hành không — nếu có,
 *  tour KHÔNG tự phát: mở màn ở trạng thái dừng, người đọc bấm Tiếp
 *  thủ công hoặc chủ động bấm Chạy tiếp (tôn trọng prefers-reduced-motion). */
function tourAutoPlayAllowed(): boolean {
  return !(
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Số phút GIỜ TƯỜNG trôi qua từ `from` tới `to` tại `tz` — thước đo của
 * thanh trượt thời gian. Đo bằng giờ tường (không phải giờ tuyệt đối) để
 * một vòng trượt 0–1440 luôn là đúng một ngày địa phương, kể cả ngày đổi
 * giờ mùa ở các múi có DST.
 */
function wallElapsedMinutes(tz: string, from: Date, to: Date): number {
  const a = utcToWallParts(tz, from);
  const b = utcToWallParts(tz, to);
  const aMin =
    Date.UTC(a.year, a.month - 1, a.day, a.hour, a.minute) / 60_000;
  const bMin =
    Date.UTC(b.year, b.month - 1, b.day, b.hour, b.minute) / 60_000;
  return bMin - aMin;
}

/** Thời điểm có giờ tường = giờ tường của `windowStart` + `minutes` phút. */
function instantAtWindowMinutes(
  tz: string,
  windowStart: Date,
  minutes: number,
): Date {
  const start = utcToWallParts(tz, windowStart);
  const shifted = new Date(
    Date.UTC(start.year, start.month - 1, start.day, start.hour, start.minute) +
      minutes * 60_000,
  );
  return wallTimeToUtc(tz, {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  });
}

export function NightSky() {
  const t = useTranslations("nightSky");
  const locale = useLocale() as Locale;
  const isEnglish = locale === "en";

  const [locationId, setLocationId] = useState(DEFAULT_LOCATION.id);
  const [custom, setCustom] = useState<CustomSkyLocation | null>(null);
  /* Đã quyết định xong nguồn nơi quan sát lúc mở trang chưa — cổng cho
     hiệu ứng ghi URL, tránh ghi đè `?loc`/nơi đã lưu bằng mặc định Hà Nội
     trong khung hình đầu tiên. */
  const [locationResolved, setLocationResolved] = useState(false);
  const [time, setTime] = useState(() => new Date());
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [ready, setReady] = useState(false);
  /* Engine khung trời nạp/dựng hỏng (TOOL-03): SkyCanvas tự hiện lỗi +
     nút thử lại trong khung; trang chỉ tắt lớp chữ "đang dựng bầu
     trời" để nó không quay vô hạn đè lên trạng thái lỗi. */
  const [engineFailed, setEngineFailed] = useState(false);
  /* Nền khung trời là ảnh toàn cảnh Ngân Hà thật (ESO) đắp dưới
     lớp vẽ của engine — từ 2026-12-04 theo yêu cầu của Linh chỉ
     còn view Thực tế, bỏ hẳn sơ đồ và công tắc chuyển chế độ. Ảnh
     tải ngay khi trang mở; trong lúc chờ (hoặc khi tải hỏng / máy
     không có WebGL) engine vẫn vẽ nền sơ đồ của nó như một lớp dự
     phòng lặng lẽ. photoReady/photoFailed theo dõi vòng đời đó để
     dòng ghi công chỉ hiện khi ảnh đã hiện thật. */
  const [photoReady, setPhotoReady] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  /* Gương ref của `ready` cho các listener native (wheel) — chúng chốt
     một lần lúc gắn, không đọc được state mới qua closure. */
  const engineReadyRef = useRef(false);
  engineReadyRef.current = ready;
  const [engine, setEngine] = useState<RawAstronomy | null>(null);
  const [selected, setSelected] = useState<CatalogEntry | null>(null);
  /* Mưa sao băng đang chọn (PR-F): điểm phát xạ không phải một mục
     danh mục — nó là một hoạt động theo thời gian trong
     `lib/night-sky/showers.ts`, nên trạng thái chọn đi kênh riêng
     song song với `selected`; hai kênh loại trừ lẫn nhau. */
  const [selectedShower, setSelectedShower] =
    useState<ShowerActivity | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    azimuthDeg: number;
    altitudeDeg?: number;
    nonce: number;
  } | null>(null);

  /* ---------------- Chế độ chỉ lên trời (S3) ----------------
     Khung trời xoay theo la bàn của điện thoại: sự kiện
     DeviceOrientation → hướng (helper thuần trong sky-format) →
     làm mượt → gửi xuống engine qua đúng kênh focusRequest.
     Phép chiếu của engine khoá theo đường chân trời nên chỉ phương
     vị đi theo máy; độ nghiêng không có trục để bám — ghi rõ vậy ở
     dòng gợi ý thay vì hứa hẹn "chỉ đâu thấy đó" hai chiều. */
  const [sensorOn, setSensorOn] = useState(false);
  const [sensorNote, setSensorNote] = useState<string | null>(null);
  const [sensorSupported, setSensorSupported] = useState(false);
  const sensorStateRef = useRef<{
    heading: number | null;
    lastSentAt: number;
    lastSentAz: number;
    suspendedUntil: number;
    gotData: boolean;
  } | null>(null);
  const sensorWatchdogRef = useRef<number | null>(null);

  useEffect(() => {
    setSensorSupported(
      typeof window !== "undefined" && "DeviceOrientationEvent" in window,
    );
  }, []);

  const handleOrientation = useCallback((event: DeviceOrientationEvent) => {
    const st = sensorStateRef.current;
    if (!st) return;
    const ev = event as DeviceOrientationEvent & {
      webkitCompassHeading?: number;
    };
    const raw = headingFromOrientation(
      event.alpha,
      ev.webkitCompassHeading,
      window.screen.orientation?.angle ?? 0,
    );
    if (raw === null) return;
    st.gotData = true;
    st.heading = smoothHeading(st.heading, raw);
    const now = performance.now();
    if (now < st.suspendedUntil || now - st.lastSentAt < 100) return;
    const moved = Math.abs(((st.heading - st.lastSentAz + 540) % 360) - 180);
    if (moved < 0.5) return;
    st.lastSentAt = now;
    st.lastSentAz = st.heading;
    setFocusRequest({ azimuthDeg: st.heading, nonce: now });
  }, []);

  const stopSensor = useCallback(() => {
    window.removeEventListener(
      "deviceorientationabsolute",
      handleOrientation as EventListener,
    );
    window.removeEventListener("deviceorientation", handleOrientation);
    if (sensorWatchdogRef.current !== null) {
      window.clearTimeout(sensorWatchdogRef.current);
      sensorWatchdogRef.current = null;
    }
    sensorStateRef.current = null;
    setSensorOn(false);
  }, [handleOrientation]);

  useEffect(() => stopSensor, [stopSensor]);

  /* Độ cao tâm khung (PATCH-SCIENCEPEDIA-7): kéo dọc do engine tự
     xử; kênh này chỉ để đặt lại độ cao theo chương trình (bật la
     bàn thì về 0 — chế độ cảm biến khóa chân trời). */
  const [elevationRequest, setElevationRequest] = useState<{
    elevationDeg: number;
    nonce: number;
  } | null>(null);
  const requestElevation = useCallback((elevationDeg: number) => {
    setElevationRequest({ elevationDeg, nonce: Date.now() });
  }, []);
  const toggleSensor = useCallback(async () => {
    if (sensorOn) {
      stopSensor();
      return;
    }
    setSensorNote(null);
    // iOS 13+: phải xin quyền cảm biến ngay trong cử chỉ chạm.
    const doe = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (
      typeof doe?.requestPermission === "function" &&
      needsOrientationPermission(
        navigator.userAgent,
        navigator.platform,
        navigator.maxTouchPoints,
      )
    ) {
      try {
        if ((await doe.requestPermission()) !== "granted") {
          // Trả lời "denied" rõ ràng = người đọc vừa từ chối ở hộp
          // thoại thật của iOS — báo đúng lý do đó.
          setSensorNote(t("sensorDenied"));
          return;
        }
      } catch {
        // API xin quyền ném lỗi (môi trường không có cảm biến thật,
        // trình duyệt desktop): không kết luận là bị từ chối — cứ
        // nghe sự kiện, watchdog không-thấy-dữ-liệu sẽ kết luận.
      }
    }
    sensorStateRef.current = {
      heading: null,
      lastSentAt: 0,
      lastSentAz: -999,
      suspendedUntil: 0,
      gotData: false,
    };
    window.addEventListener(
      "deviceorientationabsolute",
      handleOrientation as EventListener,
    );
    window.addEventListener("deviceorientation", handleOrientation);
    setSensorOn(true);
    // La bàn chỉ lái phương vị và khóa chân trời: trả độ cao tâm
    // khung về 0 để khung không giữ độ nghiêng kéo tay trước đó.
    requestElevation(0);
    // Máy tính để bàn có API nhưng không có cảm biến: 2,5 giây không
    // thấy dữ liệu thì tự tắt kèm lời giải thích, tránh nút "bật mà
    // không chạy" làm người đọc tưởng trang hỏng.
    sensorWatchdogRef.current = window.setTimeout(() => {
      if (sensorStateRef.current && !sensorStateRef.current.gotData) {
        stopSensor();
        setSensorNote(t("sensorNoData"));
      }
    }, 2500);
  }, [handleOrientation, requestElevation, sensorOn, stopSensor, t]);
  const [copied, setCopied] = useState(false);
  const [captureOk, setCaptureOk] = useState(true);
  /* Toàn màn hình thật trên khung trời — bản dùng chung trong
   * immersive-chrome (P2-3). */
  const { frameRef, isFullscreen, toggleFullscreen } = useStageFullscreen();
  const skyAreaRef = useRef<HTMLDivElement>(null);

  /* --- Phase 3: dòng thời gian, HUD, sheet, khoảnh khắc, tour, AI --- */
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(300);
  const [viewAzimuth, setViewAzimuth] = useState<number | null>(null);
  /* Thu phóng khung trời: góc nhìn do SkyCanvas báo lên (onFov); yêu cầu
     thu/phóng gửi xuống theo mẫu focusRequest (nút + con lăn dùng chung). */
  const [viewFov, setViewFov] = useState<number | null>(null);
  const [zoomRequest, setZoomRequest] = useState<{
    factor: number;
    nonce: number;
  } | null>(null);
  const requestZoom = useCallback((factor: number) => {
    setZoomRequest({ factor, nonce: Date.now() });
  }, []);
  /* Pinch cảm ứng lái góc nhìn TUYỆT ĐỐI (không phải hệ số bước)
     vì cử chỉ cho khoảng cách ngón tay liên tục. viewFovRef là
     gương của viewFov để handler native đọc góc nhìn tại lúc bắt
     đầu cử chỉ mà không lệ thuộc vòng render. */
  const viewFovRef = useRef<number | null>(null);
  const [fovRequest, setFovRequest] = useState<{
    fovDeg: number;
    nonce: number;
  } | null>(null);
  const requestFov = useCallback((fovDeg: number) => {
    setFovRequest({ fovDeg, nonce: Date.now() });
  }, []);

  /* ---------------- Gợi ý khám phá lần đầu (Top 10, mục 9) ----------------
     Chuỗi ba gợi ý dạy kéo trời / thu/phóng / chọn thiên thể (máy
     trạng thái thuần ở `lib/night-sky/hints.ts`). Cờ `hintsLoaded`
     chặn cả hai đầu: gợi ý chỉ hiện sau khi đã đọc cờ localStorage
     (không chớp nhoáng ở lần dựng đầu), và cờ chỉ được GHI khi
     trạng thái "xong" đến từ dữ liệu đã đọc thật — ghi ở trạng
     thái khởi tạo sẽ tự khoá chuỗi gợi ý của chính người mới ngay
     lần mở đầu tiên. */
  const [skyHints, setSkyHints] = useState<SkyHintsState>({
    stepIndex: 0,
    done: false,
  });
  const [hintsLoaded, setHintsLoaded] = useState(false);
  const hintBaselineRef = useRef<{
    stepIndex: number;
    azimuth: number | null;
    fov: number | null;
  }>({ stepIndex: -1, azimuth: null, fov: null });

  useEffect(() => {
    setSkyHints(loadSkyHintsState(window.localStorage));
    setHintsLoaded(true);
  }, []);

  useEffect(() => {
    if (hintsLoaded && skyHints.done) {
      persistSkyHintsDone(window.localStorage);
    }
  }, [hintsLoaded, skyHints.done]);

  const fireHint = useCallback((event: SkyHintEvent) => {
    setSkyHints((state) => advanceSkyHints(state, event));
  }, []);

  /* ---------------- Chế độ "Học chòm sao" (PR-G) ----------------
     Một chế độ học có dẫn dắt phủ lên trang: sân khấu thành trời sơ
     đồ (lớp phủ LearnSky), cột panel thành panel bài học (LearnPanel).
     Thoát chế độ là sân khấu ảnh thật trở lại nguyên trạng — lớp phủ
     không hề đụng vào engine hay trạng thái chọn thiên thể. Tiến độ
     ghi localStorage theo tiền lệ gợi ý/Tonight (xem learn-progress.ts);
     cờ "đã đọc xong dữ liệu lưu" chặn việc ghi đè bằng trạng thái
     khởi tạo ở lần dựng đầu, cùng bài học của chuỗi gợi ý. */
  const [learnOpen, setLearnOpen] = useState(false);
  const [learnView, setLearnView] = useState<LearnView>("list");
  const [learnProgress, setLearnProgress] =
    useState<LearnProgressState>(initialLearnProgress);
  const [learnProgressLoaded, setLearnProgressLoaded] = useState(false);
  const [learnLessonId, setLearnLessonId] = useState<string | null>(null);
  const [learnBeat, setLearnBeatState] = useState(0);
  const [learnNotebookConst, setLearnNotebookConst] = useState<
    string | null
  >(null);
  const [learnFigures, setLearnFigures] = useState<
    Map<string, ConstellationFigure> | null
  >(null);
  const [taskFound, setTaskFound] = useState<readonly number[]>([]);
  const [taskWrongCount, setTaskWrongCount] = useState(0);
  const [taskWrongHip, setTaskWrongHip] = useState<number | null>(null);
  const [taskHintShown, setTaskHintShown] = useState(false);
  const [taskRevealed, setTaskRevealed] = useState(false);
  const [drawReplay, setDrawReplay] = useState(0);
  const [anchorFocusHip, setAnchorFocusHip] = useState<number | null>(null);

  useEffect(() => {
    setLearnProgress(loadLearnProgress(window.localStorage));
    setLearnProgressLoaded(true);
  }, []);

  useEffect(() => {
    if (learnProgressLoaded) {
      persistLearnProgress(window.localStorage, learnProgress);
    }
  }, [learnProgressLoaded, learnProgress]);

  /* Hình nối của 88 chòm — nạp một lần từ chính tệp dữ liệu engine
     dùng (`/night-sky/lines_latin.json`). Nạp hỏng thì chế độ học
     không mở được (nút vẫn đó nhưng sân khấu báo đang nạp) — thà
     vậy còn hơn hiện một bài học không có hình. */
  useEffect(() => {
    let cancelled = false;
    fetch("/night-sky/lines_latin.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!cancelled && data) setLearnFigures(parseLinesJson(data));
      })
      .catch(() => {
        /* Giữ null — xem ghi chú trên. */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Sao vừa chạm sai chỉ đỏ lên một nhịp ngắn rồi tự tắt. */
  useEffect(() => {
    if (taskWrongHip === null) return;
    const id = window.setTimeout(() => setTaskWrongHip(null), 650);
    return () => window.clearTimeout(id);
  }, [taskWrongHip]);

  /* Nhận biết thao tác thật qua chính các kênh trạng thái trang đã
     có: phương vị tâm khung đổi ≥ 3° so với lúc gợi ý hiện lên là
     một cú kéo trời; góc nhìn đổi ≥ 1,5° là một lần thu/phóng; có
     thiên thể đang chọn là đã chạm vào một thiên thể. Mốc so sánh
     chốt lại mỗi khi bước gợi ý đổi, để chuyển động của bước trước
     không tính trộm cho bước sau. */
  useEffect(() => {
    if (skyHints.done || !ready || !hintsLoaded) return;
    const hint = currentSkyHint(skyHints);
    if (!hint) return;
    const base = hintBaselineRef.current;
    if (base.stepIndex !== skyHints.stepIndex) {
      hintBaselineRef.current = {
        stepIndex: skyHints.stepIndex,
        azimuth: viewAzimuth,
        fov: viewFov,
      };
      return;
    }
    if (
      hint === "pan" &&
      viewAzimuth !== null &&
      base.azimuth !== null &&
      angularDeltaDeg(viewAzimuth, base.azimuth) >= 3
    ) {
      fireHint("pan");
    } else if (
      hint === "zoom" &&
      viewFov !== null &&
      base.fov !== null &&
      Math.abs(viewFov - base.fov) >= 1.5
    ) {
      fireHint("zoom");
    }
  }, [skyHints, ready, hintsLoaded, viewAzimuth, viewFov, fireHint]);

  /* Có thiên thể đang chọn là đã chạm vào một thiên thể. Phụ thuộc
     cả bước gợi ý: tới bước "chạm" mà thiên thể đã chọn sẵn từ bước
     trước thì tính luôn, không bắt chọn lại. */
  useEffect(() => {
    if (selected) fireHint("pick");
  }, [selected, fireHint, skyHints.stepIndex]);

  const [hudDimmed, setHudDimmed] = useState(false);
  const hudTimerRef = useRef<number | null>(null);
  /* Nấc khởi đầu là "peek": sheet chỉ nhô tay cầm + tiêu đề ở đáy,
     KHÔNG tự mở lên nấc expanded che mất khung trời ngay khi vào trang
     (Linh báo lỗi trên iPhone SE, 2026-12-04). Người đọc chạm/kéo
     thì sheet mới lên nấc; chọn thiên thể cũng tự nâng lên expanded. */
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");
  // Panel nổi bên phải (chỉ lg): thu gọn được để trả trọn khung trời,
  // mockup full-size Linh duyệt 2026-12-07. Mobile dùng bottom sheet
  // riêng nên trạng thái này không ảnh hưởng dưới lg.
  const [panelOpen, setPanelOpen] = useState(true);
  const sheetDragRef = useRef<{
    startY: number;
    dragged: boolean;
    keepClick?: boolean;
  } | null>(null);
  const [activeMoment, setActiveMoment] = useState<ActiveMoment | null>(null);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [birthdayDate, setBirthdayDate] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  /* Thẻ công cụ trên điện thoại mở đầu ở trạng thái THU GỌN (quét mobile
     2026-12-08, H2): thẻ đầy đủ che ~24% sân khấu trời ngay từ khung đầu
     tiên. Thanh gọn chỉ còn nơi quan sát + nút giờ + nút mở rộng; bấm mở
     rộng thì thẻ đầy đủ hiện nguyên như cũ. Từ lg thẻ luôn hiện đầy đủ —
     trạng thái này chỉ áp dụng qua class max-lg. */
  const [toolbarOpen, setToolbarOpen] = useState(false);
  /* Mẫu "pill kính + ẩn giao diện" (Linh duyệt 2026-12-14): sàn
   * SkyDeck vốn đã là pill nổi đáy khung — nay mang thêm nút ẩn;
   * ẩn thì mọi khối mang `data-chrome` mờ đi (thẻ công cụ, panel,
   * sàn, HUD, thẻ tour, gợi ý, thanh bài học), còn lại bầu trời,
   * nhãn trong cảnh, vòng ngắm và dòng ghi công ảnh (CC BY — không
   * bao giờ ẩn). Nút mắt khôi phục nằm trong vùng trời để còn thấy
   * ở toàn màn hình. */
  const chrome = useImmersiveChrome();
  useCompactDefaultHidden(chrome); // mobile mặc định chỉ icon mắt (Linh 22/12/2026)
  const [capturePulse, setCapturePulse] = useState(false);
  const [tour, setTour] = useState<TourState | null>(null);
  const [tourNotice, setTourNotice] = useState(false);
  const [tourPendingSunset, setTourPendingSunset] = useState(false);

  /** Mọi lần người đọc tự đổi giờ (gõ ô nhập, chips, khoảnh khắc, tour…)
      đều đi qua đây để dòng thời gian đang chạy dừng lại — chỉ vòng lặp
      phát của sàn mới được tự đẩy giờ đi. */
  const setViewedTime = useCallback((next: Date) => {
    setPlaying(false);
    setTime(next);
  }, []);

  const observer: Observer =
    locationId === "custom" && custom
      ? {
          lat: custom.lat,
          lon: custom.lon,
          tz: custom.tz,
          label: customLocationLabel(custom, isEnglish, t("yourLocation")),
        }
      : (() => {
          const found = findSkyLocation(locationId) ?? DEFAULT_LOCATION;
          return {
            lat: found.lat,
            lon: found.lon,
            tz: found.tz,
            label: isEnglish ? found.nameEn : found.name,
          };
        })();
  const tz = observer.tz;

  /* Áp một vị trí định vị: tính trời theo toạ độ thật, nhãn theo thành
     phố đủ gần (nếu có) hoặc nhãn chung, và lưu lại để lần mở sau không
     phải xin quyền lại. */
  const applyCustomLocation = useCallback((next: CustomSkyLocation) => {
    setCustom(next);
    setLocationId("custom");
    persistSkyLocation(window.localStorage, { kind: "custom", ...next });
  }, []);

  /* Xin định vị trình duyệt. Dùng chung cho lần mở đầu tiên (chưa có
     ?loc/lựa chọn đã lưu) và nút "Vị trí của tôi". Bị từ chối/không hỗ
     trợ/hết thời gian thì giữ nguyên nơi đang đứng (mặc định Hà Nội ở
     lần đầu) kèm ghi chú nhỏ — không chặn trang. */
  const requestGeolocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeoNote(t("geoUnsupported"));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setGeoNote(null);
        setActiveMoment(null);
        applyCustomLocation(
          customLocationFromCoordinates(
            position.coords.latitude,
            position.coords.longitude,
            browserTimeZone(),
          ),
        );
      },
      () => {
        setLocating(false);
        setGeoNote(t("geoDenied"));
      },
      { timeout: 10_000 },
    );
  }, [applyCustomLocation, t]);

  /* Quyết định nơi quan sát một lần lúc mount theo thứ tự ở
     location-preference.ts: ?loc > đã lưu > định vị > mặc định Hà Nội.
     Liên kết chia sẻ mở đúng nơi người gửi đang xem nhưng không ghi đè
     lựa chọn đã lưu của người nhận. */
  const initialLocationDoneRef = useRef(false);
  useEffect(() => {
    if (initialLocationDoneRef.current) return;
    initialLocationDoneRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const decision = resolveInitialLocation({
      locParam: params.get("loc"),
      saved: loadSavedSkyLocation(window.localStorage),
    });
    if (decision.source === "url") {
      setLocationId(decision.id);
    } else if (decision.source === "saved") {
      if (decision.saved.kind === "preset") {
        setLocationId(decision.saved.id);
      } else {
        const { kind: _kind, ...savedCustom } = decision.saved;
        setCustom(savedCustom);
        setLocationId("custom");
      }
    } else {
      setLocationId(decision.fallbackId);
      requestGeolocation();
    }
    setLocationResolved(true);
    const rawTime = params.get("t");
    if (rawTime) {
      const parsed = new Date(rawTime);
      if (!Number.isNaN(parsed.getTime())) setTime(parsed);
    }
  }, [requestGeolocation]);

  /* Ghi trạng thái lên URL để nút Chia sẻ luôn chép đúng khung cảnh.
     Ghi tối đa một lần mỗi phút: dòng thời gian đang chạy đổi `time` mười
     lần mỗi giây, mà URL chỉ cần đúng tới phút là đủ cho một liên kết. */
  const lastUrlWriteRef = useRef("");
  useEffect(() => {
    if (!locationResolved) return;
    const writeKey = `${locationId}|${Math.floor(time.getTime() / 60_000)}`;
    if (lastUrlWriteRef.current === writeKey) return;
    lastUrlWriteRef.current = writeKey;
    const url = new URL(window.location.href);
    if (locationId === "custom") url.searchParams.delete("loc");
    else url.searchParams.set("loc", locationId);
    url.searchParams.set("t", time.toISOString());
    window.history.replaceState(null, "", url);
  }, [locationId, locationResolved, time]);

  useEffect(() => {
    let cancelled = false;
    loadAstronomy()
      .then((loaded) => {
        if (!cancelled) setEngine(loaded);
      })
      .catch(() => {
        // Engine tính nạp hỏng: khung trời vẫn chạy, panel đứng ở trạng
        // thái đang tính — trang không sập vì một tính năng phụ trợ.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Báo cáo panel chỉ cần đúng tới phút: cắt `time` xuống phút để dòng
     thời gian chạy 10 nhịp/giây không tính lại toàn bộ bầu trời theo
     từng nhịp — con số người đọc thấy vẫn là của phút đang xem. */
  const reportTime = useMemo(
    () => new Date(Math.floor(time.getTime() / 60_000) * 60_000),
    [time],
  );
  /* Giờ sao địa phương cho lớp ảnh thật: GST của astronomy-engine
     cộng kinh độ/15. Dùng `time` đầy đủ (không cắt phút như report)
     vì dòng thời gian chạy thì dải Ngân Hà phải trôi theo thật. */
  const photoView = useMemo(() => {
    if (!engine) return null;
    const lstHours =
      (((engine.SiderealTime(time) + observer.lon / 15) % 24) + 24) % 24;
    return { lstHours, latDeg: observer.lat };
  }, [engine, time, observer.lat, observer.lon]);
  const report: SkyReport | null = useMemo(
    () =>
      engine
        ? skyReport(engine, observer.lat, observer.lon, reportTime)
        : null,
    [engine, observer.lat, observer.lon, reportTime],
  );

  /* Ban ngày, danh sách "đang nhìn thấy" nói sai lời hứa: thiên thể ở
     trên chân trời nhưng chìm trong nắng. Khi giờ đang xem là ban ngày,
     tính thêm báo cáo tại hoàng hôn của chính ngày đang xem để panel
     liệt kê "tối nay sẽ thấy"; khung trời giữ nguyên giờ đang xem. */
  const eveningReport: SkyReport | null = useMemo(
    () =>
      engine && report?.sun.state === "day" && report.sun.sunset
        ? skyReport(engine, observer.lat, observer.lon, report.sun.sunset)
        : null,
    [engine, observer.lat, observer.lon, report],
  );
  /* Sao chổi Halley (comets.ts): chỉ khác null trong cửa sổ của hai
     lần ghé 1986/2061. Dấu trên khung bám giờ đang xem; dòng trong
     panel bám báo cáo mà panel đang hiển thị (ban ngày là hoàng hôn). */
  const comet: CometReport | null = useMemo(
    () =>
      engine
        ? halleyReport(engine, observer.lat, observer.lon, reportTime)
        : null,
    [engine, observer.lat, observer.lon, reportTime],
  );
  /* Gợi ý "Tối nay sẽ thấy" cho panel (tonight.ts): xếp hạng từ
     chính báo cáo mà panel hiển thị — ban ngày là báo cáo hoàng
     hôn. Cấp sao, báo cáo sao và tâm chòm chỉ cần độ phân giải GIỜ:
     giờ mọc/lặn/qua kinh tuyến là sự kiện của cả lượt qua bầu trời
     nên neo làm tròn xuống giờ cho cùng một kết quả, trong khi báo
     cáo chính vẫn tính theo phút — nhờ vậy dòng thời gian chạy
     nhanh không tính lại hàng chục lượt tìm kiếm của engine. */
  const tonightFeed: TonightFeed | null = useMemo(() => {
    if (!engine || !report) return null;
    const panelReport = eveningReport ?? report;
    const panelAnchor =
      eveningReport && report.sun.sunset ? report.sun.sunset : reportTime;
    const hourAnchor = new Date(
      Math.floor(panelAnchor.getTime() / 3_600_000) * 3_600_000,
    );
    const magnitudes = new Map<BodyName, number>();
    for (const bodyName of ["Moon", ...PLANET_BODIES] as BodyName[]) {
      magnitudes.set(
        bodyName,
        bodyMagnitudeDistance(engine, bodyName, hourAnchor).magnitude,
      );
    }
    const stars = SKY_CATALOG.flatMap((entry) => {
      if (
        entry.type !== "star" ||
        entry.raHours === undefined ||
        entry.decDeg === undefined
      ) {
        return [];
      }
      return [
        {
          entry,
          report: starReport(
            engine,
            entry.raHours,
            entry.decDeg,
            entry.distanceLy ?? 100,
            observer.lat,
            observer.lon,
            hourAnchor,
          ),
        },
      ];
    });
    const hostedConstellationIds = new Set(
      SKY_CATALOG.flatMap((entry) =>
        entry.type === "star" && entry.constellationId
          ? [entry.constellationId]
          : [],
      ),
    );
    const constellations = SKY_CATALOG.flatMap((entry) => {
      if (
        entry.type !== "constellation" ||
        !hostedConstellationIds.has(entry.id) ||
        entry.raHours === undefined ||
        entry.decDeg === undefined
      ) {
        return [];
      }
      return [
        {
          entry,
          report: starReport(
            engine,
            entry.raHours,
            entry.decDeg,
            100,
            observer.lat,
            observer.lon,
            hourAnchor,
          ),
        },
      ];
    });
    const shower = meteorShowerInSeason(tz, panelAnchor);
    let showerInput: TonightShowerInput | null = null;
    if (shower) {
      const radiantReport = constellations.find(
        (centre) => centre.entry.id === shower.radiantConstellationId,
      )?.report;
      showerInput = {
        id: shower.id,
        nameVi: shower.nameVi,
        nameEn: shower.nameEn,
        radiantVi: shower.radiantVi,
        radiantEn: shower.radiantEn,
        radiantCatalogId: shower.radiantConstellationId,
        peak: shower.peak,
        daysToPeak: shower.daysToPeak,
        radiantRise: radiantReport?.rise ?? null,
      };
    }
    return buildTonightFeed(
      {
        report: panelReport,
        moon: eveningReport ? report.moon : panelReport.moon,
        anchor: panelAnchor,
        latitudeDeg: observer.lat,
        magnitudes,
        stars,
        constellations,
        shower: showerInput,
      },
      (date) => formatTimeInTz(tz, date, locale),
    );
  }, [
    engine,
    report,
    eveningReport,
    reportTime,
    observer.lat,
    observer.lon,
    tz,
    locale,
  ]);
  /* Sự kiện theo THÁNG cho lịch chọn ngày (SkyCalendar): dùng module
     upcomingSkyEvents, dò từ đầu tháng đang lật xem để tháng nào
     cũng có tên sự kiện của tháng đó. Lọc lại đúng tháng theo
     giờ tường của nơi đang xem trước khi trả cho lịch. */
  const eventsForMonth = useCallback(
    (year: number, month: number): SkyEvent[] => {
      if (!engine) return [];
      const start = wallTimeToUtc(tz, {
        year,
        month,
        day: 1,
        hour: 0,
        minute: 0,
      });
      const probe = new Date(start.getTime() - 2 * 86_400_000);
      return upcomingSkyEvents(engine, tz, probe, 40).filter((event) => {
        const parts = utcToWallParts(tz, event.instant);
        return parts.year === year && parts.month === month;
      });
    },
    [engine, tz],
  );

  /* Thiên thể bấm-chọn được thẳng trên khung (Linh báo 2026-12-04:
     bấm vào một vật thể trong ảnh mà không hiện thông tin). SkyCanvas
     khớp điểm bấm với các vị trí này trong không gian màn hình. Chỉ
     thiên thể TRÊN chân trời mới vào danh sách: ở dưới chân trời thì
     phép chiếu stereo đặt điểm rất xa vị trí thật trên khung. Chòm
     sao không nằm trong danh sách điểm này — chúng là VÙNG, chọn qua
     kênh riêng `pickConstellationAt` ở dưới theo ranh giới IAU. Sao
     chổi Halley không nằm trong danh sách — nó không thuộc danh mục
     chọn bằng tìm kiếm. Thiên thể sâu (từ 2026-12-08) vào danh sách
     điểm như sao: vị trí của chúng trong ảnh khảo sát là thật, khớp
     trong không gian màn hình nên bấm trúng là chọn được. */
  const pickCandidates = useMemo<PickCandidate[]>(() => {
    if (!engine || !report) return [];
    const out: PickCandidate[] = [];
    const push = (id: string, altDeg: number, azDeg: number) => {
      if (altDeg > 0) out.push({ id, altDeg, azDeg });
    };
    push("sun", report.sun.altitudeDeg, report.sun.azimuthDeg);
    for (const bodyReport of [report.moon, ...report.planets]) {
      const entry = SKY_CATALOG.find((e) => e.body === bodyReport.body);
      if (entry) push(entry.id, bodyReport.altitudeDeg, bodyReport.azimuthDeg);
    }
    for (const entry of SKY_CATALOG) {
      if (
        (entry.type !== "star" && entry.type !== "dso") ||
        entry.raHours === undefined ||
        entry.decDeg === undefined
      ) {
        continue;
      }
      const pos = equatorialAltAz(
        engine,
        entry.raHours,
        entry.decDeg,
        observer.lat,
        observer.lon,
        reportTime,
      );
      push(entry.id, pos.altitudeDeg, pos.azimuthDeg);
    }
    /* Điểm phát xạ mưa sao băng đang hoạt động (PR-F): engine vẽ
       dấu ở đúng vị trí nội suy trong `showers.ts`, trang đưa cùng
       vị trí đó vào danh sách ứng viên bấm chọn với id riêng
       `shower:<id>` — hai phía dùng chung một phép nội suy nên dấu
       vẽ và vùng bấm không bao giờ lệch nhau. */
    for (const activity of activeShowersAt(reportTime)) {
      const pos = equatorialAltAz(
        engine,
        activity.radiantRaDeg / 15,
        activity.radiantDecDeg,
        observer.lat,
        observer.lon,
        reportTime,
      );
      push(
        `shower:${activity.shower.id}`,
        pos.altitudeDeg,
        pos.azimuthDeg,
      );
    }
    return out;
  }, [engine, report, observer.lat, observer.lon, reportTime]);
  /* Ranh giới IAU của 88 chòm sao — nạp một lần từ chính tệp dữ liệu
     engine dùng để vẽ (`/night-sky/boundaries.json`, ~20 KB). Nạp
     hỏng (mất mạng, tệp lỗi) thì tính năng bấm-chọn chòm sao tắt lặng
     lẽ; các thiên thể điểm vẫn chọn như thường. */
  const [constellationPolygons, setConstellationPolygons] = useState<
    ConstellationPolygon[]
  >([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/night-sky/boundaries.json")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!cancelled && data) {
          setConstellationPolygons(parseBoundariesJson(data));
        }
      })
      .catch(() => {
        /* Tắt lặng lẽ — xem ghi chú trên. */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Chọn chòm sao tại điểm bấm (SkyCanvas gọi khi không trúng thiên
     thể điểm nào): đổi điểm neo + mọi đỉnh ranh giới sang (độ cao,
     phương vị) tại giờ đang xem rồi để `constellationPickAtPoint`
     quyết trong không gian màn hình. Đổi toạ độ chạy tại cú bấm chứ
     không theo khung hình — ~1.500 đỉnh là việc của một lần bấm. */
  const pickConstellationAt = useCallback(
    (
      x: number,
      y: number,
      project: (altDeg: number, azDeg: number) => ProjectedPoint,
      bounds: { width: number; height: number },
    ): string | null => {
      if (!engine || constellationPolygons.length === 0) return null;
      const shapes: ConstellationShape[] = [];
      for (const polygon of constellationPolygons) {
        const entry = findCatalogEntry(polygon.id);
        if (
          !entry ||
          entry.raHours === undefined ||
          entry.decDeg === undefined
        ) {
          continue;
        }
        const anchor = equatorialAltAz(
          engine,
          entry.raHours,
          entry.decDeg,
          observer.lat,
          observer.lon,
          reportTime,
        );
        shapes.push({
          id: polygon.id,
          anchor: { altDeg: anchor.altitudeDeg, azDeg: anchor.azimuthDeg },
          vertices: polygon.verticesRaDec.map((vertex) => {
            const pos = equatorialAltAz(
              engine,
              vertex.raDeg / 15,
              vertex.decDeg,
              observer.lat,
              observer.lon,
              reportTime,
            );
            return { altDeg: pos.altitudeDeg, azDeg: pos.azimuthDeg };
          }),
        });
      }
      return constellationPickAtPoint(shapes, project, x, y, bounds);
    },
    [engine, constellationPolygons, observer.lat, observer.lon, reportTime],
  );

  const tonightMode = eveningReport !== null;

  /* Dòng "Ban ngày — bầu trời đêm bắt đầu lúc …": trước đây là chip
     nổi trên khung trời, nhưng ở khung hẹp nó bị nút la bàn che mất
     chữ (Linh báo 2026-12-04) — theo yêu cầu của cô ấy, dòng này
     chuyển xuống panel, hiển thị dưới tiêu đề "Đang nhìn thấy". Chỉ
     có khi giờ đang xem là ban ngày và hôm nay còn hoàng hôn. */
  const dayNote =
    report?.sun.state === "day" && report.sun.sunset
      ? t("daySkyChip", {
          time: fmtEventTime(tz, report.sun.sunset, locale, time),
        })
      : null;
  /* Lớp phủ khí quyển trong khung theo độ cao Mặt Trời của giờ đang xem. */
  const overlay = report
    ? daylightOverlay(report.sun.altitudeDeg)
    : { day: 0, twilight: 0 };
  const [markerPos, setMarkerPos] = useState<SkyMarkerPos | null>(null);
  const [selectionPos, setSelectionPos] = useState<SkySelectionPos | null>(null);
  const markerTarget = useMemo(
    () =>
      comet && report
        ? {
            altDeg: comet.altitudeDeg,
            azDeg: comet.azimuthDeg,
            sunAltDeg: report.sun.altitudeDeg,
            sunAzDeg: report.sun.azimuthDeg,
          }
        : null,
    [comet, report],
  );

  const selectedData: SelectedObjectData | null = useMemo(() => {
    if (!engine || !selected) return null;
    if (selected.body) {
      return {
        kind: "body",
        report: singleBodyReport(
          engine,
          selected.body,
          observer.lat,
          observer.lon,
          reportTime,
        ),
        magDist: bodyMagnitudeDistance(engine, selected.body, reportTime),
      };
    }
    if (selected.raHours !== undefined && selected.decDeg !== undefined) {
      if (selected.type === "star" || selected.type === "dso") {
        const star = starReport(
          engine,
          selected.raHours,
          selected.decDeg,
          selected.distanceLy ?? 100,
          observer.lat,
          observer.lon,
          reportTime,
        );
        return {
          kind: "fixed",
          altitudeDeg: star.altitudeDeg,
          azimuthDeg: star.azimuthDeg,
          compassVi: star.compassVi,
          compassEn: star.compassEn,
          star,
        };
      }
      return {
        kind: "fixed",
        ...equatorialAltAz(
          engine,
          selected.raHours,
          selected.decDeg,
          observer.lat,
          observer.lon,
          reportTime,
        ),
      };
    }
    return null;
  }, [engine, selected, observer.lat, observer.lon, reportTime]);

  /* Đích của vòng ngắm trên khung trời: vị trí tuyệt đối của thiên thể
     đang chọn, SkyCanvas chiếu lại theo nhịp thăm dò như dấu sao chổi. */
  const selectionTarget = useMemo(() => {
    if (!selectedData) return null;
    return selectedData.kind === "body"
      ? {
          altDeg: selectedData.report.altitudeDeg,
          azDeg: selectedData.report.azimuthDeg,
        }
      : { altDeg: selectedData.altitudeDeg, azDeg: selectedData.azimuthDeg };
  }, [selectedData]);

  /* Điểm phát xạ đang chọn (PR-F): vị trí sống tại giờ đang xem —
     cùng phép chiếu `equatorialAltAz` như ứng viên bấm chọn, nên
     vòng ngắm và panel bám đúng dấu engine vẽ. (Xích kinh/xích vĩ
     của hoạt động chốt tại lúc chọn; điểm phát xạ trôi ~0,06° mỗi
     giờ nên độ lệch trong một buổi xem là không đáng kể.) */
  const selectedShowerData = useMemo<SelectedShowerData | null>(() => {
    if (!engine || !selectedShower) return null;
    const pos = equatorialAltAz(
      engine,
      selectedShower.radiantRaDeg / 15,
      selectedShower.radiantDecDeg,
      observer.lat,
      observer.lon,
      reportTime,
    );
    const compass = compassFor(pos.azimuthDeg);
    return {
      altitudeDeg: pos.altitudeDeg,
      azimuthDeg: pos.azimuthDeg,
      compassVi: compass.vi,
      compassEn: compass.en,
    };
  }, [engine, selectedShower, observer.lat, observer.lon, reportTime]);

  /* Đích vòng ngắm hiệu lực: mưa sao băng đang chọn thì là điểm
     phát xạ, ngoài ra giữ đích của thiên thể danh mục. */
  const activeSelectionTarget = selectedShower
    ? selectedShowerData
      ? {
          altDeg: selectedShowerData.altitudeDeg,
          azDeg: selectedShowerData.azimuthDeg,
        }
      : null
    : selectionTarget;

  /* Thiên thể đang chọn mà ở DƯỚI chân trời: khung trời không xoay
     tới (xoay cũng không thấy gì — xem selectObject) nên trước đây
     người đọc chọn xong chỉ thấy... không có gì xảy ra, lời giải
     thích nằm trong panel và dễ bị khuất. Chip ở đáy khung nói rõ
     ngay tại chỗ nhìn: nó ở dưới chân trời bao nhiêu độ, về hướng
     nào, và bấm vào được để nhảy tới lúc nó mọc (nếu có). */
  const belowTarget = useMemo(() => {
    if (!selected || !selectedData) return null;
    const altDeg =
      selectedData.kind === "body"
        ? selectedData.report.altitudeDeg
        : selectedData.altitudeDeg;
    if (altDeg > 0) return null;
    const azDeg =
      selectedData.kind === "body"
        ? selectedData.report.azimuthDeg
        : selectedData.azimuthDeg;
    const compass =
      selectedData.kind === "body"
        ? isEnglish
          ? selectedData.report.compassEn
          : selectedData.report.compassVi
        : isEnglish
          ? compassFor(azDeg).en
          : compassFor(azDeg).vi;
    const rise =
      selectedData.kind === "body" ? selectedData.report.rise : null;
    /* Giờ mọc vừa trôi qua trong vòng 15 phút vẫn đáng có nút nhảy:
       thiên thể đang nhô lên ngay lúc này (Sao Thủy mọc 04:41 khi
       giờ đang xem cũng 04:41 — giờ mọc sớm hơn vài chục giây đã bị
       điều kiện "ở tương lai" lọc mất, Linh bắt gặp 2026-10-29).
       Đích nhảy khi đó là giờ mọc + 5 phút để thiên thể qua hẳn
       chân trời: đúng phút mọc, tâm của nó còn khoảng −1° theo quy
       ước giờ mọc tính bằng rìa trên. */
    const riseJump =
      rise && rise.getTime() > time.getTime() - 15 * 60_000
        ? new Date(
            rise.getTime() > time.getTime()
              ? rise.getTime()
              : rise.getTime() + 5 * 60_000,
          )
        : null;
    return {
      name: isEnglish ? selected.nameEn : selected.nameVi,
      deg: Math.abs(Math.round(altDeg)),
      compass,
      rise,
      riseJump,
    };
  }, [isEnglish, selected, selectedData, time]);


  const selectObject = useCallback(
    (entry: CatalogEntry, options?: { focus?: boolean }) => {
      setSelected(entry);
      setSelectedShower(null);
      // Ô tìm kiếm và danh sách nằm ở cột phải, thường phải cuộn xuống
      // mới với tới — chọn xong mà khung trời (nơi thẻ nổi + vòng ngắm
      // hiện) còn nằm ngoài tầm nhìn thì người đọc tưởng không có gì
      // xảy ra. Kéo khung lên đầu tầm nhìn;
      // scroll-mt-24 trên khung giữ nó dừng dưới header dính.
      frameRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      // Trên điện thoại panel là bottom sheet: chọn thiên thể thì nâng
      // sheet lên ít nhất nấc expanded để panel thông tin lộ ra.
      setSheetSnap((snap) => (snap === "peek" ? "expanded" : snap));
      if (!engine) return;
      // Chọn bằng cách bấm thẳng lên khung trời (focus: false) thì KHÔNG
      // xoay khung: thiên thể đã ở ngay dưới ngón tay/chuột, kéo nó về
      // giữa màn hình chỉ làm người đọc mất dấu vị trí vừa nhìn (Linh
      // báo 2026-12-07). Panel + vòng ngắm vẫn hiện tại chỗ như cũ, và
      // việc bỏ qua focusRequest cũng bỏ luôn hệ quả phụ của nó — kẹp
      // độ cao làm FOV bị thu hẹp khi căn giữa.
      if (options?.focus === false) return;
      // Xoay khung trời tới thiên thể — chỉ khi nó đang ở trên chân trời;
      // ở dưới chân trời thì xoay cũng không thấy gì, panel tự nói rõ.
      const position = entry.body
        ? singleBodyReport(engine, entry.body, observer.lat, observer.lon, time)
        : entry.raHours !== undefined && entry.decDeg !== undefined
          ? equatorialAltAz(
              engine,
              entry.raHours,
              entry.decDeg,
              observer.lat,
              observer.lon,
              time,
            )
          : null;
      if (position && position.altitudeDeg > 0) {
        setFocusRequest({
          azimuthDeg: position.azimuthDeg,
          altitudeDeg: position.altitudeDeg,
          nonce: Date.now(),
        });
      }
    },
    [engine, frameRef, observer.lat, observer.lon, time],
  );
  /* Bản mới nhất của selectObject cho hiệu ứng tour dùng: tour chỉ nên
     chạy lại khi đổi ĐIỂM DỪNG, không phải mỗi khi giờ (và kéo theo cả
     danh tính hàm) đổi. */
  const selectObjectRef = useRef(selectObject);
  selectObjectRef.current = selectObject;

  /* ---------------- Học chòm sao: dữ liệu suy ra + thao tác --------
     (Trạng thái khai ở khối PR-G phía trên; ở đây là phần cần tới
     `selectObject` và engine.) */
  const learnLesson: LearnLesson | null = learnLessonId
    ? (findLearnLesson(learnLessonId) ?? null)
    : null;

  /** Hình đã chiếu cho từng chòm của lộ trình — sổ tay dùng hình
      nhỏ, sân khấu dùng hình của bài đang học. */
  const projectedByConst = useMemo(() => {
    const out = new Map<string, ProjectedFigure>();
    if (!learnFigures) return out;
    for (const lesson of LEARN_LESSONS) {
      for (const constId of lesson.constellationIds) {
        if (out.has(constId)) continue;
        const abbr = ABBR_BY_CONST_ID[constId];
        const figure = abbr ? learnFigures.get(abbr) : undefined;
        if (figure) out.set(constId, projectFigure(figure, LEARN_STARS));
      }
    }
    return out;
  }, [learnFigures]);

  /** Hình chiếu của bài đang học: bài gộp chiếu chung ba chòm vào
      một khung (tâm trung bình) để tam giác nối ba sao neo thành hình. */
  const learnProjected = useMemo(() => {
    if (!learnFigures || !learnLesson) return null;
    const figures = learnLesson.constellationIds
      .map((constId) => {
        const abbr = ABBR_BY_CONST_ID[constId];
        return abbr ? learnFigures.get(abbr) : undefined;
      })
      .filter((f) => f !== undefined);
    const combined = combineFigures(figures);
    return combined ? projectFigure(combined, LEARN_STARS) : null;
  }, [learnFigures, learnLesson]);

  /** Khả thi tối nay của chòm chính của bài đang học (nhịp 5). */
  const learnLessonTonight: LessonTonight | null = useMemo(() => {
    if (!engine || !learnLesson) return null;
    const entry = findCatalogEntry(learnLesson.constellationIds[0]);
    if (!entry || entry.raHours === undefined || entry.decDeg === undefined)
      return null;
    return lessonTonight(
      engine,
      observer.lat,
      observer.lon,
      entry.raHours,
      entry.decDeg,
      time,
    );
  }, [engine, learnLesson, observer.lat, observer.lon, time]);

  /** Phân hạng tối nay cho mọi bài — chỉ tính khi chế độ học đang mở
      ở mặt danh sách (huy hiệu "đang đẹp tối nay"); ngoài lúc đó để
      trống, trang không đốt phép tính vào việc không ai nhìn. */
  const tonightBandByLesson = useMemo(() => {
    const out = new Map<string, LessonTonight["band"]>();
    if (!engine || !learnOpen || learnView !== "list") return out;
    for (const lesson of LEARN_LESSONS) {
      const entry = findCatalogEntry(lesson.constellationIds[0]);
      if (!entry || entry.raHours === undefined || entry.decDeg === undefined)
        continue;
      out.set(
        lesson.id,
        lessonTonight(
          engine,
          observer.lat,
          observer.lon,
          entry.raHours,
          entry.decDeg,
          time,
        ).band,
      );
    }
    return out;
  }, [engine, learnOpen, learnView, observer.lat, observer.lon, time]);

  /** Khối lộ trình trong thẻ "Tối nay sẽ thấy": bài gợi ý + khả thi
      của riêng bài đó (một phép tính, không phải cả lộ trình). */
  const learnPath = useMemo(() => {
    const { done, total } = numberedProgress(learnProgress);
    const nextId = suggestedNextLesson(learnProgress);
    const next = nextId ? findLearnLesson(nextId) : undefined;
    let nextGoodTonight = false;
    if (engine && next) {
      const entry = findCatalogEntry(next.constellationIds[0]);
      if (entry && entry.raHours !== undefined && entry.decDeg !== undefined) {
        const band = lessonTonight(
          engine,
          observer.lat,
          observer.lon,
          entry.raHours,
          entry.decDeg,
          time,
        ).band;
        nextGoodTonight = band === "great" || band === "good";
      }
    }
    return {
      done,
      total,
      nextLessonId: nextId,
      nextLabel: next
        ? next.constellationIds
            .map((constId) => {
              const entry = findCatalogEntry(constId);
              return entry
                ? isEnglish
                  ? entry.nameEn
                  : entry.nameVi
                : constId;
            })
            .join(" · ")
        : null,
      nextGoodTonight,
    };
  }, [learnProgress, engine, observer.lat, observer.lon, time, isEnglish]);

  const resetTaskState = useCallback(() => {
    setTaskFound([]);
    setTaskWrongCount(0);
    setTaskWrongHip(null);
    setTaskHintShown(false);
    setTaskRevealed(false);
  }, []);

  const startLesson = useCallback(
    (lessonId: string, beat = 0) => {
      setLearnLessonId(lessonId);
      setLearnBeatState(beat);
      resetTaskState();
      setAnchorFocusHip(null);
      setLearnView("lesson");
      setLearnProgress((prev) => {
        let next = startLearnLesson(prev, lessonId);
        if (beat > 0) next = setLearnBeat(next, beat);
        return next;
      });
    },
    [resetTaskState],
  );

  const openLearn = useCallback(
    (lessonId?: string) => {
      setLearnOpen(true);
      setPanelOpen(true);
      setSheetSnap((snap) => (snap === "peek" ? "expanded" : snap));
      if (lessonId) {
        const resume =
          learnProgress.current?.lessonId === lessonId
            ? learnProgress.current.beat
            : 0;
        startLesson(lessonId, resume);
      } else {
        setLearnView("list");
      }
    },
    [learnProgress, startLesson],
  );

  const exitLearn = useCallback(() => {
    setLearnOpen(false);
  }, []);

  const changeLearnBeat = useCallback((beat: number) => {
    const clamped = Math.max(0, Math.min(6, beat));
    setLearnBeatState(clamped);
    setAnchorFocusHip(null);
    setLearnProgress((prev) => setLearnBeat(prev, clamped));
  }, []);

  /** Cú chạm sao trên sơ đồ ở nhịp kiểm tra: đúng đích hiện tại thì
      ghi nhận (kèm thẻ dữ kiện ở panel), sai thì đếm + đỏ lên một
      nhịp. Chạm lại sao đã đúng rồi thì bỏ qua. */
  const tapLearnStar = useCallback(
    (hip: number) => {
      if (!learnLesson || learnBeat !== BEAT_CHECK) return;
      const task = learnLesson.tasks[taskFound.length];
      if (!task) return;
      if (taskFound.includes(hip)) return;
      if (hip === task.hip) {
        setTaskFound((found) => [...found, hip]);
        setTaskWrongHip(null);
      } else {
        setTaskWrongCount((count) => count + 1);
        setTaskWrongHip(hip);
      }
    },
    [learnLesson, learnBeat, taskFound],
  );

  const completeCurrentLesson = useCallback(() => {
    if (!learnLesson) return;
    setLearnProgress((prev) => completeLearnLesson(prev, learnLesson.id));
  }, [learnLesson]);

  /** Nhịp khép bài: thoát chế độ học và chọn chòm vừa học trên bầu
      trời ảnh thật — học xong là ngắm tiếp được ngay. */
  const watchLearnedTonight = useCallback(() => {
    if (!learnLesson) return;
    const entry = findCatalogEntry(learnLesson.constellationIds[0]);
    setLearnOpen(false);
    if (entry) selectObject(entry);
  }, [learnLesson, selectObject]);

  /** Sao neo của bài đang học (cho vòng khoanh trên sân khấu). */
  const learnAnchorHips = useMemo(() => {
    if (!learnLesson) return new Set<number>();
    return new Set(
      Object.values(learnLesson.anchors)
        .flat()
        .map((ref) => ref.hip),
    );
  }, [learnLesson]);

  const learnAnchorLabels = useMemo(() => {
    const out = new Map<number, string>();
    if (!learnLesson) return out;
    for (const refs of Object.values(learnLesson.anchors)) {
      for (const ref of refs) {
        const anchor = resolveLearnAnchor(ref);
        if (anchor) {
          out.set(ref.hip, isEnglish ? anchor.nameEn : anchor.nameVi);
        }
      }
    }
    return out;
  }, [learnLesson, isEnglish]);

  /** Sao được khoanh vòng trên sân khấu sơ đồ theo mặt đang xem:
      nhịp sao neo (tất cả sao neo, hoặc sao đang chọn riêng), nhịp
      kiểm tra khi đã hiện đáp án (chính đích đó), chi tiết sổ tay
      (sao vừa bấm trong danh sách neo). */
  const stageAnchorHips = useMemo(() => {
    if (learnView === "lesson" && learnLesson) {
      if (learnBeat === BEAT_ANCHORS) {
        return anchorFocusHip !== null
          ? new Set([anchorFocusHip])
          : learnAnchorHips;
      }
      if (learnBeat === BEAT_CHECK && taskRevealed) {
        const task = learnLesson.tasks[taskFound.length];
        return task ? new Set([task.hip]) : new Set<number>();
      }
    }
    if (learnView === "notebookDetail" && anchorFocusHip !== null) {
      return new Set([anchorFocusHip]);
    }
    return new Set<number>();
  }, [
    learnView,
    learnLesson,
    learnBeat,
    anchorFocusHip,
    learnAnchorHips,
    taskRevealed,
    taskFound,
  ]);

  /* Chọn một điểm phát xạ (PR-F): cùng nghi thức trang như chọn
     thiên thể — kéo khung lên đầu tầm nhìn, nâng sheet trên điện
     thoại — nhưng không xoay khung (điểm phát xạ đã ở ngay điểm
     bấm) và không qua danh mục: hoạt động được tính lại tại đúng
     giờ đang xem để panel và vòng ngắm khớp dấu engine đang vẽ. */
  const selectShower = useCallback(
    (showerId: string) => {
      const shower = findShower(showerId);
      if (!shower) return;
      const activity = showerActivityAt(shower, time);
      if (!activity) return;
      setSelected(null);
      setSelectedShower(activity);
      frameRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      setSheetSnap((snap) => (snap === "peek" ? "expanded" : snap));
    },
    [frameRef, time],
  );

  /* Bấm thẳng lên khung trời: SkyCanvas đã khớp được id thiên thể
     gần điểm bấm nhất — đi đúng đường chọn như tìm kiếm, trừ việc
     KHÔNG xoay khung tới thiên thể (nó đã ở ngay điểm bấm). */
  const handlePick = useCallback(
    (id: string) => {
      if (id.startsWith("shower:")) {
        selectShower(id.slice("shower:".length));
        return;
      }
      const entry = findCatalogEntry(id);
      if (entry) selectObject(entry, { focus: false });
    },
    [selectObject, selectShower],
  );

  const useMyLocation = requestGeolocation;

  /* Người đọc tự chọn nơi trong danh sách: lưu lại để lần mở sau khôi
     phục đúng nơi này thay vì quay về mặc định/xin định vị lại. */
  const chooseLocation = useCallback(
    (value: string) => {
      setLocationId(value);
      setActiveMoment(null);
      if (value === "custom") {
        if (custom) {
          persistSkyLocation(window.localStorage, {
            kind: "custom",
            ...custom,
          });
        }
      } else if (findSkyLocation(value)) {
        persistSkyLocation(window.localStorage, {
          kind: "preset",
          id: value,
        });
      }
    },
    [custom],
  );

  /* Con lăn chuột trên khung = thu/phóng. Engine có sẵn xử lý wheel
     nhưng CHỈ cho phép chiếu gnomic; trang dùng stereo nên đường đó
     chết — tự bắt ở đây và đi qua cùng `requestZoom` với nút bấm.
     Nghe kiểu native với passive: false vì phải chặn cuộn trang khi
     con trỏ đang trên khung (React gắn wheel dạng passive ở gốc,
     preventDefault trong onWheel sẽ bị bỏ qua).
     NGOẠI LỆ nối cuộn (scroll chaining): khung full-size phủ kín màn
     hình (2026-12-07) nên nếu chặn cuộn vô điều kiện, người đọc không
     còn chỗ nào để lăn xuống phần giới thiệu dưới sân khấu. Đã phóng
     hết cỡ (fov chạm trần 60°) mà vẫn lăn xuống thì nhả sự kiện cho
     trang cuộn — đúng cách các bản đồ nhúng thường làm. Phải nghe ở
     pha CAPTURE và stopPropagation khi nối cuộn: handler wheel của
     chính engine (gắn trên hộp chứa canvas, pha bubble) gọi
     preventDefault VÔ ĐIỀU KIỆN — kể cả khi không phải chiếu gnomic —
     nên chỉ nhả ở handler của khung (bubble) là chưa đủ, QA vòng đầu
     của bản full-size đã bắt được đúng lỗi này. */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onWheel = (event: WheelEvent) => {
      if (!engineReadyRef.current) return;
      if (
        event.deltaY > 0 &&
        viewFovRef.current !== null &&
        viewFovRef.current >= 60
      ) {
        event.stopPropagation();
        return;
      }
      event.preventDefault();
      requestZoom(event.deltaY < 0 ? 1.25 : 1 / 1.25);
    };
    frame.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () =>
      frame.removeEventListener("wheel", onWheel, { capture: true });
  }, [frameRef, requestZoom]);

  /* Pinch hai ngón tay trên VÙNG TRỜI = thu/phóng. Engine chỉ hiểu
     kéo một ngón (nó đọc touches[0] để xoay trời) — pinch không hề
     tồn tại trong engine, trong khi dòng gợi ý của trang đã hứa
     "chụm hai ngón" từ lâu. Nghe ở pha capture trên vùng trời: đủ
     hai ngón thì chặn sự kiện, không cho engine nhận (nó sẽ kéo
     xoay theo ngón đầu tiên), và lái góc nhìn tuyệt đối qua
     fovRequest. Một ngón vẫn chảy xuống engine để kéo xoay như cũ.
     Sàn điều khiển nằm ngoài vùng trời nên thao tác trên sàn
     không bị đụng vào. */
  useEffect(() => {
    const area = skyAreaRef.current;
    if (!area) return;
    let pinch: { startDist: number; startFov: number } | null = null;
    let lastSent = Number.NaN;
    const distance = (touches: TouchList) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );
    const onTouchStart = (event: TouchEvent) => {
      if (!engineReadyRef.current || event.touches.length !== 2) return;
      pinch = {
        startDist: distance(event.touches),
        startFov: viewFovRef.current ?? 30,
      };
      lastSent = pinch.startFov;
      event.stopPropagation();
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      event.stopPropagation();
      const fov = pinchFov(
        pinch.startFov,
        pinch.startDist,
        distance(event.touches),
      );
      if (Math.abs(fov - lastSent) >= 0.15) {
        lastSent = fov;
        requestFov(fov);
      }
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) pinch = null;
    };
    area.addEventListener("touchstart", onTouchStart, { capture: true });
    area.addEventListener("touchmove", onTouchMove, {
      capture: true,
      passive: false,
    });
    area.addEventListener("touchend", onTouchEnd, { capture: true });
    area.addEventListener("touchcancel", onTouchEnd, { capture: true });
    return () => {
      area.removeEventListener("touchstart", onTouchStart, {
        capture: true,
      });
      area.removeEventListener("touchmove", onTouchMove, { capture: true });
      area.removeEventListener("touchend", onTouchEnd, { capture: true });
      area.removeEventListener("touchcancel", onTouchEnd, { capture: true });
    };
  }, [requestFov]);

  /* Nút chụp chỉ sống khi khung trời đã có canvas thật để chụp. */
  useEffect(() => {
    if (ready) {
      setCaptureOk(Boolean(frameRef.current?.querySelector("canvas")));
    }
  }, [frameRef, ready]);

  const share = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Không chép được (quyền clipboard): URL trên thanh địa chỉ đã mang
      // đúng khung cảnh nhờ replaceState — người đọc vẫn tự chép được.
    }
  }, []);

  /* Tấm thiệp bầu trời: canvas của engine + dải thương hiệu phía
     dưới (tên công cụ · nơi · giờ · GMT). Dựng một chỗ ở đây để cả
     đường tải xuống (capture) lẫn đường chia sẻ ảnh (shareCard)
     dùng chung đúng một hình. */
  const buildCaptureCanvas = useCallback((): HTMLCanvasElement | null => {
    const canvas = frameRef.current?.querySelector("canvas");
    if (!canvas) return null;
    const strip = Math.max(76, Math.round(canvas.width * 0.075));
    const out = document.createElement("canvas");
    out.width = canvas.width;
    out.height = canvas.height + strip;
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(canvas, 0, 0);
    ctx.fillStyle = "#05070f";
    ctx.fillRect(0, canvas.height, canvas.width, strip);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = `600 ${Math.round(strip * 0.3)}px system-ui, sans-serif`;
    ctx.fillText(
      `${t("title")} — Sciencepedia`,
      24,
      canvas.height + strip * 0.42,
    );
    ctx.fillStyle = "#cbd5e1";
    ctx.font = `400 ${Math.round(strip * 0.23)}px system-ui, sans-serif`;
    ctx.fillText(
      `${observer.label} · ${formatDateTimeInTz(tz, time, locale)} · ${gmtOffsetLabel(tz, time)}`,
      24,
      canvas.height + strip * 0.78,
    );
    return out;
  }, [frameRef, locale, observer.label, t, time, tz]);

  const captureName = useCallback(() => {
    const wall = utcToWallParts(tz, time);
    const pad = (num: number) => String(num).padStart(2, "0");
    return `mo-phong-bau-troi-${locationId}-${wall.year}${pad(wall.month)}${pad(wall.day)}-${pad(wall.hour)}${pad(wall.minute)}.png`;
  }, [locationId, time, tz]);

  const capture = useCallback(() => {
    const out = buildCaptureCanvas();
    if (!out) {
      setCaptureOk(false);
      return;
    }
    try {
      const link = document.createElement("a");
      link.download = captureName();
      link.href = out.toDataURL("image/png");
      link.click();
    } catch {
      setCaptureOk(false);
    }
  }, [buildCaptureCanvas, captureName]);

  /* Chia sẻ TẤM THIỆP (ảnh PNG có dải thương hiệu) — vòng lặp chia
     sẻ quanh "Bầu trời ngày bạn sinh": máy chia sẻ được tệp (Web
     Share mức 2, phần lớn điện thoại) thì gửi thẳng ảnh kèm lời
     nhắn + liên kết về đúng khung cảnh; không thì lùi xuống chia
     sẻ liên kết, rồi chép liên kết vào clipboard. Người đọc tự
     huỷ hộp chia sẻ của hệ điều hành (AbortError) thì im lặng. */
  const shareCard = useCallback(async () => {
    const out = buildCaptureCanvas();
    if (!out) {
      setCaptureOk(false);
      return;
    }
    const url = window.location.href;
    const text =
      activeMoment != null
        ? t("shareBirthdayText", {
            date: activeMoment.dateText,
            place: observer.label,
          })
        : t("shareText", {
            place: observer.label,
            time: formatDateTimeInTz(tz, time, locale),
          });
    try {
      if (typeof navigator.share === "function") {
        const blob = await new Promise<Blob | null>((resolve) =>
          out.toBlob(resolve, "image/png"),
        );
        if (blob) {
          const file = new File([blob], captureName(), {
            type: "image/png",
          });
          if (
            typeof navigator.canShare === "function" &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              files: [file],
              title: t("title"),
              text: `${text}\n${url}`,
            });
            return;
          }
        }
        await navigator.share({ title: t("title"), text, url });
        return;
      }
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
      // Chia sẻ native lỗi — lùi xuống chép liên kết bên dưới.
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Không chép được: URL trên thanh địa chỉ đã mang đúng khung
      // cảnh nhờ replaceState — người đọc vẫn tự chép được.
    }
  }, [
    activeMoment,
    buildCaptureCanvas,
    captureName,
    locale,
    observer.label,
    t,
    time,
    tz,
  ]);

  const applyPreset = useCallback(
    (preset: "now" | "sunset" | "midnight" | "sunrise") => {
      setActiveMoment(null);
      if (preset === "now") {
        /* "Bây giờ" là nút trở về hiện tại TOÀN DIỆN: giờ hiện tại +
           khung mặc định lúc mở trang (hướng Nam, el_off 0, góc nhìn
           30° — đúng trạng thái engine khởi tạo) + bỏ chọn + kết thúc
           tour nếu đang chạy. Bản đầu (PR #214) chỉ trả khung khi tour
           ĐANG chạy; nhưng tour kết thúc (đi hết các điểm dừng hoặc
           đóng thẻ tour) cũng để khung lại ở điểm dừng cuối — lúc đó
           `tour` đã là null, nút chỉ còn đặt lại giờ và người đọc vẫn
           kẹt ở một mảnh trời lạ. Linh báo đúng trường hợp đó chiều
           2026-12-04, nên việc trả khung không còn điều kiện nữa. */
        setTour(null);
        setTourNotice(false);
        setSelected(null);
        setFocusRequest({ azimuthDeg: 180, nonce: Date.now() });
        setElevationRequest({ elevationDeg: 0, nonce: Date.now() });
        setFovRequest({ fovDeg: 30, nonce: Date.now() });
        setViewedTime(new Date());
      } else if (preset === "midnight") {
        // 00:00 ở CUỐI ngày địa phương đang xem (đầu ngày hôm sau): dòng
        // trạng thái hiện ngày mới nên người đọc thấy rõ ngày đã lăn.
        setViewedTime(localDayTimeUtc(tz, time, 1, 0, 0));
      } else if (engine) {
        const startOfViewedDay = localDayTimeUtc(tz, time, 0, 0, 0);
        const startOfNextDay = localDayTimeUtc(tz, time, 1, 0, 0);
        const target =
          preset === "sunset"
            ? nextSunset(engine, observer.lat, observer.lon, startOfViewedDay)
            : nextSunrise(engine, observer.lat, observer.lon, startOfNextDay);
        if (target) setViewedTime(target);
      }
    },
    [engine, observer.lat, observer.lon, setViewedTime, time, tour, tz],
  );

  /* Chọn ngày trong lịch: giữ nguyên giờ đang xem, chỉ đổi ngày —
     đúng cách ô datetime-local cũ xử lý khi người đọc sửa phần
     ngày. Chọn giờ trong lịch thì ngược lại: giữ ngày, đổi giờ. */
  const pickCalendarDay = useCallback(
    (year: number, month: number, day: number) => {
      const wall = utcToWallParts(tz, time);
      setViewedTime(
        wallTimeToUtc(tz, {
          year,
          month,
          day,
          hour: wall.hour,
          minute: wall.minute,
        }),
      );
      setActiveMoment(null);
    },
    [setViewedTime, time, tz],
  );

  const pickCalendarTime = useCallback(
    (hour: number, minute: number) => {
      const wall = utcToWallParts(tz, time);
      setViewedTime(
        wallTimeToUtc(tz, {
          year: wall.year,
          month: wall.month,
          day: wall.day,
          hour,
          minute,
        }),
      );
      setActiveMoment(null);
    },
    [setViewedTime, time, tz],
  );

  /* Lịch mở thì Esc đóng, và bấm ra ngoài cụm công cụ cũng đóng —
     cụm công cụ là cả chồng nổi trên-trái (thanh công cụ + lịch +
     thẻ khoảnh khắc), bấm trong cụm không đóng. */
  const stackRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!calendarOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCalendarOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (
        stackRef.current &&
        !stackRef.current.contains(event.target as Node)
      ) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [calendarOpen]);

  /* ------------------------------------------------------------ */
  /* Phase 3 — dòng thời gian, khoảnh khắc, tour, AI               */
  /* ------------------------------------------------------------ */

  /* Cửa sổ của thanh trượt: 12:00 địa phương gần nhất không vượt quá
     `time` → 12:00 hôm sau (xem `dayWindowStartUtc` — buổi sáng thuộc
     về cửa sổ mở từ trưa hôm trước, đúng đêm quan sát của nó). */
  const windowStart = dayWindowStartUtc(tz, time);
  const windowEnd = localDayTimeUtc(tz, windowStart, 1, 12, 0);
  const sliderMinutes = Math.min(
    1440,
    Math.max(0, Math.round(wallElapsedMinutes(tz, windowStart, time))),
  );

  const timeRef = useRef(time);
  timeRef.current = time;
  const windowEndRef = useRef(windowEnd);
  windowEndRef.current = windowEnd;

  /* Vòng phát: mỗi 100 ms đẩy giờ đi `speed/10` giây bầu trời. Chạm cuối
     cửa sổ thì dừng ở đó — không tự vòng lại đầu ngày. */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = new Date(timeRef.current.getTime() + speed * 100);
      if (next.getTime() >= windowEndRef.current.getTime()) {
        setTime(windowEndRef.current);
        setPlaying(false);
      } else {
        setTime(next);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  const seekMinutes = useCallback(
    (minutes: number) => {
      setViewedTime(
        instantAtWindowMinutes(tz, dayWindowStartUtc(tz, time), minutes),
      );
    },
    [setViewedTime, time, tz],
  );

  const stepMinutes = useCallback(
    (delta: number) => {
      setViewedTime(new Date(time.getTime() + delta * 60_000));
    },
    [setViewedTime, time],
  );

  const togglePlay = useCallback(() => {
    if (!playing && time.getTime() >= windowEnd.getTime() - 1000) {
      // Đang ở cuối cửa sổ mà bấm chạy: phát lại từ đầu cửa sổ.
      setTime(windowStart);
    }
    setPlaying((value) => !value);
  }, [playing, time, windowEnd, windowStart]);

  /* HUD mờ dần sau 3 giây không di chuột trên khung — "chế độ sân khấu":
     đang ngắm trời thì lớp chữ phải biết lui ra. */
  const wakeHud = useCallback(() => {
    setHudDimmed(false);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setHudDimmed(true), 3000);
  }, []);

  useEffect(() => {
    wakeHud();
    return () => {
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    };
  }, [wakeHud]);

  /* Ô đọc toạ độ tại con trỏ: RA/Dec do engine vẽ tính từ phép chiếu
     của chính nó (callback cursor qua SkyCanvas); độ cao + hướng đổi
     tại đây bằng ĐÚNG đường đổi của panel (`equatorialAltAz` — RA của
     engine là độ, chia 15 thành giờ như catalog vẫn dùng). Di chuột
     bắn sự kiện nhanh hơn nhịp render nhiều, nên handler ghi thẳng
     text/opacity vào nút DOM qua ref — không một lần setState nào.
     Bối cảnh (engine tính, nơi, lúc) cũng qua ref để handler không
     đổi danh tính theo nhịp render của trang. */
  const cursorBoxRef = useRef<HTMLDivElement>(null);
  const cursorMainRef = useRef<HTMLDivElement>(null);
  const cursorSubRef = useRef<HTMLDivElement>(null);
  const cursorContextRef = useRef({
    engine,
    lat: observer.lat,
    lon: observer.lon,
    time,
    isEnglish,
  });
  cursorContextRef.current = {
    engine,
    lat: observer.lat,
    lon: observer.lon,
    time,
    isEnglish,
  };
  const handleCursor = useCallback(
    (pos: SkyCursorPos | null) => {
      const box = cursorBoxRef.current;
      if (!box) return;
      if (!pos) {
        box.style.opacity = "0";
        return;
      }
      const ctx = cursorContextRef.current;
      const main = cursorMainRef.current;
      const sub = cursorSubRef.current;
      if (!main || !sub) return;
      /* Dòng chính nói bằng ngôn ngữ thường (hướng + cao cỡ nào) vì đó
         là thứ người mới cần; xích kinh/xích vĩ lùi xuống dòng phụ nhỏ
         cho người đã quen toạ độ xích đạo. */
      const raDec = `${t("cursorRa")} ${fmtRaHm(pos.raDeg)} · ${t("cursorDec")} ${fmtDecDm(pos.decDeg)}`;
      if (ctx.engine) {
        const { altitudeDeg, azimuthDeg } = equatorialAltAz(
          ctx.engine,
          pos.raDeg / 15,
          pos.decDeg,
          ctx.lat,
          ctx.lon,
          ctx.time,
        );
        const compass = compassFor(azimuthDeg);
        const band = altitudeBandLabel(altitudeBand(altitudeDeg));
        main.textContent = `${ctx.isEnglish ? compass.en : compass.vi} · ${ctx.isEnglish ? band.en : band.vi} · ${fmtDegrees(altitudeDeg)}`;
        sub.textContent = raDec;
        sub.style.display = "";
      } else {
        main.textContent = raDec;
        sub.style.display = "none";
      }
      /* Ô bám theo con trỏ: engine cho sẵn px của con trỏ trong hệ toạ
         độ canvas, mà canvas phủ kín khung nên dùng thẳng làm hệ toạ độ
         của khung (offsetParent của ô). Sự kiện không mang px (không
         xảy ra trên đường chuột) thì giữ nguyên vị trí cũ của ô. */
      const parent = box.offsetParent;
      if (pos.x !== null && pos.y !== null && parent) {
        const placed = placeCursorBox(
          { x: pos.x, y: pos.y },
          { width: box.offsetWidth, height: box.offsetHeight },
          { width: parent.clientWidth, height: parent.clientHeight },
        );
        box.style.left = `${placed.left}px`;
        box.style.top = `${placed.top}px`;
      }
      box.style.opacity = "1";
    },
    [t],
  );

  const applyBirthday = useCallback(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdayDate);
    if (!match) return;
    const [, year, month, day] = match.map(Number);
    const instant = wallTimeToUtc(tz, { year, month, day, hour: 21, minute: 0 });
    setPlaying(false);
    setTime(instant);
    setActiveMoment({ dateText: fmtDayMonth(tz, instant, locale) });
    setBirthdayOpen(false);
    // Nháy nút Chụp ảnh một nhịp: tấm thiệp bầu trời ngày sinh là thứ
    // người đọc nhiều khả năng muốn lưu nhất sau thao tác này.
    setCapturePulse(true);
  }, [birthdayDate, locale, tz]);

  useEffect(() => {
    if (!capturePulse) return;
    const id = window.setTimeout(() => setCapturePulse(false), 2200);
    return () => window.clearTimeout(id);
  }, [capturePulse]);

  /* ---------------- Tour dẫn ---------------- */

  const startTour = useCallback(() => {
    if (!report) return;
    /* Tour là trải nghiệm có dẫn dắt riêng — chuỗi gợi ý lần đầu
       nhường chỗ hẳn (đánh dấu đã xong, không hiện lại). */
    fireHint("dismiss");
    setPlaying(false);
    /* Dựng tour từ ĐÚNG báo cáo panel đang hiển thị qua
       `buildTourForView` — ban ngày là báo cáo hoàng hôn, không phải
       báo cáo giờ đang xem: số thiên thể panel hứa phải là số điểm
       dừng tour chạy thật. Trước đây hàm này luôn dựng từ `report`
       nên ban ngày tour chạy ngay giữa trời sáng, mở đầu bằng bất cứ
       thiên thể nào đang ở trên chân trời lúc đó (kể cả Trăng non),
       và lệch số với panel (QA production 2026-12-08). */
    const built = buildTourForView(report, eveningReport);
    if (!built.enough) {
      setTour(null);
      setTourNotice(true);
      return;
    }
    setTourNotice(false);
    /* Ban ngày: nhảy giờ đang xem tới đúng mốc hoàng hôn mà báo cáo
       tối được tính tại đó — lời hứa "nhảy tới hoàng hôn" của nút xem
       trước, và khung trời khớp với tour vừa dựng. Ban đêm
       (`eveningReport` null) giữ nguyên giờ đang xem như trước. */
    if (eveningReport && report.sun.sunset) {
      setViewedTime(report.sun.sunset);
    }
    setTour({
      stops: built.stops,
      playback: startPlayback(tourAutoPlayAllowed()),
    });
    setSheetSnap("peek");
  }, [report, eveningReport, setViewedTime, fireHint]);

  /* Sau cú nhảy hoàng hôn theo lời đề nghị của tour: báo cáo mới về thì
     dựng tour từ chính báo cáo đó. */
  useEffect(() => {
    if (!tourPendingSunset || !report) return;
    const built = buildTourStops(report);
    setTourPendingSunset(false);
    if (built.enough) {
      setTourNotice(false);
      setTour({
        stops: built.stops,
        playback: startPlayback(tourAutoPlayAllowed()),
      });
      setSheetSnap("peek");
    }
    // Vẫn không đủ (vùng cực, ngày trắng…): giữ nguyên thẻ đề nghị.
  }, [report, tourPendingSunset]);

  /* Vào một điểm dừng thiên thể = chọn thiên thể đó: panel nạp dữ liệu
     của nó và khung trời xoay tới, như người đọc tự chọn trong danh sách.
     Hiệu ứng chỉ chạy theo SỐ THỨ TỰ điểm dừng (không theo từng nhịp
     tick của máy phát) — đọc stops qua ref để tick 100 ms không kích
     lại việc chọn. */
  const tourStopsRef = useRef<TourStop[]>([]);
  tourStopsRef.current = tour?.stops ?? [];
  const tourIndex = tour?.playback.index;
  useEffect(() => {
    if (tourIndex === undefined) return;
    const stop = tourStopsRef.current[tourIndex];
    if (stop?.kind === "object") {
      const entry = findCatalogEntry(stop.body.toLowerCase());
      if (entry) selectObjectRef.current(entry);
    }
  }, [tourIndex]);

  const endTour = useCallback(() => {
    setTour(null);
    setSelected(null);
  }, []);

  /* ---------------- Máy phát tour (PR-D) ----------------
     Mọi chuyển đổi phát/dừng/nhảy điểm đi qua một cửa `dispatchTour`
     để component không tự cộng trừ thời gian: máy thuần ở
     `tour-player.ts` quyết định, component chỉ bơm tick + vẽ. */
  const tourFactLengthOf = useCallback(
    (stop: TourStop): number => {
      if (stop.kind !== "object") return 0;
      const entry = findCatalogEntry(stop.body.toLowerCase());
      if (!entry) return 0;
      return (isEnglish ? entry.factEn : entry.factVi)?.length ?? 0;
    },
    [isEnglish],
  );

  const dispatchTour = useCallback(
    (event: TourPlaybackEvent) => {
      setTour((current) => {
        if (!current) return current;
        const playback = stepPlayback(
          current.playback,
          event,
          tourDwells(current.stops, tourFactLengthOf),
        );
        return playback === current.playback
          ? current
          : { ...current, playback };
      });
    },
    [tourFactLengthOf],
  );

  const tourPlaying = tour?.playback.phase === "playing";
  useEffect(() => {
    if (!tourPlaying) return;
    const id = window.setInterval(
      () => dispatchTour({ type: "tick", dtMs: 100 }),
      100,
    );
    return () => window.clearInterval(id);
  }, [tourPlaying, dispatchTour]);

  const currentTourDwells = tour
    ? tourDwells(tour.stops, tourFactLengthOf)
    : [];

  /* ---------------- S1: yêu thích thiên thể ----------------
     Chỉ người đã đăng nhập mới có dữ liệu phía server; khách thì
     bấm nút là được đưa tới trang đăng nhập (khuôn BookmarkButton).
     Cập nhật lạc quan như nút lưu bài: đổi giao diện ngay, hỏng
     thì hoàn tác và báo lỗi nhẹ. (Chuông nhắc sự kiện từng ở đây —
     giao diện của nó nằm trong drawer sự kiện, đã gỡ cùng drawer
     2026-12-04; API + cron nhắc ở phía server giữ nguyên.) */

  const { status: sessionStatus } = useSession();
  const router = useRouter();
  const [favoriteIds, setFavoriteIds] = useState<ReadonlySet<string> | null>(
    null,
  );

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    const controller = new AbortController();
    fetch("/api/night-sky/favorites", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { favorites?: { targetId: string }[] } | null) => {
        if (data?.favorites) {
          setFavoriteIds(new Set(data.favorites.map((row) => row.targetId)));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [sessionStatus]);

  const toggleFavorite = useCallback(
    async (entry: CatalogEntry) => {
      if (sessionStatus !== "authenticated") {
        router.push("/login");
        return;
      }
      const active = favoriteIds?.has(entry.id) ?? false;
      const flip = (set: ReadonlySet<string> | null) => {
        const next = new Set(set ?? []);
        if (active) next.delete(entry.id);
        else next.add(entry.id);
        return next;
      };
      setFavoriteIds((current) => flip(current));
      try {
        const response = await fetch("/api/night-sky/favorites", {
          method: active ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetId: entry.id }),
        });
        if (!response.ok) throw new Error("favorite toggle failed");
      } catch {
        setFavoriteIds((current) => flip(current));
        toast.error(t("skyApiError"));
      }
    },
    [favoriteIds, router, sessionStatus, t],
  );

  const isNow = Math.abs(Date.now() - time.getTime()) < 3 * 60_000;
  /* Ảnh thật đang tải (chưa về, chưa lỗi) và đang hiện thật (ảnh
     đã về) — dòng trạng thái ở góc bản đồ đọc hai cờ này. */
  const photoLoading = !photoReady && !photoFailed;
  const photoActive = photoReady && !photoFailed;

  const chipClass = "rounded-full";
  const presetButton = (
    key: string,
    icon: ReactNode,
    label: string,
    onClick: () => void,
    disabled = false,
  ) => (
    <Button
      key={key}
      type="button"
      size="sm"
      variant="outline"
      className={chipClass}
      onClick={onClick}
      disabled={disabled}
    >
      {icon}
      {label}
    </Button>
  );

  /* Giờ tường của thời điểm đang xem — nhãn nút mở lịch
     (dd/MM/yyyy HH:mm) và trạng thái của lịch đọc từ đây. */
  const timeWall = utcToWallParts(tz, time);

  /* Gợi ý lần đầu đang hiện: chỉ khi engine đã sẵn sàng, cờ kho đã
     đọc xong và tour không chạy (tour có dẫn dắt riêng và đã tắt
     chuỗi gợi ý). */
  const activeHint =
    ready && hintsLoaded && !tour && !learnOpen
      ? currentSkyHint(skyHints)
      : null;

  const tourStop: TourStop | undefined = tour?.stops[tour.playback.index];
  const tourLiveBody =
    tourStop?.kind === "object" && report
      ? tourStop.body === "Moon"
        ? report.moon
        : report.planets.find((planet) => planet.body === tourStop.body)
      : undefined;

  return (
    <div
      data-chrome-hidden={chrome.hidden || undefined}
      className="dark relative h-full overflow-hidden bg-stage-deep text-stage-fg"
    >
      {/* --------------------------------- sân khấu full-size (2026-12-07) */}
      {/* Bầu trời tràn toàn bộ section (trang đặt chiều cao = màn hình
          trừ header dính, cùng mẫu khung Human Atlas); mọi điều khiển
          thành lớp nổi trên trời theo mockup Linh duyệt 2026-12-07:
          cụm công cụ kính mờ ở góc trên-trái, panel nổi trên-phải (thu
          gọn được ở lg), sàn điều khiển thành pill nổi ở đáy. Cụm tối
          (class dark + nền #030817) ở cả hai giao diện sáng/tối của
          trang — phòng tối để ngắm sao. */}
      <div
        data-chrome
        ref={stackRef}
        className={cn(
          "absolute inset-x-2 top-2 z-30 flex flex-col gap-2 sm:inset-x-3 sm:top-3 lg:w-fit lg:max-w-[calc(100%-396px)]",
          /* Chế độ học là chế độ tập trung: cụm công cụ nhường sân
             khấu cho thanh bài học; thoát học là mọi thứ trở lại. */
          learnOpen && "hidden",
        )}
      >
      {/* Thanh công cụ GỌN cho điện thoại (quét mobile 2026-12-08, H2):
          chỉ hiện dưới lg khi thẻ đầy đủ đang thu gọn — nơi quan sát +
          nút giờ (vẫn mở lịch chọn ngày như cũ) + nút mở rộng. Mọi chức
          năng của thẻ đầy đủ còn nguyên, cách đúng một chạm. */}
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-2xl border border-white/10 bg-stage-bar/90 p-1.5 shadow-overlay backdrop-blur-glass-md lg:hidden",
          toolbarOpen && "hidden",
        )}
      >
        <Select
          value={locationId}
          onValueChange={chooseLocation}
        >
          <SelectTrigger
            aria-label={t("locationLabel")}
            className="h-11 min-w-0 flex-1 rounded-full border-white/10 bg-white/5 px-3 text-xs text-stage-fg lg:h-10"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="dark">
            {SKY_LOCATIONS.map((location) => (
              <SelectItem key={location.id} value={location.id}>
                {isEnglish ? location.nameEn : location.name}
              </SelectItem>
            ))}
            {custom && (
              <SelectItem value="custom">{customLocationLabel(custom, isEnglish, t("yourLocation"))}</SelectItem>
            )}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="stage-ghost"
          size="sm"
          aria-label={t("timeLabel")}
          aria-expanded={calendarOpen}
          aria-haspopup="dialog"
          onClick={() => setCalendarOpen((open) => !open)}
          className={cn(
            "shrink-0 gap-1.5 rounded-full border px-3 text-xs font-semibold tabular-nums lg:h-10",
            calendarOpen
              ? "border-stage-accent bg-stage-accent/15 text-white hover:bg-stage-accent/15"
              : "border-stage-accent/50 bg-stage-accent/10 text-white hover:bg-stage-accent/15",
          )}
        >
          {`${String(timeWall.day).padStart(2, "0")}/${String(timeWall.month).padStart(2, "0")}/${timeWall.year} ${String(timeWall.hour).padStart(2, "0")}:${String(timeWall.minute).padStart(2, "0")}`}
        </Button>

        <Button
          type="button"
          variant="stage-ghost"
          size="icon"
          aria-label={t("toolbarExpand")}
          aria-expanded={toolbarOpen}
          onClick={() => setToolbarOpen(true)}
          className="shrink-0 rounded-full text-stage-soft hover:bg-white/10 hover:text-white"
        >
          <SlidersHorizontal className="size-4" aria-hidden />
        </Button>
      </div>

      {/* lg: khung ôm theo nội dung (w-fit) thay vì giãn cố định 740px —
          Linh chụp màn hình 2026-12-08 thấy nửa phải của thẻ trống không.
          Trần max-w giữ nguyên để không chạm panel phải (24rem + lề);
          khoảng đệm flex-1 ở hàng đầu tự xẹp khi khung ôm nội dung. */}
      {/* Thẻ công cụ duy nhất kiểu Linear/Arc: hàng đầu là nơi + nút
          giờ (mở lịch chọn ngày — thay ô datetime-local từ 2026-12-07)
          và menu tràn (•••) chứa Chụp ảnh / Chia sẻ ảnh / Sao chép
          liên kết / Toàn màn hình; hàng thứ hai là bốn mốc preset
          dạng segmented + chip "Ngày bạn sinh"; dưới cùng là hàng
          chip sự kiện. Dưới lg thẻ mở đầu ở trạng thái thu gọn (thanh
          gọn ở trên thay thế) cho tới khi người đọc bấm mở rộng (H2). */}
      <div
        className={cn(
          "rounded-2xl border border-white/10 bg-stage-bar/90 p-2.5 shadow-overlay backdrop-blur-glass-md",
          !toolbarOpen && "max-lg:hidden",
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={locationId}
            onValueChange={chooseLocation}
          >
            <SelectTrigger
              aria-label={t("locationLabel")}
              className="w-44 rounded-full border-white/10 bg-white/5 text-stage-fg"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="dark">
              {SKY_LOCATIONS.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {isEnglish ? location.nameEn : location.name}
                </SelectItem>
              ))}
              {custom && (
                <SelectItem value="custom">{customLocationLabel(custom, isEnglish, t("yourLocation"))}</SelectItem>
              )}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={useMyLocation}
            disabled={locating}
            className="rounded-full text-stage-dim hover:bg-white/10 hover:text-white"
          >
            <LocateFixed className="size-4" />
            {t("useMyLocation")}
          </Button>

          <Button
            type="button"
            variant="stage-ghost"
            aria-label={t("timeLabel")}
            aria-expanded={calendarOpen}
            aria-haspopup="dialog"
            onClick={() => setCalendarOpen((open) => !open)}
            className={cn(
              "min-h-10 gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold tabular-nums lg:h-10",
              calendarOpen
                ? "border-stage-accent bg-stage-accent/15 text-white hover:bg-stage-accent/15"
                : "border-stage-accent/50 bg-stage-accent/10 text-white hover:bg-stage-accent/15",
            )}
          >
            {`${String(timeWall.day).padStart(2, "0")}/${String(timeWall.month).padStart(2, "0")}/${timeWall.year} ${String(timeWall.hour).padStart(2, "0")}:${String(timeWall.minute).padStart(2, "0")}`}
            <ChevronDown aria-hidden className="size-4 opacity-80" />
          </Button>

          <div className="flex-1" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("moreActions")}
                className={cn(
                  "rounded-full text-stage-soft hover:bg-white/10 hover:text-white",
                  capturePulse && "animate-pulse ring-2 ring-stage-accent",
                )}
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="dark w-60 rounded-2xl p-1.5"
            >
              <DropdownMenuItem
                disabled={!captureOk}
                onSelect={() => capture()}
              >
                <Camera className="size-4" />
                {t("capture")}
                <span className="ml-auto text-meta tracking-wide text-muted-foreground">
                  PNG
                </span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!captureOk}
                onSelect={() => void shareCard()}
              >
                <ImageUp className="size-4" />
                {t("shareCard")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void share()}>
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <Link2 className="size-4" />
                )}
                {copied ? t("copied") : t("copyLink")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => toggleFullscreen()}>
                {isFullscreen ? (
                  <Minimize className="size-4" />
                ) : (
                  <Maximize className="size-4" />
                )}
                {isFullscreen ? t("exitFullscreen") : t("fullscreen")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Nút thu gọn thẻ về thanh gọn — chỉ điện thoại; từ lg thẻ
              luôn hiện đầy đủ nên không có nút này. */}
          <button
            type="button"
            aria-label={t("toolbarCollapse")}
            onClick={() => setToolbarOpen(false)}
            className="max-lg:min-h-11 max-lg:min-w-11 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-stage-dim transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <ChevronUp className="size-4" aria-hidden />
          </button>
        </div>

        {/* Hàng thứ hai của thẻ: nhóm mốc giờ + chip "Ngày bạn sinh"
            — Linh yêu cầu tách xuống dòng riêng 2026-12-04 để hàng
            đầu đỡ chật (nút Chia sẻ ở hàng đầu đã bỏ 2026-12-07;
            chia sẻ thiệp vẫn còn trong menu "…" cạnh đó). */}
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          {/* Mờ dần mép phải dưới lg (quét mobile 2026-12-08, M2): hàng
              chip cuộn ngang mà không có dấu hiệu còn nội dung — chip
              cuối "Bình minh mai" bị cắt 14px trông như lỗi cắt chữ.
              Lớp mờ nói "còn nữa, vuốt tiếp" thay cho thanh cuộn đã ẩn. */}
          <div
            role="group"
            aria-label={t("timeLabel")}
            className="flex max-w-full min-w-0 overflow-x-auto rounded-full bg-black/30 p-1 [scrollbar-width:none] max-lg:[mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { key: "now", label: t("now"), active: isNow, disabled: false },
                {
                  key: "sunset",
                  label: t("presetSunset"),
                  active: false,
                  disabled: !engine,
                },
                {
                  key: "midnight",
                  label: t("presetMidnight"),
                  active: false,
                  disabled: false,
                },
                {
                  key: "sunrise",
                  label: t("presetSunrise"),
                  active: false,
                  disabled: !engine,
                },
              ] as const
            ).map((preset) => (
              <Chip
                key={preset.key}
                disabled={preset.disabled}
                onClick={() => applyPreset(preset.key)}
                selected={preset.active}
                className={cn(
                  /* Chip dùng chung `ui/chip` (Medium #4): sàn chạm nay
                     44px dưới lg. Giọng màu riêng của thanh công cụ trời
                     đêm truyền đè qua className: không viền, chưa chọn =
                     slate-200 trong suốt (L14: chỉ chip disabled mới mờ
                     40%), đã chọn = nền stage-selected đặc. */
                  "border-transparent whitespace-nowrap transition-colors hover:border-transparent disabled:opacity-40",
                  preset.active
                    ? "bg-stage-selected text-white shadow"
                    : "bg-transparent text-stage-soft hover:text-white",
                )}
              >
                {preset.label}
              </Chip>
            ))}
          </div>

          {/* "Ngày bạn sinh" đứng NGAY SAU nhóm mốc giờ trong cùng
              hàng thứ hai: nó cũng là một cách chọn thời điểm, chỉ khác
              là ngày cá nhân thay vì mốc trong ngày. Form nhập ngày +
              thẻ kết quả render ngay dưới thẻ công cụ này. */}
          {presetButton(
            "birthday",
            <Cake className="size-3.5" />,
            t("birthdayChip"),
            () => setBirthdayOpen((open) => !open),
          )}

          {/* Chip "Học chòm sao MỚI" ở hàng này đã bỏ theo lệnh Linh
              2026-12-11 (khoanh đỏ trên ảnh) — điểm vào chế độ học
              còn lại là khối "Lộ trình Học chòm sao" trong panel
              "Tối nay sẽ thấy" (visible-panel.tsx). */}
        </div>

      </div>

      {/* Lịch chọn ngày/giờ: mở ngay dưới thẻ công cụ khi bấm nút
          giờ, cùng mẫu với form ngày sinh ở dưới. "Bây giờ" trong
          lịch đi qua đúng applyPreset("now") — trả cả khung về mặc
          định như chip preset — rồi đóng lịch. Chọn ngày cũng đóng
          lịch ngay: chọn xong là để nhìn bầu trời của ngày đó, sửa
          giờ thì mở lại. */}
      {calendarOpen && (
        <SkyCalendar
          tz={tz}
          time={time}
          eventsForMonth={eventsForMonth}
          onPickDay={(year, month, day) => {
            pickCalendarDay(year, month, day);
            setCalendarOpen(false);
          }}
          onPickTime={pickCalendarTime}
          onNow={() => {
            applyPreset("now");
            setCalendarOpen(false);
          }}
        />
      )}

      {/* Form nhập ngày sinh + thẻ kết quả: mở ngay dưới thẻ công cụ,
          sát chip vừa bấm ở trên. Cả hai đều có điều kiện (chỉ hiện khi
          mở form / đã áp dụng) nên bố cục mặc định không đổi. */}
      {birthdayOpen && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-3 shadow-overlay"
          onSubmit={(event) => {
            event.preventDefault();
            applyBirthday();
          }}
        >
          <label className="flex flex-col gap-1 text-xs font-medium">
            {t("birthdayLabel")}
            <Input
              type="date"
              required
              value={birthdayDate}
              onChange={(event) => setBirthdayDate(event.target.value)}
              className="w-44"
            />
          </label>
          <Button type="submit" size="sm">
            {t("birthdayGo")}
          </Button>
        </form>
      )}

      {activeMoment && (
        <div className="rounded-2xl border bg-card p-4 shadow-overlay">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-base font-bold">
              {t("birthdayTitle")}
            </h3>
            <button
              type="button"
              onClick={() => setActiveMoment(null)}
              aria-label={t("momentClose")}
              className="relative after:absolute after:-inset-2.5 after:content-[''] rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t("birthdayBlurb", { date: activeMoment.dateText })}
          </p>
          <p className="mt-2 text-xs font-medium">
            {t("momentViewing", {
              place: observer.label,
              when: formatDateTimeInTz(tz, time, locale),
            })}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("birthdayCaptureHint")}
          </p>
          <p className="mt-3 border-t pt-2 text-meta leading-relaxed text-muted-foreground">
            {t("momentApproxNote")}
          </p>
        </div>
      )}

      {/* Hai dòng readout giờ (nơi · giờ · GMT + "Theo giờ của bạn")
          đã bỏ theo yêu cầu của Linh 2026-12-07 — khối này chỉ còn
          mang các ghi chú phản hồi xuất hiện khi cần: lỗi định vị,
          trạng thái cảm biến la bàn. */}
      {(geoNote || sensorNote || (sensorOn && !sensorNote)) && (
        <p
          className="px-1 text-meta leading-snug text-stage-dim [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]"
          aria-live="polite"
        >
          {geoNote && <span className="mt-0.5 block">{geoNote}</span>}
          {sensorNote && <span className="mt-0.5 block">{sensorNote}</span>}
          {sensorOn && !sensorNote && (
            <span className="mt-0.5 block">{t("sensorHint")}</span>
          )}
        </p>
      )}
      </div>

      {/* ------------------------------------------- khung trời + panel */}
      {/* Khung trời phủ kín sân khấu (absolute inset-0 trong gốc
          relative h-full): trạng thái ngày/chạng vạng/đêm của Mặt Trời
          thể hiện ngay trong khung (lớp khí quyển + chip ban ngày).
          Panel bên phải thành lớp nổi (xem khối panel bên dưới);
          dưới lg panel là bottom sheet cố định như cũ. */}
      <div
        ref={frameRef}
        onPointerMove={wakeHud}
        onPointerDown={(event) => {
          // Người đọc kéo tay thì cảm biến nhường 3 giây, không
          // giành lại hướng nhìn ngay giữa thao tác.
          if (sensorStateRef.current)
            sensorStateRef.current.suspendedUntil =
              performance.now() + 3000;
          // Tour đang tự phát mà người đọc chạm vào CHÍNH khung trời
          // (canvas của engine, id night-sky-starmap) để kéo/zoom/
          // chọn thiên thể: tour nhường quyền ngay — dừng tự phát,
          // chỉ chạy tiếp khi người đọc bấm Chạy tiếp trên thẻ tour.
          // Chạm vào thẻ công cụ/thẻ tour/sàn điều khiển không tính.
          if (
            tourPlaying &&
            (event.target as HTMLElement).closest?.("#night-sky-starmap")
          ) {
            dispatchTour({ type: "grab" });
          }
        }}
        onWheel={(event) => {
          // Zoom bằng bánh xe cũng là giành quyền điều khiển trời.
          if (
            tourPlaying &&
            (event.target as HTMLElement).closest?.("#night-sky-starmap")
          ) {
            dispatchTour({ type: "grab" });
          }
        }}
        className="absolute inset-0 flex scroll-mt-[64px] flex-col overflow-hidden bg-gradient-to-b from-[#0a1030] via-[#060a20] to-[#03040c] shadow-[inset_0_0_120px_rgba(0,0,0,0.55)] lg:scroll-mt-20"
      >
        {/* Vùng trời: mọi lớp phủ (dấu sao chổi, ô toạ độ, thẻ tour…)
            neo theo vùng này — đúng hộp của canvas. Sàn điều khiển
            nay là pill NỔI ở đáy giữa khung theo mockup 2026-12-07
            (trước đó nó nằm ở dải riêng dưới khung theo yêu cầu
            29/10; mẫu full-size Linh duyệt đã đổi lại thành nổi). */}
        <div ref={skyAreaRef} className="relative min-h-0 flex-1">
              <SkyCanvas
                latitude={observer.lat}
                longitude={observer.lon}
                time={time}
                lang={locale}
                onReady={() => setReady(true)}
                onErrorChange={setEngineFailed}
                focusRequest={focusRequest}
                zoomRequest={zoomRequest}
                fovRequest={fovRequest}
                elevationRequest={elevationRequest}
                onAzimuth={setViewAzimuth}
                onFov={(fov) => {
                  viewFovRef.current = fov;
                  setViewFov(fov);
                }}
                onCursor={handleCursor}
                pickCandidates={pickCandidates}
                pickConstellation={pickConstellationAt}
                onPick={handlePick}
                markerTarget={markerTarget}
                onMarkerPos={setMarkerPos}
                selectionTarget={activeSelectionTarget}
                onSelectionPos={setSelectionPos}
                photoMode={!photoFailed}
                photoView={photoView}
                onPhotoReady={() => setPhotoReady(true)}
                onPhotoError={() => {
                  // Ảnh nền không về (hoặc máy không có WebGL): giữ
                  // nền sơ đồ của engine làm dự phòng và ghi cờ lỗi
                  // để dòng ghi công không nhận là đang xem ảnh.
                  setPhotoFailed(true);
                }}
              />

              {/* Lớp màu khí quyển nằm TRÊN canvas: canvas của engine
                  tự tô nền trời đêm đặc (gradient của chính nó) nên đặt
                  lớp màu ở dưới là không thấy gì (vòng 2 của PR #182).
                  Nhưng phủ trên ở độ mờ 0,93 thì nhãn chỉ còn ~7% tương
                  phản — nên cách sửa đúng là GIỚI HẠN độ mờ của lớp ngày
                  (ramp trong sky-format.ts, đỉnh ~0,58) cộng bảng màu
                  đậm, giữ đủ tương phản cho nhãn mà trời vẫn rõ là ngày.
                  Thứ tự: ngày dưới, ấm trên nó. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-scene-veil bg-gradient-to-b from-[#2e6bc2] via-[#5b97d9] to-[#9cc3ea] transition-opacity duration-700"
                style={{ opacity: overlay.day }}
              />
              {/* Lớp ấm nằm trên lớp ngày: ở hoàng hôn lớp ngày đã rút
                  nhanh theo độ cao Mặt Trời, sắc cam phủ lên trên tạo
                  đúng cảm giác chạng vạng thay vì xanh trưa kéo dài. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-scene-veil transition-opacity duration-700"
                style={{
                  opacity: overlay.twilight,
                  // Dải ấm phải nhô lên từ ~55% chiều cao khung: nếu chỉ
                  // đậm ở sát đáy, sàn điều khiển che mất đúng phần cam
                  // nhất và hoàng hôn trông như xanh xám (QA PR #179).
                  background:
                    "linear-gradient(180deg, #101d3d 0%, #2c3d66 45%, #b4552d 78%, #ff8c42 100%)",
                }}
              />

              {!ready && !engineFailed && (
                <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-sm text-stage-dim">
                  <span className="animate-pulse">{t("loading")}</span>
                </p>
              )}

              <Button
                data-chrome
                type="button"
                size="icon"
                variant="secondary"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? t("exitFullscreen") : t("fullscreen")}
                className="absolute top-3 right-3 z-10 bg-white/10 text-white backdrop-blur-glass hover:bg-white/20 max-lg:hidden lg:right-[24rem]"
              >
                {isFullscreen ? (
                  <Minimize className="size-4" />
                ) : (
                  <Maximize className="size-4" />
                )}
              </Button>

              {sensorSupported && (
                <Button
                  data-chrome
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={toggleSensor}
                  aria-label={sensorOn ? t("sensorDisable") : t("sensorEnable")}
                  aria-pressed={sensorOn}
                  className={cn(
                    "absolute right-3 bottom-[13.75rem] z-10 backdrop-blur-glass lg:top-16 lg:right-[24rem] lg:bottom-auto",
                    sensorOn
                      ? "bg-amber-400 text-stage-panel hover:bg-amber-300"
                      : "bg-white/10 text-white hover:bg-white/20",
                  )}
                >
                  <Compass className="size-4" />
                </Button>
              )}

              {/* Cụm thu phóng: cạnh phải, giữa chiều cao khung — góc
                  trên-phải đã có nút toàn màn hình, dưới-phải có đồng hồ.
                  Số giữa là góc nhìn hiện tại (độ), engine kẹp [1, 60]
                  nên hai đầu mút thì nút tương ứng mờ đi. Nút 40px (sàn
                  mục tiêu chạm của site, quét mobile 2026-12-09, H-1);
                  đệm thanh co lại một nấc để thanh không phình. */}
              {ready && viewFov !== null && (
                <div
                  data-chrome
                  role="group"
                  aria-label={t("zoomLabel")}
                  className="absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-white/15 bg-black/45 px-1 py-1.5 text-white shadow-lg backdrop-blur-glass-md lg:right-[24rem]"
                >
                  <button
                    type="button"
                    onClick={() => requestZoom(1.4)}
                    disabled={Math.round(viewFov) <= 1}
                    aria-label={t("zoomIn")}
                    title={t("zoomIn")}
                    className="max-lg:min-h-11 max-lg:min-w-11 inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <Plus className="size-4" />
                  </button>
                  <span className="text-meta leading-none font-semibold tabular-nums">
                    {Math.round(viewFov)}°
                  </span>
                  <button
                    type="button"
                    onClick={() => requestZoom(1 / 1.4)}
                    disabled={Math.round(viewFov) >= 60}
                    aria-label={t("zoomOut")}
                    title={t("zoomOut")}
                    className="max-lg:min-h-11 max-lg:min-w-11 inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <Minus className="size-4" />
                  </button>
                </div>
              )}

              {/* HUD: la bàn (góc phương vị tâm khung, đọc từ chính thể
                  hiện của engine) + đồng hồ giờ tường. Cả hai tự mờ sau 3
                  giây không di chuột trên khung (wakeHud). */}
              {viewAzimuth !== null && (
                <div
                  data-chrome
                  aria-hidden
                  className={cn(
                    cn(
                      "pointer-events-none absolute bottom-[11.75rem] left-3 z-10 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white tabular-nums backdrop-blur-glass-sm transition-opacity duration-500 lg:bottom-14",
                      report?.sun.state === "day" ? "bg-black/60" : "bg-black/35",
                    ),
                    hudDimmed && "opacity-40",
                  )}
                >
                  {isEnglish
                    ? compassFor(viewAzimuth).en
                    : compassFor(viewAzimuth).vi}{" "}
                  · {Math.round(viewAzimuth)}°
                </div>
              )}
              {/* Ô đọc toạ độ BÁM THEO con trỏ (trước đây cố định dưới
                  HUD la bàn; Linh đổi theo mẫu TheSkyLive 2026-10-29: toạ
                  độ hiện ngay chỗ trỏ). Nội dung và vị trí đều do
                  handleCursor ghi thẳng vào DOM (placeCursorBox lo phần
                  lật mép); ở đây chỉ dựng khung rỗng đang ẩn. Nằm trong
                  phần tử toàn màn hình nên vào toàn màn hình vẫn đi theo,
                  như sàn. */}
              <div
                ref={cursorBoxRef}
                aria-hidden
                className={cn(
                  "pointer-events-none absolute top-0 left-0 z-30 max-w-[calc(100%-1.5rem)] rounded-2xl border border-white/15 px-3 py-1.5 text-white opacity-0 backdrop-blur-glass-sm transition-opacity duration-300",
                  report?.sun.state === "day" ? "bg-black/65" : "bg-black/35",
                )}
              >
                <div ref={cursorMainRef} className="text-xs font-medium tabular-nums" />
                <div ref={cursorSubRef} className="text-meta text-white/70 tabular-nums" />
              </div>
              {/* Dấu sao chổi Halley: SkyCanvas chiếu bằng phép chiếu
                  của chính engine theo nhịp thăm dò, đuôi hướng ra xa
                  Mặt Trời. Chỉ hiện khi sao chổi ở trên chân trời và
                  điểm chiếu nằm trong khung. */}
              {markerPos &&
                comet &&
                comet.altitudeDeg > 0 &&
                markerPos.xPct >= -2 &&
                markerPos.xPct <= 102 &&
                markerPos.yPct >= -2 &&
                markerPos.yPct <= 102 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute z-30"
                    style={{
                      left: `${markerPos.xPct}%`,
                      top: `${markerPos.yPct}%`,
                    }}
                  >
                    <div className="relative -translate-x-1/2 -translate-y-1/2">
                      <div
                        className="absolute top-1/2 left-1/2 h-[3px] w-10 origin-left rounded-full bg-gradient-to-r from-cyan-100/80 to-transparent"
                        style={{
                          transform: `translateY(-50%) rotate(${markerPos.tailAngleDeg}deg)`,
                        }}
                      />
                      <div className="absolute top-1/2 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-50 shadow-[0_0_10px_3px_rgba(165,243,252,0.75)]" />
                      <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-meta font-medium whitespace-nowrap text-white">
                        {isEnglish ? "Comet Halley" : "Sao chổi Halley"}
                      </span>
                    </div>
                  </div>
                )}
              {/* Vòng ngắm của thiên thể đang chọn: SkyCanvas chiếu
                  bằng phép chiếu của engine theo nhịp thăm dò (kênh
                  riêng với dấu sao chổi). Chỉ hiện khi thiên thể ở
                  trên chân trời và điểm chiếu nằm trong khung; chòm
                  sao không có vòng ngắm — tâm chòm không phải một
                  điểm sáng. */}
              {selectionPos &&
                (selectedShower ||
                  (selected && selected.type !== "constellation")) &&
                activeSelectionTarget &&
                activeSelectionTarget.altDeg > 0 &&
                selectionPos.xPct >= -2 &&
                selectionPos.xPct <= 102 &&
                selectionPos.yPct >= -2 &&
                selectionPos.yPct <= 102 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute z-30"
                    style={{
                      left: `${selectionPos.xPct}%`,
                      top: `${selectionPos.yPct}%`,
                    }}
                  >
                    <div className="relative -translate-x-1/2 -translate-y-1/2">
                      <span className="absolute top-1/2 left-1/2 size-12 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border border-stage-accent/40" />
                      <span className="absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-stage-accent/90" />
                      <span className="absolute top-1/2 h-0.5 w-1.5 -translate-y-1/2 rounded bg-stage-accent/90" style={{ left: "calc(50% - 26px)" }} />
                      <span className="absolute top-1/2 h-0.5 w-1.5 -translate-y-1/2 rounded bg-stage-accent/90" style={{ left: "calc(50% + 20px)" }} />
                      <span className="absolute left-1/2 h-1.5 w-0.5 -translate-x-1/2 rounded bg-stage-accent/90" style={{ top: "calc(50% - 26px)" }} />
                      <span className="absolute left-1/2 h-1.5 w-0.5 -translate-x-1/2 rounded bg-stage-accent/90" style={{ top: "calc(50% + 20px)" }} />
                    </div>
                  </div>
                )}
              {/* Thẻ thông tin rút gọn nổi trên bản đồ đã bị Linh bỏ
                  (2026-12-04): thông tin thiên thể chỉ còn ở panel chi
                  tiết trong cột bên; vòng ngắm ở trên vẫn đánh dấu vị
                  trí thiên thể đang chọn trên khung trời. */}
              {belowTarget && (
                <button
                  data-chrome
                  type="button"
                  disabled={!belowTarget.riseJump}
                  onClick={() => {
                    if (!belowTarget.riseJump) return;
                    setPlaying(false);
                    setTime(belowTarget.riseJump);
                  }}
                  className="max-lg:min-h-11 absolute bottom-[10.5rem] left-1/2 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs whitespace-nowrap text-white backdrop-blur-glass-sm transition-colors enabled:hover:bg-black/80 lg:bottom-20"
                >
                  <ArrowDown className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">
                    {t("belowHorizonChip", {
                      name: belowTarget.name,
                      deg: belowTarget.deg,
                      compass: belowTarget.compass,
                    })}
                    {belowTarget.riseJump && belowTarget.rise && (
                      <>
                        {" · "}
                        <span className="font-medium underline underline-offset-2">
                          {t("belowHorizonJump", {
                            time: fmtEventTime(
                              tz,
                              belowTarget.rise,
                              locale,
                              time,
                            ),
                          })}
                        </span>
                      </>
                    )}
                  </span>
                </button>
              )}
              <div
                data-chrome
                aria-hidden
                className={cn(
                  "pointer-events-none absolute right-3 bottom-[9.5rem] z-10 text-right transition-opacity duration-500 lg:bottom-3",
                  hudDimmed && "opacity-40",
                )}
              >
                <div className="font-display text-3xl font-bold text-white tabular-nums [text-shadow:0_1px_10px_rgba(0,0,0,0.85)]">
                  {formatTimeInTz(tz, time, locale)}
                </div>
                <div className="text-xs text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
                  {fmtDayMonth(tz, time, locale)}
                </div>
              </div>

              {/* Trạng thái/ghi công ảnh nền (CC BY 4.0 bắt buộc ghi
                  nguồn, luôn hiện khi ảnh hiện). Desktop: góc dưới-trái
                  khung trời như cũ. Điện thoại: KHÔNG nổi giữa trời nữa
                  — Linh chụp 2026-12-12 thấy dòng ghi công lơ lửng trên
                  sheet ở bottom 9.5rem; bản mobile nằm trong hàng tiêu
                  đề của sheet (xem nút tay cầm bên dưới), còn ở đây chỉ
                  còn bản toàn màn hình, sát trên sàn điều khiển, vì lúc
                  đó sheet biến mất. */}
              {photoLoading && (
                <SourceNote
                  variant="overlay"
                  className={cn(
                    "absolute left-3 z-10 animate-pulse",
                    isFullscreen
                      ? "bottom-[4.75rem]"
                      : "hidden lg:block lg:bottom-3",
                  )}
                >
                  {t("photoLoading")}
                </SourceNote>
              )}
              {photoActive && (
                <>
                  <SourceNote
                    variant="overlay"
                    className="absolute bottom-3 left-3 z-10 hidden lg:block"
                  >
                    {t("photoCredit")}
                  </SourceNote>
                  {isFullscreen && (
                    <SourceNote
                      variant="overlay"
                      className="absolute bottom-[4.75rem] left-3 z-10 lg:hidden"
                    >
                      {t("photoCreditShort")}
                    </SourceNote>
                  )}
                </>
              )}

              {/* Thẻ đề nghị nhảy hoàng hôn khi trời chưa đủ tối cho tour. */}
              {tourNotice && !tour && (
                <div data-chrome className="absolute bottom-[10.5rem] left-3 z-20 w-[calc(100%-1.5rem)] max-w-xs rounded-2xl border border-white/15 bg-black/60 p-4 text-white backdrop-blur-glass-md lg:bottom-20">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm leading-relaxed">
                      {t("tourNeedsSunset")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTourNotice(false)}
                      aria-label={t("tourEnd")}
                      className="relative after:absolute after:-inset-2.5 after:content-[''] rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="mt-3"
                    onClick={() => {
                      setTourPendingSunset(true);
                      applyPreset("sunset");
                    }}
                  >
                    <Sunset className="size-4" />
                    {t("tourJumpSunset")}
                  </Button>
                </div>
              )}

              {/* Thẻ tour điện ảnh (PR-D): tên + fact của điểm dừng
                  hiện tại trình bày lớn, thanh tiến độ theo thời
                  lượng điểm dừng, đồng hồ tự lướt do máy phát ở
                  `tour-player.ts` điều khiển. Đếm điểm dừng theo
                  THIÊN THỂ như panel "Tối nay" — điểm mở đầu ghi
                  nhãn riêng, không tính vào số điểm dừng. */}
              {tour && tourStop && (
                <div data-chrome className="absolute bottom-[10.5rem] left-3 z-20 max-h-[45%] w-[calc(100%-1.5rem)] max-w-sm overflow-y-auto rounded-2xl border border-white/15 bg-black/60 p-4 text-white backdrop-blur-glass-md lg:bottom-20">
                  {(() => {
                    const objectCount = tour.stops.length - 1;
                    const playback = tour.playback;
                    const isDone = playback.phase === "done";
                    const remain = remainingMs(playback, currentTourDwells);
                    const remainLabel =
                      remain >= 90_000
                        ? t("tourRemainingMin", {
                            minutes: Math.round(remain / 60_000),
                          })
                        : t("tourRemainingSec", {
                            seconds: Math.max(1, Math.round(remain / 1000)),
                          });
                    return (
                      <>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-label font-medium tracking-wide text-white/70 uppercase">
                            {isDone
                              ? t("tourStart")
                              : tourStop.kind === "intro"
                                ? t("tourIntroStep", { count: objectCount })
                                : t("tourStopOf", {
                                    k: playback.index,
                                    n: objectCount,
                                  })}
                          </span>
                          <span className="flex items-center gap-2">
                            {!isDone && (
                              <span className="text-meta font-medium text-white/70 tabular-nums">
                                {remainLabel}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={endTour}
                              aria-label={t("tourEnd")}
                              className="relative after:absolute after:-inset-2.5 after:content-[''] rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                            >
                              <X className="size-4" aria-hidden />
                            </button>
                          </span>
                        </div>

                        {isDone ? (
                          <div className="mt-2">
                            <h3 className="font-display text-xl font-bold">
                              {t("tourDoneTitle")}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-white/85">
                              {t("tourDoneBody", { count: objectCount })}
                            </p>
                          </div>
                        ) : tourStop.kind === "intro" ? (
                          <div className="mt-2">
                            <h3 className="font-display text-xl font-bold">
                              {t("tourIntroTitle")}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-white/85">
                              {t("tourIntroBody")}
                            </p>
                          </div>
                        ) : (
                          <div className="mt-2">
                            <h3 className="font-display text-xl font-bold">
                              {(() => {
                                const entry = findCatalogEntry(
                                  tourStop.body.toLowerCase(),
                                );
                                return entry
                                  ? isEnglish
                                    ? entry.nameEn
                                    : entry.nameVi
                                  : tourStop.body;
                              })()}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-white/85">
                              {(() => {
                                const entry = findCatalogEntry(
                                  tourStop.body.toLowerCase(),
                                );
                                return entry
                                  ? isEnglish
                                    ? entry.factEn
                                    : entry.factVi
                                  : "";
                              })()}
                            </p>
                            {tourLiveBody && (
                              <p className="mt-2 text-xs font-medium text-white/70">
                                {t("tourLiveLine", {
                                  alt: fmtDegrees(tourLiveBody.altitudeDeg),
                                  dir: isEnglish
                                    ? tourLiveBody.compassEn
                                    : tourLiveBody.compassVi,
                                })}
                              </p>
                            )}
                          </div>
                        )}

                        {playback.phase === "paused" && (
                          <p className="mt-2 text-xs leading-relaxed text-amber-100/85">
                            {t("tourPausedNote")}
                          </p>
                        )}

                        <div
                          className="mt-3 h-1 overflow-hidden rounded-full bg-white/15"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.round(
                            stopFraction(playback, currentTourDwells) * 100,
                          )}
                        >
                          <div
                            className="h-full rounded-full bg-amber-300 transition-[width] duration-150 ease-linear"
                            style={{
                              width: `${Math.round(stopFraction(playback, currentTourDwells) * 100)}%`,
                            }}
                          />
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={playback.index === 0 && !isDone}
                            onClick={() => dispatchTour({ type: "prev" })}
                          >
                            {t("tourPrev")}
                          </Button>
                          {isDone ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  dispatchTour({
                                    type: "restart",
                                    auto: tourAutoPlayAllowed(),
                                  })
                                }
                              >
                                <RotateCcw className="size-4" />
                                {t("tourRestart")}
                              </Button>
                              <Button type="button" size="sm" onClick={endTour}>
                                {t("tourEnd")}
                              </Button>
                            </>
                          ) : (
                            <>
                              {playback.phase === "playing" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    dispatchTour({ type: "pause" })
                                  }
                                >
                                  <Pause className="size-4" />
                                  {t("tourPause")}
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    dispatchTour({ type: "resume" })
                                  }
                                >
                                  <Play className="size-4" />
                                  {t("tourResume")}
                                </Button>
                              )}
                              {playback.index >= tour.stops.length - 1 ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() =>
                                    dispatchTour({ type: "next" })
                                  }
                                >
                                  {t("tourFinish")}
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={() =>
                                    dispatchTour({ type: "next" })
                                  }
                                >
                                  {t("tourNext")}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Viên gợi ý lần đầu (Top 10, mục 9): nổi trong vùng
                  trời; vị trí theo breakpoint do SkyHints tự lo
                  (desktop trên sàn, điện thoại dưới thanh công cụ). */}
              {activeHint && (
                <SkyHints
                  hint={activeHint}
                  stepIndex={skyHints.stepIndex}
                  onNext={() => fireHint("next")}
                  onDismiss={() => fireHint("dismiss")}
                />
              )}

              {/* Lớp phủ chế độ "Học chòm sao" (PR-G): chiếm trọn
                  vùng trời, nằm trên canvas/thẻ tour/hud nhưng dưới
                  cột panel. Thoát chế độ là lớp phủ biến mất và bầu
                  trời ảnh thật trở lại nguyên trạng — engine và
                  trạng thái chọn thiên thể không hề bị đụng vào. */}
              {learnOpen && (
                <div className="absolute inset-0 z-30">
                  {learnLesson && learnProjected ? (
                    <LearnSky
                      projected={learnProjected}
                      label={learnLesson.constellationIds
                        .map((constId) => {
                          const entry = findCatalogEntry(constId);
                          return entry
                            ? `${isEnglish ? entry.nameVi : entry.nameEn} · ${isEnglish ? entry.nameEn : entry.nameVi}`
                            : constId;
                        })
                        .join("  ·  ")}
                      drawBeat={learnView === "lesson" && learnBeat === 1}
                      replayKey={drawReplay}
                      anchorHips={stageAnchorHips}
                      anchorLabels={
                        learnView === "lesson" && learnBeat === BEAT_ANCHORS
                          ? learnAnchorLabels
                          : new Map()
                      }
                      taskActive={
                        learnView === "lesson" && learnBeat === BEAT_CHECK
                      }
                      foundHips={taskFound}
                      wrongHip={taskWrongHip}
                      onTapStar={tapLearnStar}
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="absolute inset-0"
                      style={{
                        background:
                          "radial-gradient(90% 90% at 60% 20%, #0A1430 0%, var(--stage-ink-deep) 60%, #02040C 100%)",
                      }}
                    />
                  )}

                  {/* Thanh bài học trên cùng (mockup đã duyệt): tên
                      chế độ + vị trí bài + nút thoát luôn nhìn thấy. */}
                  <div data-chrome className="absolute top-3 left-1/2 z-10 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-stage-violet/40 bg-stage-bar/92 py-1.5 pr-1.5 pl-4 text-panel whitespace-nowrap shadow-floating backdrop-blur-glass-md">
                    <GraduationCap
                      className="size-4 shrink-0 text-stage-violet"
                      aria-hidden
                    />
                    <b className="text-stage-violet-fg">{t("learnBarTitle")}</b>
                    <span className="truncate text-stage-faint">
                      {learnView === "lesson" && learnLesson
                        ? `${
                            learnLesson.number !== null
                              ? t("learnLessonOf", {
                                  n: learnLesson.number,
                                  total: 12,
                                })
                              : t("learnIntroLesson")
                          } · ${isEnglish ? learnLesson.clusterEn : learnLesson.clusterVi}`
                        : t("learnProgress", {
                            done: learnPath.done,
                            total: learnPath.total,
                          })}
                    </span>
                    <HideUiButton onHide={chrome.hide} iconOnly />
                    <button
                      type="button"
                      onClick={exitLearn}
                      aria-label={t("learnExit")}
                      className="max-lg:min-h-11 max-lg:min-w-11 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-stage-soft transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>

                  {/* Nhiệm vụ chạm nổi giữa đáy sân khấu — chỉ máy
                      tính; trên điện thoại nhiệm vụ nằm trong sheet
                      bài học để không chồng lên nhau. */}
                  {learnView === "lesson" &&
                    learnBeat === BEAT_CHECK &&
                    learnLesson &&
                    learnLesson.tasks[taskFound.length] && (
                      <div data-chrome className="absolute bottom-5 left-1/2 z-10 hidden w-max max-w-[min(620px,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-stage-violet/45 bg-stage-ink/85 px-4 py-2.5 text-center shadow-floating backdrop-blur-glass-md lg:block">
                        <span className="block text-label font-bold tracking-[0.09em] text-stage-faint uppercase">
                          {t("learnBeatCheck")}
                        </span>
                        <span className="text-panel text-stage-fg">
                          {isEnglish
                            ? learnLesson.tasks[taskFound.length].promptEn
                            : learnLesson.tasks[taskFound.length].promptVi}
                        </span>
                      </div>
                    )}

                  {learnView === "lesson" && !learnProjected && (
                    <p className="absolute inset-0 z-10 flex items-center justify-center text-sm text-stage-dim">
                      <span className="animate-pulse">
                        {t("learnStageLoading")}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Nút mắt khôi phục chrome (mẫu ẩn giao diện
                  2026-12-14): nằm TRONG vùng trời — tức trong phần
                  tử toàn màn hình — để ẩn giao diện ở toàn màn hình
                  vẫn còn đường quay lại nhìn thấy được. */}
              {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
            </div>

        {/* Sàn điều khiển TRONG KHUNG TRỜI: từ đợt Medium #2 phần 3
            (kiểm toán 2026-12-09, C-3/§13.5) sàn KHÔNG còn là lớp nổi
            riêng lơ lửng trên nấc peek ở điện thoại nữa — điều khiển
            thời gian đã gộp vào chính nấc peek của bottom sheet (xem
            khối sheet bên dưới). Bản trong khung này chỉ còn hai vai:
            (1) desktop ≥lg — panel là cột nổi riêng ở bên phải, sàn
            vẫn là pill nổi ở đáy giữa khung như mockup 2026-12-07;
            (2) TOÀN MÀN HÌNH ở mọi bề rộng — sheet nằm ngoài phần tử
            toàn màn hình nên biến mất hẳn, sàn trong khung là điều
            khiển thời gian duy nhất còn lại (đúng lý do tồn tại gốc
            của SkyDeck). Lớp bọc không bắt sự kiện, chỉ pill bên
            trong bắt. */}
        <div
          data-chrome
          className={cn(
            "pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3",
            isFullscreen
              ? "bottom-3"
              : "bottom-[4.75rem] max-lg:hidden lg:bottom-3",
            /* Chế độ học: sàn thời gian nhường đáy sân khấu cho
               nhiệm vụ chạm và sheet bài học. */
            learnOpen && "hidden",
          )}
        >
          <div className="pointer-events-auto w-full max-w-[620px]">
            <SkyDeck
              tz={tz}
              time={time}
              sliderMinutes={sliderMinutes}
              onSeekMinutes={seekMinutes}
              playing={playing}
              onTogglePlay={togglePlay}
              onStep={stepMinutes}
              speed={speed}
              onSpeedChange={setSpeed}
              isFullscreen={isFullscreen}
              onExitFullscreen={toggleFullscreen}
              onHideUi={chrome.hide}
            />
          </div>
        </div>
      </div>

        {/* Panel: trên lg là cột NỔI ở góc trên-phải khung trời, cuộn
            độc lập và thu gọn được (nút tab ở mép trái panel; đóng rồi
            thì có nút mở lại ở đúng góc đó). Dưới lg nó thành bottom
            sheet dính đáy màn hình: người dùng kéo/chạm tay cầm chỉ
            chuyển giữa HAI nấc peek / expanded (Medium #2 phần 3,
            §13.5); nấc full ~88dvh chỉ do chương trình đặt cho nội
            dung đọc dài (sổ tay chòm sao). Nấc peek nay CHỨA LUÔN sàn
            điều khiển thời gian (SkyDeck ngay dưới tay cầm) — một lớp
            đáy duy nhất thay cho peek + sàn nổi chồng nhau trước đây.
            Sheet nằm NGOÀI phần tử toàn màn hình nên khi xem toàn màn
            hình nó biến mất hẳn — điều khiển lúc đó là sàn điều khiển
            trong khung. */}
        <div
          data-chrome
          className={cn(
            "lg:absolute lg:top-3 lg:right-3 lg:z-30 lg:flex lg:w-[360px] lg:max-h-[calc(100%-1.5rem)] lg:flex-col",
            !panelOpen && "lg:hidden",
            "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:flex max-lg:flex-col",
            "max-lg:rounded-t-3xl max-lg:border-t max-lg:bg-background max-lg:shadow-[0_-12px_40px_rgba(0,0,0,0.4)]",
            "max-lg:transition-[height] max-lg:duration-300",
            /* Peek: tay cầm + tiêu đề (~46px) + hàng sàn thời gian
               (~58px) + đệm ≈ 7,25rem — CAO hơn peek cũ 4,25rem vì
               mang thêm sàn, nhưng TỔNG chrome đáy giảm: trước đây là
               hai lớp chồng (peek 68px + khe 8px + sàn nổi ~58px, mép
               trên ở ~134px), nay một lớp sheet duy nhất 116px. Chế
               độ học không đặt sàn trong peek (nhường cho bài học)
               nên peek khi học giữ chiều cao cũ 4,25rem. */
            sheetSnap === "peek" &&
              (learnOpen ? "max-lg:h-[4.25rem]" : "max-lg:h-[7.25rem]"),
            sheetSnap === "expanded" && "max-lg:h-[min(55dvh,20rem)]",
            sheetSnap === "full" && "max-lg:h-[min(88dvh,24rem)]",
          )}
        >
          {/* Tab thu gọn panel — chỉ lg (mobile có tay cầm sheet).
              Panel gốc không tràn nên tab lồi ra mép trái không bị cắt. */}
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label={t("panelCollapse")}
            className="absolute top-5 -left-3 z-10 hidden size-7 place-items-center rounded-full border border-white/15 bg-stage-bar text-stage-dim shadow-lg transition-colors hover:text-white lg:grid"
          >
            <PanelRightClose className="size-4" aria-hidden />
          </button>

          <button
            type="button"
            aria-label={t("sheetToggle")}
            aria-expanded={sheetSnap !== "peek"}
            className="touch-none select-none lg:hidden"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              sheetDragRef.current = {
                startY: event.clientY,
                dragged: false,
              };
            }}
            onPointerMove={(event) => {
              const drag = sheetDragRef.current;
              if (!drag) return;
              const dy = event.clientY - drag.startY;
              if (dy < -48 || dy > 48) {
                drag.startY = event.clientY;
                drag.dragged = true;
                setSheetSnap((snap) => {
                  // Kéo chỉ đi trong HAI nấc người dùng
                  // (USER_SHEET_ORDER): từ `full` — trạng thái nội
                  // dung, không phải nấc kéo — kéo xuống về expanded,
                  // kéo lên giữ nguyên; full không bao giờ là ĐÍCH
                  // của một cú kéo.
                  if (snap === "full") return dy < 0 ? "full" : "expanded";
                  const idx = USER_SHEET_ORDER.indexOf(snap);
                  const next =
                    dy < 0
                      ? Math.min(USER_SHEET_ORDER.length - 1, idx + 1)
                      : Math.max(0, idx - 1);
                  return USER_SHEET_ORDER[next];
                });
              }
            }}
            onPointerUp={() => {
              // Nhả tay sau một cú kéo: click đi kèm không được luân
              // phiên nấc thêm lần nữa.
              if (sheetDragRef.current) {
                sheetDragRef.current.keepClick = sheetDragRef.current.dragged;
              }
            }}
            onClick={() => {
              if (sheetDragRef.current?.keepClick) {
                sheetDragRef.current = null;
                return;
              }
              sheetDragRef.current = null;
              setSheetSnap((snap) =>
                // Chạm chỉ luân phiên hai nấc người dùng peek ↔
                // expanded; đang ở full (trạng thái nội dung) thì
                // một chạm đưa về expanded — full không nằm trong
                // chu trình chạm.
                snap === "full"
                  ? "expanded"
                  : USER_SHEET_ORDER[
                      (USER_SHEET_ORDER.indexOf(snap) + 1) %
                        USER_SHEET_ORDER.length
                    ],
              );
            }}
          >
            <span className="mx-auto mt-2 block h-1.5 w-10 rounded-full bg-muted-foreground/40" />
            {/* Hàng tiêu đề sheet: trái là tiêu đề panel, phải là ghi
                công ảnh nền bản rút gọn — luôn hiện ở mọi nấc sheet,
                không còn nổi giữa trời trên điện thoại (Linh,
                2026-12-12). Toàn màn hình sheet biến mất nên bản ghi
                công trong khung trời đảm nhiệm lúc đó. */}
            <span className="flex items-baseline gap-3 px-4 pt-1.5 pb-2.5">
              <span className="min-w-0 flex-1 truncate text-left text-xs font-medium text-muted-foreground">
                {learnOpen
                  ? t("learnTitle")
                  : selected
                    ? isEnglish
                      ? selected.nameEn
                      : selected.nameVi
                    : selectedShower
                      ? isEnglish
                        ? selectedShower.shower.nameEn
                        : selectedShower.shower.nameVi
                      : t("visibleNow")}
              </span>
              {(photoActive || photoLoading) && (
                <span className="shrink-0 text-meta whitespace-nowrap text-muted-foreground">
                  {photoActive ? t("photoCreditShort") : t("photoLoading")}
                </span>
              )}
            </span>
          </button>

          {/* Sàn thời gian GỘP TRONG PEEK (Medium #2 phần 3, C-3/§13.5):
              đúng component SkyDeck và đúng bộ handler của sàn trong
              khung — logic thời gian không viết lại bản thứ hai. Chỉ
              hiện ở nấc peek, dưới lg, ngoài chế độ học: sheet mở lên
              expanded/full thì sàn rút đi nhường chỗ cho nội dung panel
              (như trước đây sheet mở lên là che mất sàn nổi); desktop
              và toàn màn hình dùng bản sàn trong khung trời. Hàng này
              nằm NGOÀI vùng cuộn bên dưới nên ở peek nó luôn cố định
              ngay dưới tay cầm. */}
          {!learnOpen && sheetSnap === "peek" && (
            <div className="shrink-0 px-3 pb-2 lg:hidden">
              <SkyDeck
                tz={tz}
                time={time}
                sliderMinutes={sliderMinutes}
                onSeekMinutes={seekMinutes}
                playing={playing}
                onTogglePlay={togglePlay}
                onStep={stepMinutes}
                speed={speed}
                onSpeedChange={setSpeed}
                isFullscreen={isFullscreen}
                onExitFullscreen={toggleFullscreen}
              onHideUi={chrome.hide}
              />
            </div>
          )}

          <div className="max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:px-3 max-lg:pb-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1 lg:[scrollbar-width:thin]">
            {/* Thứ tự cột panel: 1) Tối nay sẽ thấy (hoặc panel
                thiên thể đang chọn) → 2) Tìm thiên thể → 3) Sự kiện
                thiên văn. (Danh sách hành tinh + bản tin AI đã bỏ
                2026-12-04 theo yêu cầu của Linh.) */}
            <div>
              {learnOpen ? (
                <LearnPanel
                  view={learnView}
                  progress={learnProgress}
                  projectedByConst={projectedByConst}
                  tonightBandByLesson={tonightBandByLesson}
                  lesson={learnLesson}
                  beat={learnBeat}
                  lessonTonight={learnLessonTonight}
                  tz={tz}
                  viewedTime={time}
                  taskFound={taskFound}
                  taskWrongCount={taskWrongCount}
                  taskHintShown={taskHintShown}
                  taskRevealed={taskRevealed}
                  notebookConstId={learnNotebookConst}
                  onExitLearn={exitLearn}
                  onOpenList={() => {
                    setLearnView("list");
                    // Rời sổ tay (nơi chương trình đã đặt full để đọc)
                    // thì sheet về lại nấc người dùng expanded.
                    setSheetSnap((snap) =>
                      snap === "full" ? "expanded" : snap,
                    );
                  }}
                  onOpenNotebook={() => {
                    setLearnView("notebook");
                    // Sổ tay là nội dung ĐỌC dài và không cần nhìn
                    // trời cùng lúc (hình chòm nằm ngay trong panel):
                    // đây là chỗ duy nhất chương trình tự đặt nấc
                    // full ~88dvh — trạng thái nội dung theo §13.5,
                    // người dùng không kéo/chạm tới được.
                    setSheetSnap("full");
                  }}
                  onOpenNotebookConst={(constId) => {
                    setLearnNotebookConst(constId);
                    setLearnView("notebookDetail");
                    // Như onOpenNotebook: chi tiết sổ tay là đọc dài.
                    setSheetSnap("full");
                    // Sân khấu hiện hình của chính chòm đang xem lại.
                    const owner = LEARN_LESSONS.find((lesson) =>
                      lesson.constellationIds.includes(constId),
                    );
                    if (owner) setLearnLessonId(owner.id);
                    setAnchorFocusHip(null);
                  }}
                  onStartLesson={(lessonId, beat) => {
                    // Vào bài học là phải nhìn trời trở lại: nếu sheet
                    // đang ở full (từ sổ tay) thì hạ về expanded.
                    setSheetSnap((snap) =>
                      snap === "full" ? "expanded" : snap,
                    );
                    startLesson(lessonId, beat ?? 0);
                  }}
                  onBeatChange={changeLearnBeat}
                  onReplayDraw={() => setDrawReplay((key) => key + 1)}
                  onAnchorFocus={setAnchorFocusHip}
                  onShowHint={() => setTaskHintShown(true)}
                  onRevealAnswer={() => setTaskRevealed(true)}
                  onCompleteLesson={completeCurrentLesson}
                  onWatchTonight={watchLearnedTonight}
                />
              ) : selected ? (
                <ObjectPanel
                  entry={selected}
                  isFavorite={favoriteIds?.has(selected.id) ?? false}
                  onToggleFavorite={() => void toggleFavorite(selected)}
                  data={selectedData}
                  moon={selected.type === "moon" ? (report?.moon ?? null) : null}
                  tz={tz}
                  viewedTime={time}
                  onBack={() => setSelected(null)}
                />
              ) : selectedShower ? (
                <ShowerPanel
                  activity={selectedShower}
                  data={selectedShowerData}
                  onBack={() => setSelectedShower(null)}
                />
              ) : (
                <VisiblePanel
                  report={eveningReport ?? report}
                  isNow={isNow}
                  tonightMode={tonightMode}
                  dayNote={dayNote}
                  onStartTour={startTour}
                  feed={tonightFeed}
                  tz={tz}
                  viewedTime={time}
                  onSelectEntry={selectObject}
                  learnPath={learnPath}
                  onOpenLearn={openLearn}
                />
              )}
            </div>

            {favoriteIds && favoriteIds.size > 0 && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-stage-bar p-4">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Star className="size-4 fill-amber-400 text-amber-400" />
                  {t("favoritesTitle")}
                </h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[...favoriteIds].map((id) => {
                    const entry = findCatalogEntry(id);
                    if (!entry) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectObject(entry)}
                        className="max-lg:min-h-11 rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-accent"
                      >
                        {isEnglish ? entry.nameEn : entry.nameVi}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        </div>

      {/* Nút mở lại panel khi đã thu gọn — chỉ lg, đúng góc
          trên-phải panel vừa rời đi. */}
      {!panelOpen && (
        <button
          data-chrome
          type="button"
          onClick={() => setPanelOpen(true)}
          aria-label={t("panelExpand")}
          className="absolute top-3 right-3 z-30 hidden size-10 place-items-center rounded-full border border-white/15 bg-stage-bar/90 text-stage-soft shadow-xl backdrop-blur-glass-md transition-colors hover:text-white lg:grid"
        >
          <PanelRightOpen className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}
