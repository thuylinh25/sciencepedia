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
  Bell,
  BellRing,
  CalendarDays,
  Camera,
  Check,
  ChevronRight,
  Compass,
  Flame,
  History,
  ImageUp,
  Link2,
  LocateFixed,
  Maximize,
  Minimize,
  Minus,
  Moon,
  MoreHorizontal,
  Newspaper,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Star,
  Sun,
  Sunrise,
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
  bodyMagnitudeDistance,
  compassFor,
  equatorialAltAz,
  loadAstronomy,
  nextSunrise,
  nextSunset,
  singleBodyReport,
  skyReport,
  starReport,
  type RawAstronomy,
  type SkyReport,
} from "@/lib/night-sky/astro";
import {
  browserTimeZone,
  dayWindowStartUtc,
  formatDateTimeInTz,
  formatTimeInTz,
  fromInputValueInTz,
  gmtOffsetLabel,
  localDayTimeUtc,
  meteorShowerPeak,
  toInputValueInTz,
  utcToWallParts,
  wallTimeToUtc,
} from "@/lib/night-sky/timezone";
import {
  findCatalogEntry,
  type CatalogEntry,
} from "@/lib/night-sky/catalog";
import { SKY_MOMENTS, type SkyMoment } from "@/lib/night-sky/moments";
import { halleyReport, type CometReport } from "@/lib/night-sky/comets";
import {
  upcomingSkyEvents,
  type SkyEvent,
} from "@/lib/night-sky/events";
import { buildTourStops, type TourStop } from "@/lib/night-sky/tour";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
import { ObjectCard } from "@/components/night-sky/object-card";
import { SkyDeck } from "@/components/night-sky/sky-deck";
import { ObjectSearch } from "@/components/night-sky/object-search";
import { VisiblePanel } from "@/components/night-sky/visible-panel";
import {
  ObjectPanel,
  type SelectedObjectData,
} from "@/components/night-sky/object-panel";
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
import { Badge } from "@/components/ui/badge";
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
 * "Vị trí của tôi" không bao giờ tự chạy khi mở trang: quyền vị trí chỉ
 * xin khi người đọc bấm nút, và bị từ chối thì giữ nguyên nơi đang chọn
 * kèm một dòng ghi chú nhỏ — không hộp thoại, không chặn thao tác khác.
 */

type Observer = Pick<SkyLocation, "lat" | "lon" | "tz"> & { label: string };

/** Ba nấc của bottom sheet trên màn hình nhỏ (xem phần panel ở dưới). */
type SheetSnap = "peek" | "half" | "full";
const SHEET_ORDER: readonly SheetSnap[] = ["peek", "half", "full"];

/** Thẻ khoảnh khắc đang mở: một khoảnh khắc lịch sử trong `moments.ts`,
    hoặc "bầu trời ngày bạn sinh" sinh tại chỗ từ ngày người đọc nhập. */
type ActiveMoment =
  | { kind: "moment"; moment: SkyMoment }
  | { kind: "birthday"; dateText: string };

/** Tour đang chạy: các điểm dừng + vị trí hiện tại. */
type TourState = {
  stops: TourStop[];
  index: number;
};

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

/* Bản tin AI buổi tối (S2): một lần soạn cho mỗi (nơi, buổi tối,
   ngôn ngữ) — bản đã soạn cất ở localStorage của chính thiết bị để
   cả ngày hôm đó mở lại không gọi AI nữa. Lỗi lưu trữ (chế độ riêng
   tư, hết quota) thì bỏ qua: bản tin chỉ đơn giản là soạn lại. */
const BULLETIN_CACHE_KEY = "sciencepedia-night-sky-bulletin-v1";

function readBulletinCache(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(BULLETIN_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== "object" || parsed === null) return {};
    return parsed as Record<string, string>;
  } catch {
    return {};
  }
}

function writeBulletinCache(key: string, text: string) {
  try {
    const cache = readBulletinCache();
    cache[key] = text;
    const entries = Object.entries(cache);
    if (entries.length > 24) {
      const trimmed = Object.fromEntries(entries.slice(entries.length - 24));
      window.localStorage.setItem(BULLETIN_CACHE_KEY, JSON.stringify(trimmed));
    } else {
      window.localStorage.setItem(BULLETIN_CACHE_KEY, JSON.stringify(cache));
    }
  } catch {
    // Không cất được thì thôi — lần mở sau sẽ soạn lại.
  }
}

export function NightSky() {
  const t = useTranslations("nightSky");
  const locale = useLocale() as Locale;
  const isEnglish = locale === "en";

  const [locationId, setLocationId] = useState(DEFAULT_LOCATION.id);
  const [custom, setCustom] = useState<Observer | null>(null);
  const [time, setTime] = useState(() => new Date());
  const [geoNote, setGeoNote] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [ready, setReady] = useState(false);
  /* Chế độ nền khung trời: "schematic" là sơ đồ của engine như từ
     trước tới nay (mặc định); "photo" đắp ảnh toàn cảnh Ngân Hà thật
     (ESO) dưới lớp vẽ của engine. Ảnh tải lười ở lần bật đầu tiên —
     photoReady/photoFailed theo dõi vòng đời đó để thanh công cụ
     hiện trạng thái chờ và giao diện không nhận là đang xem ảnh khi
     ảnh chưa (hoặc không) về. */
  const [viewMode, setViewMode] = useState<"schematic" | "photo">(
    "schematic",
  );
  const [photoReady, setPhotoReady] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  /* Gương ref của `ready` cho các listener native (wheel) — chúng chốt
     một lần lúc gắn, không đọc được state mới qua closure. */
  const engineReadyRef = useRef(false);
  engineReadyRef.current = ready;
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [engine, setEngine] = useState<RawAstronomy | null>(null);
  const [selected, setSelected] = useState<CatalogEntry | null>(null);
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
  const frameRef = useRef<HTMLDivElement>(null);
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
  const [hudDimmed, setHudDimmed] = useState(false);
  const hudTimerRef = useRef<number | null>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("half");
  const sheetDragRef = useRef<{
    startY: number;
    dragged: boolean;
    keepClick?: boolean;
  } | null>(null);
  const [activeMoment, setActiveMoment] = useState<ActiveMoment | null>(null);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [birthdayDate, setBirthdayDate] = useState("");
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
      ? custom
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
  const browserTz = browserTimeZone();

  /* Đọc trạng thái từ URL một lần lúc mount: liên kết chia sẻ phải mở
     đúng nơi + lúc người gửi đang xem. */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loc = params.get("loc");
    if (loc && findSkyLocation(loc)) setLocationId(loc);
    const rawTime = params.get("t");
    if (rawTime) {
      const parsed = new Date(rawTime);
      if (!Number.isNaN(parsed.getTime())) setTime(parsed);
    }
  }, []);

  /* Ghi trạng thái lên URL để nút Chia sẻ luôn chép đúng khung cảnh.
     Ghi tối đa một lần mỗi phút: dòng thời gian đang chạy đổi `time` mười
     lần mỗi giây, mà URL chỉ cần đúng tới phút là đủ cho một liên kết. */
  const lastUrlWriteRef = useRef("");
  useEffect(() => {
    const writeKey = `${locationId}|${Math.floor(time.getTime() / 60_000)}`;
    if (lastUrlWriteRef.current === writeKey) return;
    lastUrlWriteRef.current = writeKey;
    const url = new URL(window.location.href);
    if (locationId === "custom") url.searchParams.delete("loc");
    else url.searchParams.set("loc", locationId);
    url.searchParams.set("t", time.toISOString());
    window.history.replaceState(null, "", url);
  }, [locationId, time]);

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
  const eveningComet: CometReport | null = useMemo(
    () =>
      engine && report?.sun.state === "day" && report.sun.sunset
        ? halleyReport(engine, observer.lat, observer.lon, report.sun.sunset)
        : null,
    [engine, observer.lat, observer.lon, report],
  );

  /* Báo cáo tại hoàng hôn của ngày đang xem — nền sự thật cho bản
     tin buổi tối (S2): panel "tối nay" ban ngày cũng đang nhìn
     chính buổi tối này. */
  const bulletinReport: SkyReport | null = useMemo(
    () =>
      engine && report?.sun.sunset
        ? skyReport(engine, observer.lat, observer.lon, report.sun.sunset)
        : null,
    [engine, observer.lat, observer.lon, report?.sun.sunset],
  );

  /* Sự kiện sắp tới (S4): tính từ "bây giờ" thật, theo múi giờ của
     nơi đang chọn — không bám giờ đang xem của máy thời gian. Lấy 12
     sự kiện: thẻ gọn ở cột panel chỉ hiện 3, drawer "Xem thêm" hiện
     cả timeline. */
  const skyEvents = useMemo(
    () => (engine ? upcomingSkyEvents(engine, tz, new Date(), 12) : []),
    [engine, tz],
  );
  const [eventsOpen, setEventsOpen] = useState(false);

  /* Tên rút gọn cho dòng sự kiện ở thẻ gọn: bỏ tiền tố "Mưa sao băng"
     / hậu tố "meteor shower" — tên đầy đủ vẫn nằm trong drawer. */
  const eventShortName = (event: SkyEvent): string => {
    const name = isEnglish ? event.nameEn : event.nameVi;
    if (event.kind !== "meteor") return name;
    return isEnglish
      ? name.replace(/ meteor shower$/i, "")
      : name.replace(/^Mưa sao băng /, "");
  };

  /* Nhãn tương đối cho sự kiện rơi đúng ngày đang xem: cực điểm mưa
     sao băng thì "Cực điểm tối nay", sự kiện khác thì "Hôm nay". */
  const eventDaySuffix = (event: SkyEvent): string | null => {
    const parts = utcToWallParts(tz, event.instant);
    const viewed = utcToWallParts(tz, time);
    if (
      parts.year !== viewed.year ||
      parts.month !== viewed.month ||
      parts.day !== viewed.day
    ) {
      return null;
    }
    return event.kind === "meteor" ? t("eventPeakTonight") : t("eventToday");
  };

  /* Huy hiệu tròn theo loại sự kiện cho thẻ gọn — màu gợi đúng chất
     sự kiện (lửa cho sao băng, vàng cho trăng tròn/điểm chí, tím cho
     trăng mới). */
  const eventKindBadge = (kind: SkyEvent["kind"]) => {
    switch (kind) {
      case "meteor":
        return {
          icon: <Flame className="size-4" />,
          classes: "border-orange-300/30 bg-orange-400/10 text-orange-300",
        };
      case "full-moon":
        return {
          icon: <Moon className="size-4" />,
          classes: "border-amber-200/30 bg-amber-200/10 text-amber-200",
        };
      case "new-moon":
        return {
          icon: <Moon className="size-4" />,
          classes: "border-violet-300/30 bg-violet-400/10 text-violet-300",
        };
      case "season":
        return {
          icon: <Sun className="size-4" />,
          classes: "border-yellow-200/30 bg-yellow-300/10 text-yellow-200",
        };
    }
  };

  const tonightMode = eveningReport !== null;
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
      if (selected.type === "star") {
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
    (entry: CatalogEntry) => {
      setSelected(entry);
      // Ô tìm kiếm và danh sách nằm ở cột phải, thường phải cuộn xuống
      // mới với tới — chọn xong mà khung trời (nơi thẻ nổi + vòng ngắm
      // hiện) còn nằm ngoài tầm nhìn thì người đọc tưởng không có gì
      // xảy ra. Kéo khung lên đầu tầm nhìn như jumpToEvent vẫn làm;
      // scroll-mt-24 trên khung giữ nó dừng dưới header dính.
      frameRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      // Trên điện thoại panel là bottom sheet: chọn thiên thể thì nâng
      // sheet lên ít nhất nấc giữa để panel thông tin lộ ra.
      setSheetSnap((snap) => (snap === "peek" ? "half" : snap));
      if (!engine) return;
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
    [engine, observer.lat, observer.lon, time],
  );
  /* Bản mới nhất của selectObject cho hiệu ứng tour dùng: tour chỉ nên
     chạy lại khi đổi ĐIỂM DỪNG, không phải mỗi khi giờ (và kéo theo cả
     danh tính hàm) đổi. */
  const selectObjectRef = useRef(selectObject);
  selectObjectRef.current = selectObject;

  const useMyLocation = useCallback(() => {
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
        setCustom({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
          tz: browserTimeZone(),
          label: t("yourLocation"),
        });
        setLocationId("custom");
      },
      () => {
        setLocating(false);
        setGeoNote(t("geoDenied"));
      },
      { timeout: 10_000 },
    );
  }, [t]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void frameRef.current?.requestFullscreen();
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  /* Con lăn chuột trên khung = thu/phóng. Engine có sẵn xử lý wheel
     nhưng CHỈ cho phép chiếu gnomic; trang dùng stereo nên đường đó
     chết — tự bắt ở đây và đi qua cùng `requestZoom` với nút bấm.
     Nghe kiểu native với passive: false vì phải chặn cuộn trang khi
     con trỏ đang trên khung (React gắn wheel dạng passive ở gốc,
     preventDefault trong onWheel sẽ bị bỏ qua). */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onWheel = (event: WheelEvent) => {
      if (!engineReadyRef.current) return;
      event.preventDefault();
      requestZoom(event.deltaY < 0 ? 1.25 : 1 / 1.25);
    };
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => frame.removeEventListener("wheel", onWheel);
  }, [requestZoom]);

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
  }, [ready]);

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
  }, [locale, observer.label, t, time, tz]);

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

  const [cardCopied, setCardCopied] = useState(false);

  /* Chia sẻ TẤM THIỆP (ảnh PNG có dải thương hiệu) — vòng lặp chia
     sẻ quanh "Bầu trời ngày bạn sinh": máy chia sẻ được tệp (Web
     Share mức 2, phần lớn điện thoại) thì gửi thẳng ảnh kèm lời
     nhắn + liên kết về đúng khung cảnh; không thì lùi xuống chia
     sẻ liên kết, rồi chép liên kết như nút Chia sẻ. Người đọc tự
     huỷ hộp chia sẻ của hệ điều hành (AbortError) thì im lặng. */
  const shareCard = useCallback(async () => {
    const out = buildCaptureCanvas();
    if (!out) {
      setCaptureOk(false);
      return;
    }
    const url = window.location.href;
    const text =
      activeMoment?.kind === "birthday"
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
      setCardCopied(true);
      window.setTimeout(() => setCardCopied(false), 2000);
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
    [engine, observer.lat, observer.lon, setViewedTime, time, tz],
  );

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

  const applyMoment = useCallback(
    (moment: SkyMoment) => {
      setPlaying(false);
      setLocationId(moment.locationId);
      setTime(moment.instant);
      setActiveMoment({ kind: "moment", moment });
      setBirthdayOpen(false);
    },
    [],
  );

  /* Nhảy tới một sự kiện sắp tới: đích là hoàng hôn của ngày sự
     kiện tại nơi đang chọn (lúc bầu trời bắt đầu xem được), riêng
     điểm chí/phân nhảy thẳng tới đúng mốc. Cuộn khung trời lên đầu
     tầm nhìn vì khu vực sự kiện nằm dưới khung. */
  const jumpToEvent = useCallback(
    (event: SkyEvent) => {
      setPlaying(false);
      setActiveMoment(null);
      setBirthdayOpen(false);
      if (engine && event.kind !== "season") {
        const parts = utcToWallParts(tz, event.instant);
        const noon = wallTimeToUtc(tz, {
          year: parts.year,
          month: parts.month,
          day: parts.day,
          hour: 12,
          minute: 0,
        });
        const dayReport = skyReport(engine, observer.lat, observer.lon, noon);
        setTime(dayReport.sun.sunset ?? event.instant);
      } else {
        setTime(event.instant);
      }
      frameRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [engine, observer.lat, observer.lon, tz],
  );

  /* Chọn một khoảnh khắc Halley thì xoay khung tới sao chổi luôn: cả
     điểm của khoảnh khắc là nó, bắt người đọc tự tìm là hỏng một nửa.
     Chỉ bắn một lần cho mỗi lần chọn (ref chốt id) và chỉ khi sao
     chổi thật sự ở trên chân trời tại khoảnh khắc đó. */
  const focusedMomentRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeMoment?.kind !== "moment") return;
    const id = activeMoment.moment.id;
    if (!id.startsWith("halley-")) {
      focusedMomentRef.current = null;
      return;
    }
    if (focusedMomentRef.current === id) return;
    if (!comet || comet.altitudeDeg <= 0) return;
    focusedMomentRef.current = id;
    setFocusRequest({ azimuthDeg: comet.azimuthDeg, nonce: Date.now() });
  }, [activeMoment, comet]);

  const applyBirthday = useCallback(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdayDate);
    if (!match) return;
    const [, year, month, day] = match.map(Number);
    const instant = wallTimeToUtc(tz, { year, month, day, hour: 21, minute: 0 });
    setPlaying(false);
    setTime(instant);
    setActiveMoment({
      kind: "birthday",
      dateText: fmtDayMonth(tz, instant, locale),
    });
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
    setPlaying(false);
    const built = buildTourStops(report);
    if (!built.enough) {
      setTour(null);
      setTourNotice(true);
      return;
    }
    setTourNotice(false);
    setTour({ stops: built.stops, index: 0 });
    setSheetSnap("peek");
  }, [report]);

  /* Sau cú nhảy hoàng hôn theo lời đề nghị của tour: báo cáo mới về thì
     dựng tour từ chính báo cáo đó. */
  useEffect(() => {
    if (!tourPendingSunset || !report) return;
    const built = buildTourStops(report);
    setTourPendingSunset(false);
    if (built.enough) {
      setTourNotice(false);
      setTour({ stops: built.stops, index: 0 });
      setSheetSnap("peek");
    }
    // Vẫn không đủ (vùng cực, ngày trắng…): giữ nguyên thẻ đề nghị.
  }, [report, tourPendingSunset]);

  /* Vào một điểm dừng thiên thể = chọn thiên thể đó: panel nạp dữ liệu
     của nó và khung trời xoay tới, như người đọc tự chọn trong danh sách. */
  const tourIndex = tour?.index;
  useEffect(() => {
    if (!tour || tourIndex === undefined) return;
    const stop = tour.stops[tourIndex];
    if (stop?.kind === "object") {
      const entry = findCatalogEntry(stop.body.toLowerCase());
      if (entry) selectObjectRef.current(entry);
    }
  }, [tour, tourIndex]);

  const endTour = useCallback(() => {
    setTour(null);
    setSelected(null);
  }, []);

  /* ---------------- Bản tin AI buổi tối (S2) ---------------- */

  type BulletinState =
    | { status: "loading"; key: string }
    | { status: "done"; key: string; text: string }
    | { status: "error"; key: string };
  const [bulletin, setBulletin] = useState<BulletinState | null>(null);
  const bulletinFetchRef = useRef<string | null>(null);

  const bulletinSunLine =
    report?.sun.sunset != null
      ? report.sun.darkTime
        ? t("bulletinSun", {
            sunset: fmtEventTime(tz, report.sun.sunset, locale, report.sun.sunset),
            dark: fmtEventTime(tz, report.sun.darkTime, locale, report.sun.sunset),
          })
        : t("bulletinSunNoDark", {
            sunset: fmtEventTime(tz, report.sun.sunset, locale, report.sun.sunset),
          })
      : null;
  const bulletinMoonLine = bulletinReport
    ? `${isEnglish ? bulletinReport.moon.phaseNameEn : bulletinReport.moon.phaseNameVi} · ${t("moonLit", { percent: Math.round(bulletinReport.moon.illumFraction * 100) })}`
    : null;

  const generateBulletin = useCallback(
    async (force: boolean) => {
      if (!bulletinReport || !report?.sun.sunset || !bulletinSunLine) return;
      const sunset = report.sun.sunset;
      const wall = utcToWallParts(tz, sunset);
      const key = `${locationId}|${wall.year}-${wall.month}-${wall.day}|${locale}`;
      if (!force) {
        const cached = readBulletinCache()[key];
        if (cached) {
          setBulletin((current) =>
            current?.status === "done" && current.key === key
              ? current
              : { status: "done", key, text: cached },
          );
          return;
        }
      }
      if (bulletinFetchRef.current === key) return;
      bulletinFetchRef.current = key;
      setBulletin({ status: "loading", key });
      const objects = bulletinReport.planets
        .filter((planet) => planet.altitudeDeg > 0)
        .sort((a, b) => b.altitudeDeg - a.altitudeDeg)
        .slice(0, 6)
        .map((planet) => {
          const entry = findCatalogEntry(planet.body.toLowerCase());
          return {
            name: entry
              ? isEnglish
                ? entry.nameEn
                : entry.nameVi
              : planet.body,
            altDeg: Math.round(planet.altitudeDeg * 10) / 10,
            compass: isEnglish ? planet.compassEn : planet.compassVi,
          };
        });
      try {
        const response = await fetch("/api/night-sky/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            locale,
            placeName: observer.label,
            wallTimeText: formatDateTimeInTz(tz, sunset, locale),
            sunState: bulletinSunLine,
            moonLine: bulletinMoonLine ?? "",
            objects,
          }),
        });
        if (!response.ok) throw new Error("bulletin failed");
        const data = (await response.json()) as { text?: string };
        if (!data.text) throw new Error("bulletin empty");
        writeBulletinCache(key, data.text);
        if (bulletinFetchRef.current === key) {
          setBulletin({ status: "done", key, text: data.text });
        }
      } catch {
        if (bulletinFetchRef.current === key) {
          setBulletin({ status: "error", key });
        }
      } finally {
        if (bulletinFetchRef.current === key) bulletinFetchRef.current = null;
      }
    },
    [
      bulletinMoonLine,
      bulletinReport,
      bulletinSunLine,
      isEnglish,
      locale,
      locationId,
      observer.label,
      report?.sun.sunset,
      tz,
    ],
  );

  useEffect(() => {
    void generateBulletin(false);
  }, [generateBulletin]);

  /* ---------------- S1: nhắc sự kiện + yêu thích ----------------
     Chỉ người đã đăng nhập mới có dữ liệu phía server; khách thì
     bấm nút là được đưa tới trang đăng nhập (khuôn BookmarkButton).
     Cập nhật lạc quan như nút lưu bài: đổi giao diện ngay, hỏng
     thì hoàn tác và báo lỗi nhẹ. */

  const { status: sessionStatus } = useSession();
  const router = useRouter();
  const [reminderIds, setReminderIds] = useState<ReadonlySet<string> | null>(
    null,
  );
  const [favoriteIds, setFavoriteIds] = useState<ReadonlySet<string> | null>(
    null,
  );

  useEffect(() => {
    if (sessionStatus !== "authenticated") return;
    const controller = new AbortController();
    fetch("/api/night-sky/reminders", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reminders?: { eventId: string }[] } | null) => {
        if (data?.reminders) {
          setReminderIds(new Set(data.reminders.map((row) => row.eventId)));
        }
      })
      .catch(() => undefined);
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

  const toggleReminder = useCallback(
    async (event: SkyEvent) => {
      if (sessionStatus !== "authenticated") {
        router.push("/login");
        return;
      }
      const active = reminderIds?.has(event.id) ?? false;
      const flip = (set: ReadonlySet<string> | null) => {
        const next = new Set(set ?? []);
        if (active) next.delete(event.id);
        else next.add(event.id);
        return next;
      };
      setReminderIds((current) => flip(current));
      try {
        const response = active
          ? await fetch("/api/night-sky/reminders", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ eventId: event.id }),
            })
          : await fetch("/api/night-sky/reminders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                eventId: event.id,
                nameVi: event.nameVi,
                nameEn: event.nameEn,
                instant: event.instant.toISOString(),
                tz,
                locale,
              }),
            });
        if (!response.ok) throw new Error("reminder toggle failed");
      } catch {
        setReminderIds((current) => flip(current));
        toast.error(t("skyApiError"));
      }
    },
    [locale, reminderIds, router, sessionStatus, t, tz],
  );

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

  const leonids = meteorShowerPeak(tz, new Date(), 11, 17, 19, 0);
  const geminids = meteorShowerPeak(tz, new Date(), 12, 13, 19, 0);
  const isNow = Math.abs(Date.now() - time.getTime()) < 3 * 60_000;
  /* Ảnh thật đang tải (đã chọn Thực tế, ảnh chưa về, chưa lỗi) và
     đang hiện thật (ảnh đã về) — thanh công cụ và dòng ghi công
     đọc hai cờ này. */
  const photoLoading = viewMode === "photo" && !photoReady && !photoFailed;
  const photoActive = viewMode === "photo" && photoReady && !photoFailed;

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

  const tourStop: TourStop | undefined = tour?.stops[tour.index];
  const tourLiveBody =
    tourStop?.kind === "object" && report
      ? tourStop.body === "Moon"
        ? report.moon
        : report.planets.find((planet) => planet.body === tourStop.body)
      : undefined;

  return (
    <div className="dark rounded-3xl bg-[#030817] p-3 text-slate-100 shadow-[0_24px_70px_rgba(2,6,23,0.45)] max-lg:pb-24 sm:p-4">
      {/* ------------------------------------------- thanh công cụ (redesign) */}
      {/* Một thẻ duy nhất kiểu Linear/Arc thay cho hai hàng nút cũ:
          nơi + giờ + bốn mốc preset dạng segmented + chip sự kiện ở
          phía trái; phía phải chỉ còn nút Chia sẻ chính (viền accent)
          và menu tràn (•••) chứa Chụp ảnh / Chia sẻ ảnh / Sao chép
          liên kết / Toàn màn hình. Toàn bộ công cụ nằm trong một
          "console" tối (class dark + nền #030817) ở cả hai giao diện
          sáng/tối của trang — phòng tối để ngắm sao. */}
      <div className="rounded-2xl border border-white/10 bg-[#0D1730] p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={locationId}
            onValueChange={(value) => {
              setLocationId(value);
              setActiveMoment(null);
            }}
          >
            <SelectTrigger
              aria-label={t("locationLabel")}
              className="w-44 rounded-full border-white/10 bg-white/5 text-slate-100"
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
                <SelectItem value="custom">{custom.label}</SelectItem>
              )}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={useMyLocation}
            disabled={locating}
            className="rounded-full text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LocateFixed className="size-4" />
            {t("useMyLocation")}
          </Button>

          <Input
            type="datetime-local"
            aria-label={t("timeLabel")}
            value={toInputValueInTz(tz, time)}
            onChange={(event) => {
              const next = fromInputValueInTz(tz, event.target.value);
              if (next) {
                setViewedTime(next);
                setActiveMoment(null);
              }
            }}
            className="w-56 rounded-full border-white/10 bg-white/5 text-slate-100 [color-scheme:dark]"
          />

          <div
            role="group"
            aria-label={t("timeLabel")}
            className="flex rounded-full bg-black/30 p-1"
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
              <button
                key={preset.key}
                type="button"
                disabled={preset.disabled}
                onClick={() => applyPreset(preset.key)}
                aria-pressed={preset.active}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40",
                  preset.active
                    ? "bg-[#1E2C4F] text-white shadow"
                    : "text-slate-400 hover:text-white",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Công tắc chế độ nền [Sơ đồ | Thực tế] — theo mockup Linh
              duyệt 2026-12-03: segmented viền vàng mờ, đoạn đang chọn
              nền vàng chữ tối. Đang tải ảnh thì đoạn Thực tế nhấp
              nháy nhẹ và ghi chú trạng thái ở title; tải hỏng thì
              trang tự quay về Sơ đồ (onPhotoError ở SkyCanvas). */}
          <div
            role="group"
            aria-label={`${t("modeSchematic")} / ${t("modePhoto")}`}
            title={photoLoading ? t("photoLoading") : undefined}
            className="flex rounded-full border border-[#FFD84D]/35 bg-white/5 p-[3px]"
          >
            {(
              [
                { key: "schematic", label: t("modeSchematic") },
                { key: "photo", label: t("modePhoto") },
              ] as const
            ).map((mode) => (
              <button
                key={mode.key}
                type="button"
                aria-pressed={viewMode === mode.key}
                aria-label={
                  mode.key === "photo" && photoLoading
                    ? `${mode.label} — ${t("photoLoading")}`
                    : mode.label
                }
                onClick={() => {
                  if (mode.key === "photo") setPhotoFailed(false);
                  setViewMode(mode.key);
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-xs whitespace-nowrap transition-colors",
                  viewMode === mode.key
                    ? "bg-[#FFD84D] font-semibold text-[#1A1602]"
                    : "font-medium text-slate-400 hover:text-white",
                  mode.key === "photo" && photoLoading && "animate-pulse",
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {leonids.visible && (
            <button
              type="button"
              onClick={() => {
                setViewedTime(leonids.instant);
                setActiveMoment(null);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[#FFD84D]/25 bg-[#FFD84D]/[0.08] px-3 py-1.5 text-xs font-medium text-[#FFE9A8] transition-colors hover:bg-[#FFD84D]/15"
            >
              <span className="size-1.5 rounded-full bg-[#FFD84D] shadow-[0_0_8px_2px_rgba(255,216,77,0.55)]" />
              {t("eventLeonids")}
            </button>
          )}
          {geminids.visible && (
            <button
              type="button"
              onClick={() => {
                setViewedTime(geminids.instant);
                setActiveMoment(null);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-[#FFD84D]/25 bg-[#FFD84D]/[0.08] px-3 py-1.5 text-xs font-medium text-[#FFE9A8] transition-colors hover:bg-[#FFD84D]/15"
            >
              <span className="size-1.5 rounded-full bg-[#FFD84D] shadow-[0_0_8px_2px_rgba(255,216,77,0.55)]" />
              {t("eventGeminids")}
            </button>
          )}

          <div className="flex-1" />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void shareCard()}
            disabled={!captureOk}
            className={cn(
              "rounded-full border border-[#FFD84D]/50 text-[#FFD84D] hover:bg-[#FFD84D]/10 hover:text-[#FFD84D]",
              capturePulse && "animate-pulse ring-2 ring-[#FFD84D]",
            )}
          >
            {cardCopied ? (
              <Check className="size-4" />
            ) : (
              <Share2 className="size-4" />
            )}
            {cardCopied ? t("copied") : t("share")}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("moreActions")}
                className={cn(
                  "rounded-full text-slate-200 hover:bg-white/10 hover:text-white",
                  capturePulse && "animate-pulse ring-2 ring-[#FFD84D]",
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
                <span className="ml-auto text-[10px] tracking-wide text-muted-foreground">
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
        </div>
      </div>

      <p className="mt-2.5 px-1 text-xs text-slate-400" aria-live="polite">
        {observer.label} · {formatDateTimeInTz(tz, time, locale)} ·{" "}
        {gmtOffsetLabel(tz, time)}
        {browserTz !== tz && (
          <span className="mt-0.5 block">
            {t("statusBrowserTime", {
              when: formatDateTimeInTz(browserTz, time, locale),
            })}
          </span>
        )}
        {geoNote && <span className="mt-0.5 block">{geoNote}</span>}
        {sensorNote && <span className="mt-0.5 block">{sensorNote}</span>}
        {sensorOn && !sensorNote && (
          <span className="mt-0.5 block">{t("sensorHint")}</span>
        )}
      </p>

      {/* ------------------------------------------- khung trời + panel */}
      {/* Sân khấu nằm thẳng trên nền console #030817 (redesign): trạng
          thái ngày/chạng vạng/đêm của Mặt Trời vẫn thể hiện ngay trong
          khung trời (lớp khí quyển + chip ban ngày), không còn nhuộm
          cả dải nền ngoài như trước. */}
      <div className="mt-3 lg:flex lg:items-start lg:gap-5">
        <div className="min-w-0 flex-1">
          <div
            ref={frameRef}
            onPointerMove={wakeHud}
            onPointerDown={() => {
              // Người đọc kéo tay thì cảm biến nhường 3 giây, không
              // giành lại hướng nhìn ngay giữa thao tác.
              if (sensorStateRef.current)
                sensorStateRef.current.suspendedUntil =
                  performance.now() + 3000;
            }}
            className={cn(
              // scroll-mt: nhảy tới khung (sự kiện, chọn thiên thể) phải
              // dừng DƯỚI header dính, không chui xuống dưới nó.
              "relative flex scroll-mt-24 flex-col overflow-hidden border border-white/10",
              "bg-gradient-to-b from-[#0a1030] via-[#060a20] to-[#03040c]",
              "shadow-[inset_0_0_120px_rgba(0,0,0,0.55)]",
              // Chiều cao phải CHỌN MỘT trong hai bộ, không cộng dồn: `h-full` đặt
              // cạnh `lg:h-[78vh]` thì biến thể responsive thắng trong cascade
              // của Tailwind, khung toàn màn hình kẹt ở 78vh chừa một dải đen
              // phía dưới (QA bản xem trước PR #167 bắt được).
              isFullscreen
                ? "h-full rounded-none"
                : "h-[62vh] rounded-3xl sm:h-[68vh] lg:h-[78vh]",
            )}
          >

            {/* Vùng trời: mọi lớp phủ (dấu sao chổi, ô toạ độ, thẻ
                tour…) neo theo vùng này — đúng hộp của canvas. Sàn
                điều khiển nằm ở dải riêng ngay dưới nên không che
                trời ở bất kỳ kích thước nào (trước đây desktop cho
                sàn nổi đè lên đáy khung — Linh báo 29/10). */}
            <div ref={skyAreaRef} className="relative min-h-0 flex-1">
              <SkyCanvas
                latitude={observer.lat}
                longitude={observer.lon}
                time={time}
                lang={locale}
                onReady={() => setReady(true)}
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
                markerTarget={markerTarget}
                onMarkerPos={setMarkerPos}
                selectionTarget={selectionTarget}
                onSelectionPos={setSelectionPos}
                photoMode={viewMode === "photo" && !photoFailed}
                photoView={photoView}
                onPhotoReady={() => setPhotoReady(true)}
                onPhotoError={() => {
                  // Ảnh nền không về (hoặc máy không có WebGL): quay
                  // về Sơ đồ và ghi cờ lỗi để dòng ghi công/toggle
                  // không nhận là đang xem ảnh; bấm Thực tế lần nữa
                  // sẽ thử tải lại.
                  setPhotoFailed(true);
                  setViewMode("schematic");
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
                className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[#2e6bc2] via-[#5b97d9] to-[#9cc3ea] transition-opacity duration-700"
                style={{ opacity: overlay.day }}
              />
              {/* Lớp ấm nằm trên lớp ngày: ở hoàng hôn lớp ngày đã rút
                  nhanh theo độ cao Mặt Trời, sắc cam phủ lên trên tạo
                  đúng cảm giác chạng vạng thay vì xanh trưa kéo dài. */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-700"
                style={{
                  opacity: overlay.twilight,
                  // Dải ấm phải nhô lên từ ~55% chiều cao khung: nếu chỉ
                  // đậm ở sát đáy, sàn điều khiển che mất đúng phần cam
                  // nhất và hoàng hôn trông như xanh xám (QA PR #179).
                  background:
                    "linear-gradient(180deg, #101d3d 0%, #2c3d66 45%, #b4552d 78%, #ff8c42 100%)",
                }}
              />

              {/* Chip ban ngày nằm giữa–trên cùng: ở khung hẹp nó tràn
                  sang trái đè lên ô hướng (Linh báo trên điện thoại
                  29/10) — màn nhỏ cho nó xuống dưới hàng trên cùng. */}
              {report?.sun.state === "day" && report.sun.sunset && (
                <div className="pointer-events-none absolute top-14 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-medium whitespace-nowrap text-amber-100 backdrop-blur-sm lg:top-3">
                  <Sunrise className="size-3.5" />
                  {t("daySkyChip", {
                    time: fmtEventTime(tz, report.sun.sunset, locale, time),
                  })}
                </div>
              )}

              {!ready && (
                <p className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-sm text-slate-300">
                  <span className="animate-pulse">{t("loading")}</span>
                </p>
              )}

              <Button
                type="button"
                size="icon"
                variant="secondary"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? t("exitFullscreen") : t("fullscreen")}
                className="absolute top-3 right-3 z-10 bg-white/10 text-white backdrop-blur hover:bg-white/20"
              >
                {isFullscreen ? (
                  <Minimize className="size-4" />
                ) : (
                  <Maximize className="size-4" />
                )}
              </Button>

              {sensorSupported && (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={toggleSensor}
                  aria-label={sensorOn ? t("sensorDisable") : t("sensorEnable")}
                  aria-pressed={sensorOn}
                  className={cn(
                    "absolute top-16 right-3 z-10 backdrop-blur",
                    sensorOn
                      ? "bg-amber-400 text-slate-900 hover:bg-amber-300"
                      : "bg-white/10 text-white hover:bg-white/20",
                  )}
                >
                  <Compass className="size-4" />
                </Button>
              )}

              {/* Cụm thu phóng: cạnh phải, giữa chiều cao khung — góc
                  trên-phải đã có nút toàn màn hình, dưới-phải có đồng hồ.
                  Số giữa là góc nhìn hiện tại (độ), engine kẹp [1, 60]
                  nên hai đầu mút thì nút tương ứng mờ đi. */}
              {ready && viewFov !== null && (
                <div
                  role="group"
                  aria-label={t("zoomLabel")}
                  className="absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-white/15 bg-black/45 px-1.5 py-2 text-white shadow-lg backdrop-blur-md"
                >
                  <button
                    type="button"
                    onClick={() => requestZoom(1.4)}
                    disabled={Math.round(viewFov) <= 1}
                    aria-label={t("zoomIn")}
                    title={t("zoomIn")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <Plus className="size-4" />
                  </button>
                  <span className="text-[11px] leading-none font-semibold tabular-nums">
                    {Math.round(viewFov)}°
                  </span>
                  <button
                    type="button"
                    onClick={() => requestZoom(1 / 1.4)}
                    disabled={Math.round(viewFov) >= 60}
                    aria-label={t("zoomOut")}
                    title={t("zoomOut")}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-35"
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
                  aria-hidden
                  className={cn(
                    cn(
                      "pointer-events-none absolute top-3 left-3 z-10 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white tabular-nums backdrop-blur-sm transition-opacity duration-500",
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
                  "pointer-events-none absolute top-0 left-0 z-30 max-w-[calc(100%-1.5rem)] rounded-2xl border border-white/15 px-3 py-1.5 text-white opacity-0 backdrop-blur-sm transition-opacity duration-300",
                  report?.sun.state === "day" ? "bg-black/65" : "bg-black/35",
                )}
              >
                <div ref={cursorMainRef} className="text-xs font-medium tabular-nums" />
                <div ref={cursorSubRef} className="text-[10px] text-white/65 tabular-nums" />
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
                      <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white">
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
                selected &&
                selected.type !== "constellation" &&
                selectionTarget &&
                selectionTarget.altDeg > 0 &&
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
                      <span className="absolute top-1/2 left-1/2 size-12 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border border-[#FFD84D]/40" />
                      <span className="absolute top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FFD84D]/90" />
                      <span className="absolute top-1/2 h-0.5 w-1.5 -translate-y-1/2 rounded bg-[#FFD84D]/90" style={{ left: "calc(50% - 26px)" }} />
                      <span className="absolute top-1/2 h-0.5 w-1.5 -translate-y-1/2 rounded bg-[#FFD84D]/90" style={{ left: "calc(50% + 20px)" }} />
                      <span className="absolute left-1/2 h-1.5 w-0.5 -translate-x-1/2 rounded bg-[#FFD84D]/90" style={{ top: "calc(50% - 26px)" }} />
                      <span className="absolute left-1/2 h-1.5 w-0.5 -translate-x-1/2 rounded bg-[#FFD84D]/90" style={{ top: "calc(50% + 20px)" }} />
                    </div>
                  </div>
                )}
              {/* Thẻ thông tin rút gọn nổi trên bản đồ (chỉ màn hình
                  lớn — điện thoại đã có panel đầy đủ trong sheet);
                  tour đang chạy thì nhường chỗ cho thẻ tour. */}
              {selected && !tour && selected.type !== "constellation" && (
                <div className="absolute top-14 left-3 z-30 hidden lg:block">
                  <ObjectCard
                    entry={selected}
                    data={selectedData}
                    tz={tz}
                    viewedTime={time}
                    onClose={() => setSelected(null)}
                    isFavorite={favoriteIds?.has(selected.id) ?? false}
                    onToggleFavorite={() => void toggleFavorite(selected)}
                  />
                </div>
              )}
              {belowTarget && (
                <button
                  type="button"
                  disabled={!belowTarget.riseJump}
                  onClick={() => {
                    if (!belowTarget.riseJump) return;
                    setPlaying(false);
                    setTime(belowTarget.riseJump);
                  }}
                  className="absolute bottom-3 left-1/2 z-30 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs whitespace-nowrap text-white backdrop-blur-sm transition-colors enabled:hover:bg-black/80"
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
                aria-hidden
                className={cn(
                  "pointer-events-none absolute right-3 bottom-3 z-10 text-right transition-opacity duration-500",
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

              {/* Ghi công ảnh nền (CC BY 4.0 bắt buộc ghi nguồn) — chỉ
                  ở chế độ Thực tế và khi ảnh đã hiện thật. Mockup đặt
                  ở góc dưới-phải, nhưng ở trang thật góc đó là đồng hồ
                  HUD nên dòng này nằm ở góc dưới-trái (thẻ tour khi
                  chạy sẽ đè lên, z-20 > z-10). */}
              {photoActive && (
                <div className="pointer-events-none absolute bottom-3 left-3 z-10 text-[10px] tracking-wide text-white/55 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]">
                  {t("photoCredit")}
                </div>
              )}

              {/* Thẻ đề nghị nhảy hoàng hôn khi trời chưa đủ tối cho tour. */}
              {tourNotice && !tour && (
                <div className="absolute bottom-3 left-3 z-20 w-[calc(100%-1.5rem)] max-w-xs rounded-2xl border border-white/15 bg-black/60 p-4 text-white backdrop-blur-md">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm leading-relaxed">
                      {t("tourNeedsSunset")}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTourNotice(false)}
                      aria-label={t("tourEnd")}
                      className="rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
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

              {/* Thẻ tour: lời dẫn từng điểm dừng + trắc nghiệm cuối tour. */}
              {tour && tourStop && (
                <div className="absolute bottom-3 left-3 z-20 max-h-[52%] w-[calc(100%-1.5rem)] max-w-xs overflow-y-auto rounded-2xl border border-white/15 bg-black/60 p-4 text-white backdrop-blur-md">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-medium tracking-wide text-white/70 uppercase">
                      {t("tourStopOf", {
                        k: tour.index + 1,
                        n: tour.stops.length,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={endTour}
                      aria-label={t("tourEnd")}
                      className="rounded-full p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>

                  {tourStop.kind === "intro" && (
                    <div className="mt-2">
                      <h3 className="font-display text-base font-bold">
                        {t("tourIntroTitle")}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-white/85">
                        {t("tourIntroBody")}
                      </p>
                    </div>
                  )}

                  {tourStop.kind === "object" && (
                    <div className="mt-2">
                      <h3 className="font-display text-base font-bold">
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

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={tour.index === 0}
                      onClick={() =>
                        setTour((current) =>
                          current
                            ? { ...current, index: current.index - 1 }
                            : current,
                        )
                      }
                    >
                      {t("tourPrev")}
                    </Button>
                    {tour.index >= tour.stops.length - 1 ? (
                      <Button type="button" size="sm" onClick={endTour}>
                        {t("tourEnd")}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          setTour((current) =>
                            current
                              ? { ...current, index: current.index + 1 }
                              : current,
                          )
                        }
                      >
                        {t("tourNext")}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>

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
            />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            {t("hint")}
          </p>
        </div>

        {/* Panel: trên lg là cột bên như cũ. Dưới lg nó thành bottom
            sheet dính đáy màn hình với ba nấc chiều cao (há miệng / nửa /
            gần đầy), kéo bằng tay cầm hoặc chạm để luân phiên nấc. Sheet
            nằm NGOÀI phần tử toàn màn hình nên khi xem toàn màn hình nó
            biến mất hẳn — điều khiển lúc đó là sàn điều khiển trong khung. */}
        <div
          className={cn(
            "w-full shrink-0 lg:mt-0 lg:w-[360px]",
            "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:flex max-lg:flex-col",
            "max-lg:rounded-t-3xl max-lg:border-t max-lg:bg-background max-lg:shadow-[0_-12px_40px_rgba(0,0,0,0.4)]",
            "max-lg:transition-[height] max-lg:duration-300",
            sheetSnap === "peek" && "max-lg:h-[5.25rem]",
            sheetSnap === "half" && "max-lg:h-[52dvh]",
            sheetSnap === "full" && "max-lg:h-[88dvh]",
          )}
        >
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
                  const idx = SHEET_ORDER.indexOf(snap);
                  const next =
                    dy < 0
                      ? Math.min(SHEET_ORDER.length - 1, idx + 1)
                      : Math.max(0, idx - 1);
                  return SHEET_ORDER[next];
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
                snap === "peek" ? "half" : snap === "half" ? "full" : "peek",
              );
            }}
          >
            <span className="mx-auto mt-2 block h-1.5 w-10 rounded-full bg-muted-foreground/40" />
            <span className="block truncate px-4 pt-1.5 pb-2.5 text-left text-xs font-medium text-muted-foreground">
              {selected
                ? isEnglish
                  ? selected.nameEn
                  : selected.nameVi
                : t("visibleNow")}
            </span>
          </button>

          <div className="max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:px-3 max-lg:pb-4 lg:contents">
            {/* Thứ tự cột panel theo bản redesign: 1) Tối nay sẽ thấy
                (hoặc panel thiên thể đang chọn) → 2) Bản tin AI →
                3) Tìm thiên thể → 4) Sự kiện thiên văn. */}
            <div>
              {selected ? (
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
              ) : (
                <VisiblePanel
                  report={eveningReport ?? report}
                  placeLabel={observer.label}
                  tz={tz}
                  viewedTime={time}
                  isNow={isNow}
                  tonightMode={tonightMode}
                  comet={tonightMode ? eveningComet : comet}
                  onFocusComet={() => {
                    if (tonightMode && report?.sun.sunset) {
                      // Như mọi dòng khác ở chế độ tối nay: nhảy tới
                      // hoàng hôn trước, tới đó mới có dữ kiện để xoay.
                      setPlaying(false);
                      setTime(report.sun.sunset);
                    } else if (comet) {
                      setFocusRequest({
                        azimuthDeg: comet.azimuthDeg,
                        nonce: Date.now(),
                      });
                    }
                  }}
                  onSelect={
                    tonightMode && report?.sun.sunset
                      ? () => {
                          // Đang liệt kê tối nay: chạm vào bất kỳ dòng
                          // nào là nhảy khung trời tới hoàng hôn — tới
                          // đó danh sách trở lại chế độ thường và chọn
                          // thiên thể mới có dữ kiện đúng để xoay tới.
                          setPlaying(false);
                          setTime(report.sun.sunset as Date);
                        }
                      : selectObject
                  }
                  onStartTour={startTour}
                />
              )}
            </div>

            {favoriteIds && favoriteIds.size > 0 && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#0D1730] p-4">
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
                        className="rounded-full border px-2.5 py-1 text-xs transition-colors hover:bg-accent"
                      >
                        {isEnglish ? entry.nameEn : entry.nameVi}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {bulletinReport && report?.sun.sunset && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#0D1730] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] uppercase">
                    <Newspaper className="size-4" />
                    {t("bulletinTitle")}
                  </h3>
                  <Badge variant="soft">AI</Badge>
                </div>
                {/* Hàng dữ kiện luôn hiện (redesign): thẻ không bao giờ
                    trống — đang soạn thì có skeleton dưới hàng này, lỗi
                    thì có dòng thân thiện, người đọc vẫn thấy các mốc
                    giờ quan trọng của buổi tối. */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                    {t("chipSunset")}{" "}
                    {fmtEventTime(
                      tz,
                      report.sun.sunset,
                      locale,
                      report.sun.sunset,
                    )}
                  </span>
                  {report.sun.darkTime && (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                      {t("chipDark")}{" "}
                      {fmtEventTime(
                        tz,
                        report.sun.darkTime,
                        locale,
                        report.sun.sunset,
                      )}
                    </span>
                  )}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200">
                    {isEnglish
                      ? `Moon · ${t("moonLit", {
                          percent: Math.round(
                            bulletinReport.moon.illumFraction * 100,
                          ),
                        })}`
                      : `Trăng ${t("moonLit", {
                          percent: Math.round(
                            bulletinReport.moon.illumFraction * 100,
                          ),
                        })}`}
                  </span>
                </div>
                {(!bulletin || bulletin.status === "loading") && (
                  <div className="mt-3" aria-live="polite">
                    <div className="space-y-2" aria-hidden>
                      <div className="h-3 w-full animate-pulse rounded bg-white/10" />
                      <div className="h-3 w-11/12 animate-pulse rounded bg-white/10" />
                      <div className="h-3 w-3/5 animate-pulse rounded bg-white/10" />
                    </div>
                    <p className="mt-2.5 flex items-center gap-2 text-xs text-slate-400">
                      <RefreshCw className="size-3.5 animate-spin text-[#FFD84D]" />
                      {t("bulletinLoading")}
                    </p>
                  </div>
                )}
                {bulletin?.status === "done" && (
                  <>
                    <p className="mt-2 text-sm leading-relaxed">
                      {bulletin.text}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <p className="text-[11px] text-muted-foreground">
                        {t("aiFactsAt", {
                          when: formatDateTimeInTz(tz, report.sun.sunset, locale),
                        })}
                      </p>
                      <button
                        type="button"
                        onClick={() => void generateBulletin(true)}
                        aria-label={t("bulletinRegenerate")}
                        title={t("bulletinRegenerate")}
                        className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                      >
                        <RefreshCw className="size-3.5" />
                      </button>
                    </div>
                  </>
                )}
                {bulletin?.status === "error" && (
                  <div
                    className="mt-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs text-slate-300"
                    role="alert"
                  >
                    {t("bulletinError")}{" "}
                    <button
                      type="button"
                      onClick={() => void generateBulletin(true)}
                      className="font-medium text-[#FFD84D] underline underline-offset-2"
                    >
                      {t("bulletinRetry")}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-3 rounded-2xl border border-white/10 bg-[#0D1730] p-4">
              <h3 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] uppercase">
                <Search className="size-4" />
                {t("searchLabel")}
              </h3>
              <div className="mt-3">
                <ObjectSearch onSelect={selectObject} />
              </div>
            </div>

            {/* Sự kiện sắp tới (S4): thẻ GỌN theo yêu cầu của Linh
                (2026-12-03) — chỉ 3 sự kiện gần nhất, mỗi sự kiện một
                dòng ngắn (huy hiệu theo loại + tên rút gọn + ngày, kèm
                nhãn "Cực điểm tối nay"/"Hôm nay" khi rơi đúng ngày
                đang xem); timeline đầy đủ kèm chuông nhắc nằm trong
                drawer mở bằng nút "Xem thêm", để cột panel nhường chỗ
                cho các khối giúp hành động ngay. Neo #su-kien-sap-toi
                giữ nguyên trên thẻ gọn — fanpage và bài viết liên kết
                về đúng khu vực này. */}
            {skyEvents.length > 0 && (
              <div
                className="mt-3 rounded-2xl border border-white/10 bg-[#0D1730] p-4"
                id="su-kien-sap-toi"
              >
                <h3 className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.08em] uppercase">
                  <CalendarDays className="size-4" />
                  {t("eventsTitle")}
                </h3>
                <ul className="mt-1">
                  {skyEvents.slice(0, 3).map((event) => {
                    const parts = utcToWallParts(tz, event.instant);
                    const badge = eventKindBadge(event.kind);
                    const suffix = eventDaySuffix(event);
                    return (
                      <li key={event.id}>
                        <button
                          type="button"
                          onClick={() => jumpToEvent(event)}
                          className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition-colors hover:bg-white/5"
                        >
                          <span
                            className={cn(
                              "flex size-8 shrink-0 items-center justify-center rounded-full border",
                              badge.classes,
                            )}
                          >
                            {badge.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-100">
                              {eventShortName(event)}
                            </span>
                            <span className="block text-xs text-slate-400">
                              {String(parts.day).padStart(2, "0")}/
                              {String(parts.month).padStart(2, "0")}
                              {suffix && (
                                <>
                                  {" · "}
                                  <span className="font-medium text-[#FFD84D]">
                                    {suffix}
                                  </span>
                                </>
                              )}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {skyEvents.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setEventsOpen(true)}
                    className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-[#FFD84D] underline-offset-2 hover:underline"
                  >
                    {t("eventsSeeMore")}
                    <ChevronRight className="size-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Drawer timeline sự kiện đầy đủ — danh sách dài, giờ và
                ghi chú chi tiết, chuông nhắc (S1). Mở từ nút "Xem thêm"
                của thẻ gọn; bấm vào một sự kiện thì nhảy giờ xem tới
                sự kiện đó và đóng drawer. */}
            <Sheet open={eventsOpen} onOpenChange={setEventsOpen}>
              <SheetContent
                side="right"
                className="dark border-white/10 bg-[#0D1730] text-slate-100"
              >
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2 text-slate-100">
                    <CalendarDays className="size-5" />
                    {t("eventsAllTitle")}
                  </SheetTitle>
                </SheetHeader>
                <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
                  <ul className="divide-y divide-white/5">
                    {skyEvents.map((event) => {
                      const parts = utcToWallParts(tz, event.instant);
                      const reminded = reminderIds?.has(event.id) ?? false;
                      return (
                        <li
                          key={event.id}
                          className="flex items-center gap-3 py-2.5"
                        >
                          <span className="flex w-11 shrink-0 flex-col items-center rounded-xl border border-[#FFD84D]/25 bg-[#FFD84D]/[0.07] py-1.5 text-[#FFD84D]">
                            <span className="text-base leading-none font-bold">
                              {parts.day}
                            </span>
                            <span className="mt-0.5 text-[9px] font-semibold tracking-wider uppercase">
                              {new Intl.DateTimeFormat(locale, {
                                month: "short",
                                timeZone: tz,
                              }).format(event.instant)}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              jumpToEvent(event);
                              setEventsOpen(false);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="block truncate text-sm font-medium text-slate-100">
                              {isEnglish ? event.nameEn : event.nameVi}
                            </span>
                            <span className="block truncate text-xs text-slate-400">
                              {formatTimeInTz(tz, event.instant, locale)} ·{" "}
                              {isEnglish ? event.noteEn : event.noteVi}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleReminder(event)}
                            aria-pressed={reminded}
                            aria-label={reminded ? t("reminded") : t("remind")}
                            title={reminded ? t("reminded") : t("remind")}
                            className={cn(
                              "shrink-0 rounded-full border p-2 transition-colors",
                              reminded
                                ? "border-[#FFD84D]/60 bg-[#FFD84D]/15 text-[#FFD84D]"
                                : "border-white/10 text-slate-400 hover:bg-white/10 hover:text-white",
                            )}
                          >
                            {reminded ? (
                              <BellRing className="size-4" />
                            ) : (
                              <Bell className="size-4" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    {t("eventsNote")}
                  </p>
                </div>
              </SheetContent>
            </Sheet>

          </div>
        </div>
      </div>

      {/* Máy thời gian nằm DƯỚI khung trời (PR-C): là nội dung
          khám phá, không phải điều khiển chính — để nó trên khung
          thì khung bị đẩy khỏi tầm nhìn đầu tiên. */}
      {/* Máy thời gian: khoảnh khắc có thật trong moments.ts, mở bằng
          đúng các setter của trang nên URL/Chia sẻ/Chụp bám theo. */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <History className="size-3.5" aria-hidden />
          {t("momentsTitle")}
        </span>
        {SKY_MOMENTS.map((moment) =>
          presetButton(
            moment.id,
            null,
            isEnglish ? moment.labelEn : moment.labelVi,
            () => applyMoment(moment),
          ),
        )}
        {presetButton(
          "birthday",
          <Cake className="size-3.5" />,
          t("birthdayChip"),
          () => setBirthdayOpen((open) => !open),
        )}
      </div>

      {birthdayOpen && (
        <form
          className="mt-3 flex flex-wrap items-end gap-2 rounded-2xl border bg-card p-3"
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
        <div className="mt-3 rounded-2xl border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-base font-bold">
              {activeMoment.kind === "moment"
                ? isEnglish
                  ? activeMoment.moment.labelEn
                  : activeMoment.moment.labelVi
                : t("birthdayTitle")}
            </h3>
            <button
              type="button"
              onClick={() => setActiveMoment(null)}
              aria-label={t("momentClose")}
              className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {activeMoment.kind === "moment"
              ? isEnglish
                ? activeMoment.moment.blurbEn
                : activeMoment.moment.blurbVi
              : t("birthdayBlurb", { date: activeMoment.dateText })}
          </p>
          <p className="mt-2 text-xs font-medium">
            {t("momentViewing", {
              place: observer.label,
              when: formatDateTimeInTz(tz, time, locale),
            })}
          </p>
          {activeMoment.kind === "birthday" && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("birthdayCaptureHint")}
            </p>
          )}
          <p className="mt-3 border-t pt-2 text-[11px] leading-relaxed text-muted-foreground">
            {t("momentApproxNote")}
          </p>
        </div>
      )}
    </div>
  );
}
