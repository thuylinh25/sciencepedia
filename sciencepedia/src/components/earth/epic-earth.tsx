"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";

import { EPIC_LIST_URL, EPIC_ORIGIN } from "@/lib/epic";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import { Button } from "@/components/ui/button";

/**
 * Trái Đất toàn cảnh từ camera EPIC trên vệ tinh DSCOVR.
 *
 * DSCOVR đứng ở điểm Lagrange L1, cách Trái Đất 1,5 triệu km trên đường nối
 * Trái Đất với Mặt Trời, nên nó luôn nhìn thấy đúng nửa đang được chiếu sáng.
 * Mỗi ngày EPIC gửi về hơn chục ảnh của cùng một bán cầu ở các thời điểm khác
 * nhau; ghép chúng lại thì thấy Trái Đất tự quay.
 */

type EpicImage = {
  identifier: string;
  caption: string;
  image: string;
  /** Dạng "YYYY-MM-DD HH:MM:SS", giờ UTC */
  date: string;
};

type Frame = {
  identifier: string;
  url: string;
  /** Bản 7 KB cùng khuôn hình, lót trong lúc bản nét đang tải. */
  thumb: string;
  caption: string;
  /** Thời điểm chụp, đã parse */
  takenAt: Date;
};

type Status = "loading" | "ready" | "empty" | "error";

/**
 * Chu kỳ đổi khung hình, mili giây.
 *
 * 250 ms là con số ban đầu và nó gây chóng mặt thật, vì lý do nằm ở khoảng
 * cách giữa hai khung chứ không ở tốc độ phát: EPIC chụp một đến hai giờ một
 * lần, nên mỗi khung Trái Đất đã quay thêm 15–30 độ. Phát chúng cách nhau
 * 250 ms là khoảng 100 độ mỗi giây — nhanh gấp hơn hai nghìn lần thực tế, và
 * mắt đọc ra cú giật chứ không ra chuyển động.
 *
 * Đã hạ hai lần: 250 → 900 → 1600. Ở 900 ms vẫn còn 25 độ mỗi giây, nhanh
 * gấp hơn sáu trăm lần thực tế và vẫn bị báo là chóng mặt.
 *
 * Đã hạ ba lần: 250 → 900 → 1600 → 2600. Ở 1600 ms (14 độ mỗi giây, một
 * vòng 13 khung hết 21 giây) vẫn còn bị báo là chuyển cảnh gấp.
 *
 * 2600 ms cho khoảng 8 độ mỗi giây, một vòng hết 34 giây. Vẫn không phải tốc
 * độ thật — một vòng đúng tỉ lệ mất 24 giờ — nhưng đủ chậm để mắt bám được
 * một đám mây từ khung này sang khung sau.
 *
 * Con số này đi CẶP với thời lượng hoà hình ở dưới (xem class
 * `duration-[1200ms]` trên thẻ ảnh): hoà hình phải nằm trong khoảng một phần
 * ba tới một nửa chu kỳ. Ngắn hơn thì vẫn đọc ra cú cắt; dài hơn nửa chu kỳ
 * thì khung thứ ba hiện trước khi khung thứ nhất tắt hẳn và quả cầu nhoè.
 * Đổi một trong hai số mà quên số kia là hỏng đúng thứ vừa sửa.
 */
const FRAME_MS = 2600;

/**
 * Tuổi của TẤM ẢNH đang xem.
 *
 * Trang mang tên "nhìn từ điểm L1" chứ không còn là "thời gian thực", và cái
 * tên đó đổi vì một lý do đo được: EPIC chụp liên tục nhưng NASA phát hành
 * chậm — lúc kiểm ngày 11/09/2026 thì bộ ảnh mới nhất là của 08/09, tức đã
 * 3,3 ngày tuổi, và bộ enhanced còn cũ hơn một ngày nữa.
 *
 * Dòng này nói ra con số đó thay vì để người đọc tự suy từ ngày chụp. Không
 * có nó thì "Ngày chụp 08/09" nằm cạnh một trang nói "thời gian thực" là hai
 * thông tin mâu thuẫn nhau mà không ai hoà giải.
 */
function formatAge(takenAt: Date, vi: boolean): string {
  const hours = (Date.now() - takenAt.getTime()) / 3600000;
  if (hours < 1) return vi ? "dưới một giờ" : "under an hour";
  if (hours < 48) {
    const rounded = Math.round(hours);
    return vi ? `${rounded} giờ` : `${rounded} hours`;
  }
  const days = Math.round(hours / 24);
  return vi ? `${days} ngày` : `${days} days`;
}

/** Cache còn hiệu lực bao lâu. EPIC cập nhật vài giờ một lần. */
const CACHE_TTL_MS = 3 * 60 * 60 * 1000;

const CACHE_KEY = "sciencepedia:epic-natural:v1";

/**
 * Hai đường lấy dữ liệu, thử theo thứ tự.
 *
 * `api.nasa.gov` là cổng chính thức nhưng `DEMO_KEY` bị chặn ở 30 lượt mỗi
 * giờ trên mỗi địa chỉ IP — và vì đây là fetch từ trình duyệt người đọc, một
 * văn phòng dùng chung IP sẽ đốt hết hạn mức đó trong vài phút, rồi cổng trả
 * về trang HTML lỗi chứ không phải JSON.
 *
 * `epic.gsfc.nasa.gov` là chính máy chủ phát dữ liệu, không đòi khoá và
 * không có hạn mức ấy — để nó đi đầu. Đo 2026-12-07: đường qua cổng
 * `api.nasa.gov` nay chỉ trả 302 quay về đúng
 * `epic.gsfc.nasa.gov/api/natural`, nên đi qua cổng chỉ tốn thêm một
 * vòng chuyển hướng, chưa kể hạn mức DEMO_KEY ở trên. Giữ cổng làm
 * đường dự phòng; có khoá thật thì đặt \`NEXT_PUBLIC_NASA_API_KEY\`.
 */
const ENDPOINTS = [
  EPIC_LIST_URL,
  `https://api.nasa.gov/EPIC/api/natural/images?api_key=${
    process.env.NEXT_PUBLIC_NASA_API_KEY ?? "DEMO_KEY"
  }`,
];

/**
 * Dựng URL ảnh từ một bản ghi EPIC.
 *
 * Kho ảnh xếp theo ngày chụp, và ngày đó nằm trong chính trường `date` chứ
 * không ở đâu khác — nên phải tách từ chuỗi đó, không được lấy ngày hôm nay:
 * ảnh mới nhất thường là của hôm qua theo giờ UTC.
 *
 * Dùng bản `jpg` (1024 px) chứ không phải `png` (2048 px). Khối này preload
 * TOÀN BỘ khung hình trước khi chạy, mà 13 ảnh png là 8,8 MB — trên 4G đó là
 * nửa phút chờ và một khoản dữ liệu không xin phép. Bản jpg là 2,7 MB cho cả
 * loạt, và ở khung rộng nhất 520 px thì 1024 px đã thừa nét.
 */
function buildImageUrl(
  image: EpicImage,
  variant: "jpg" | "thumbs" = "jpg",
): string {
  const [datePart] = image.date.split(" ");
  const [year, month, day] = datePart.split("-");
  return `${EPIC_ORIGIN}/archive/natural/${year}/${month}/${day}/${variant}/${image.image}.jpg`;
}

/** "YYYY-MM-DD HH:MM:SS" của NASA là giờ UTC; chuỗi trần thì JS đoán sai múi. */
function parseEpicDate(date: string): Date {
  return new Date(`${date.replace(" ", "T")}Z`);
}

function formatDateUtc(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatTimeUtc(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date);
}

/** Chỉ giữ ảnh của ngày mới nhất trong danh sách trả về. */
function latestDayOnly(images: EpicImage[]): EpicImage[] {
  if (images.length === 0) return [];
  const days = images.map((item) => item.date.split(" ")[0]);
  const newest = days.reduce((a, b) => (a > b ? a : b));
  return images
    .filter((item) => item.date.startsWith(newest))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function isEpicImage(value: unknown): value is EpicImage {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.identifier === "string" &&
    typeof record.image === "string" &&
    typeof record.date === "string"
  );
}

function readCache(): EpicImage[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { savedAt, images } = parsed as {
      savedAt?: unknown;
      images?: unknown;
    };
    if (typeof savedAt !== "number" || Date.now() - savedAt > CACHE_TTL_MS) {
      return null;
    }
    if (!Array.isArray(images) || !images.every(isEpicImage)) return null;
    return images;
  } catch {
    // Cửa sổ riêng tư, dung lượng đầy, JSON hỏng — mọi trường hợp đều chỉ có
    // nghĩa là "không có cache", không phải lỗi đáng báo cho người đọc.
    return null;
  }
}

function writeCache(images: EpicImage[]): void {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), images }),
    );
  } catch {
    // Ghi cache hỏng thì thôi, không ảnh hưởng gì tới việc hiển thị.
  }
}

async function fetchEpic(signal: AbortSignal): Promise<EpicImage[]> {
  let lastError: unknown = null;

  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, { signal });
      if (!response.ok) {
        lastError = new Error(`HTTP ${response.status}`);
        continue;
      }
      const payload: unknown = await response.json();
      if (Array.isArray(payload) && payload.every(isEpicImage)) {
        return payload;
      }
      lastError = new Error("Dữ liệu trả về không đúng dạng");
    } catch (error) {
      if (signal.aborted) throw error;
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Không tải được");
}

/** Nạp sẵn một ảnh. Ảnh hỏng cũng resolve: một khung thiếu không đáng chặn cả loạt. */
function preload(url: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => resolve();
    image.onerror = () => resolve();
    image.src = url;
  });
}

export function EpicEarth({ locale = "vi" }: { locale?: string }) {
  const reducedMotion = usePrefersReducedMotion();
  const [status, setStatus] = useState<Status>("loading");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [attempt, setAttempt] = useState(0);
  // TOOL-14: Save-Data — chỉ nạp khung đầu, phần còn lại (~3 MB) chỉ
  // tải khi người đọc bấm phát/tua. `loaded` là tập khung đã nạp;
  // khung chưa nạp không vào DOM nên trình duyệt không tự tải.
  const [saveData, setSaveData] = useState(false);
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(new Set());
  const loadedRef = useRef<ReadonlySet<number>>(new Set());
  // Đã nạp đủ mọi khung vào bộ nhớ đệm hay chưa. Khung đầu hiện ngay
  // khi nó tải xong (xem hiệu ứng tải dữ liệu); vòng quay chỉ bắt đầu
  // khi cờ này bật, để không có khung trắng giữa vòng quay.
  const [allLoaded, setAllLoaded] = useState(false);

  const vi = locale !== "en";

  // ------------------------------------------------------------ Tải dữ liệu
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const run = async () => {
      setStatus("loading");
      setAllLoaded(false);

      try {
        const cached = readCache();
        const images = cached ?? (await fetchEpic(controller.signal));
        if (cancelled) return;
        if (!cached) writeCache(images);

        const day = latestDayOnly(images);
        if (day.length === 0) {
          setStatus("empty");
          return;
        }

        const built: Frame[] = day.map((item) => ({
          identifier: item.identifier,
          url: buildImageUrl(item),
          thumb: buildImageUrl(item, "thumbs"),
          caption: item.caption,
          takenAt: parseEpicDate(item.date),
        }));

        /*
         * Hiện khung đầu NGAY khi nó tải xong; các khung còn lại nạp
         * nền phía sau. Trước đây khối này chờ đủ cả loạt (13 khung,
         * ~3,3 MB) mới hiện bất cứ thứ gì: người đọc nhìn vòng xoay chờ
         * và bảng thông số trống "—" suốt nhiều giây (Linh báo
         * 2026-12-07 "load ảnh bị chậm"). Cam kết cũ vẫn giữ nguyên ở
         * phía vòng quay: chỉ khi MỌI khung đã nằm trong bộ nhớ đệm
         * (cờ allLoaded) thì vòng quay mới bắt đầu, nên không có khung
         * trắng giữa vòng quay — thứ thay đổi chỉ là khung đầu và bảng
         * thông số không còn phải chờ cả loạt.
         */
        /*
         * Từ 2026-12-25 số liệu và ảnh nhỏ (thumbs, 7 KB) hiện ngay khi có
         * danh sách, không đợi bản nét của khung đầu: máy chủ NASA mất gần
         * hai giây cho bản nét, và quãng đó là một khung tròn trống.
         */
        loadedRef.current = new Set();
        setLoaded(loadedRef.current);
        setFrames(built);
        setIndex(0);
        setStatus("ready");

        await preload(built[0].url);
        if (cancelled) return;
        loadedRef.current = new Set([0]);
        setLoaded(loadedRef.current);

        const connection = (
          navigator as Navigator & { connection?: { saveData?: boolean } }
        ).connection;
        if (connection?.saveData) {
          // Tiết kiệm dữ liệu: dừng ở khung đầu, không nạp nền cả
          // loạt. Bấm phát/tua mới nạp tiếp (loadRest/ensureFrame).
          setSaveData(true);
          setPlaying(false);
          return;
        }

        await Promise.all(built.slice(1).map((frame) => preload(frame.url)));
        if (cancelled) return;
        loadedRef.current = new Set(built.map((_, i) => i));
        setLoaded(loadedRef.current);
        setAllLoaded(true);
      } catch (error) {
        if (cancelled || controller.signal.aborted) return;
        console.error("[epic] không tải được ảnh EPIC:", error);
        setStatus("error");
      }
    };

    void run();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [attempt]);

  // Giảm chuyển động: mở ở trạng thái dừng (TOOL-14) — vòng khung tự
  // chạy là chuyển động không được yêu cầu; bấm phát vẫn chạy được.
  useEffect(() => {
    if (reducedMotion) setPlaying(false);
  }, [reducedMotion]);

  // ---------------------------------------------------------- Chạy khung hình
  useEffect(() => {
    if (status !== "ready" || !playing || !allLoaded || frames.length < 2)
      return;

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % frames.length);
    }, FRAME_MS);

    return () => window.clearInterval(timer);
  }, [status, playing, allLoaded, frames.length]);

  /** Nạp một khung theo yêu cầu (tua/bước khi Save-Data). */
  const ensureFrame = useCallback(
    async (target: number) => {
      if (loadedRef.current.has(target) || !frames[target]) return;
      await preload(frames[target].url);
      loadedRef.current = new Set(loadedRef.current).add(target);
      setLoaded(loadedRef.current);
      if (loadedRef.current.size >= frames.length) setAllLoaded(true);
    },
    [frames],
  );

  /** Nạp toàn bộ khung còn lại — chỉ khi người đọc bấm phát. */
  const loadRest = useCallback(async () => {
    const missing = frames
      .map((frame, i) => ({ frame, i }))
      .filter(({ i }) => !loadedRef.current.has(i));
    await Promise.all(missing.map(({ frame }) => preload(frame.url)));
    loadedRef.current = new Set(frames.map((_, i) => i));
    setLoaded(loadedRef.current);
    setAllLoaded(true);
  }, [frames]);

  const step = useCallback(
    (delta: number) => {
      if (frames.length === 0) return;
      const target = (index + delta + frames.length) % frames.length;
      void ensureFrame(target).then(() => setIndex(target));
    },
    [frames.length, index, ensureFrame],
  );

  const togglePlay = useCallback(() => {
    if (!playing && !allLoaded) {
      // Phát khi chưa nạp đủ (Save-Data): nạp nốt rồi mới chạy vòng.
      void loadRest().then(() => setPlaying(true));
      return;
    }
    setPlaying((value) => !value);
  }, [playing, allLoaded, loadRest]);

  const current = frames[index];

  return (
    <section className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#0a1730] via-[#050a18] to-stage-abyss p-6 sm:p-8">
      <header className="max-w-2xl">
        {/* Không còn h2 ở đây (quét mobile 2026-12-08, L9): nó lặp nguyên
            văn H1 của trang ("Trái Đất nhìn từ điểm L1") ngay dưới đoạn mở
            đầu. Trang đã có H1; đoạn mô tả dưới tự đứng được. Không emoji
            trong tiêu đề (Hallmark gate 30a) — ảnh EPIC thật ngay dưới là
            hình ảnh của mục này. */}
        <p className="text-sm leading-relaxed text-white/70">
          {vi
            ? "Hình ảnh toàn cảnh Trái Đất do camera EPIC trên vệ tinh DSCOVR ghi lại từ điểm Lagrange L1, cách đây 1,5 triệu km."
            : "Full-disk images of Earth from the EPIC camera aboard DSCOVR, taken from the L1 Lagrange point 1.5 million km away."}
        </p>
      </header>

      <div className="mt-7 grid items-center gap-8 lg:grid-cols-[auto_1fr]">
        {/* ------------------------------------------------------ Quả cầu */}
        <div className="mx-auto w-[min(280px,80vw)] sm:w-[320px] lg:w-[440px] xl:w-[500px]">
          <div className="relative aspect-square">
            {/* Quầng sáng nằm ở phần tử riêng phía sau, không phải box-shadow
                của khung ảnh: khung có overflow-hidden nên bóng đổ ra ngoài
                sẽ bị chính nó cắt mất. */}
            <div
              aria-hidden
              className="absolute inset-[-12%] rounded-full bg-[radial-gradient(circle,rgba(56,160,255,0.28),transparent_62%)] motion-safe:animate-[epic-glow_7s_ease-in-out_infinite]"
            />

            {/* Tâm đĩa cố định (Linh báo 2026-12-22 đĩa trôi xuống): không
                animation dịch chuyển trên khung đĩa; chuyển khung chỉ hoà
                mờ độ mờ, vị trí/kích thước không đổi. Quầng sáng phía sau
                vẫn thở được vì nó không mang đĩa theo. */}
            <div className="relative size-full overflow-hidden rounded-full shadow-[0_28px_80px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
              {status === "ready" && !allLoaded && frames[0] && index === 0 && (
                <Image
                  key={frames[0].thumb}
                  src={frames[0].thumb}
                  alt=""
                  fill
                  unoptimized
                  priority
                  className="scale-[1.36] object-cover blur-[3px]"
                />
              )}
              {status === "ready" &&
                frames.map((frame, i) =>
                  !loaded.has(i) ? null : (
                  /*
                   * Mọi khung cùng nằm trong DOM, chỉ đổi độ mờ. Đổi `src`
                   * của một thẻ ảnh duy nhất sẽ có một nhịp giải mã giữa hai
                   * khung, và ở 250 ms thì nhịp đó thành cái giật thấy rõ.
                   *
                   * `unoptimized` là bắt buộc chứ không phải bỏ qua tối ưu:
                   * phần preload nạp đúng URL gốc của NASA, còn bộ tối ưu ảnh
                   * sẽ phát ra một URL khác — hai URL khác nhau thì bộ nhớ
                   * đệm không khớp và toàn bộ công preload thành vô ích.
                   */
                  <Image
                    key={frame.identifier}
                    src={frame.url}
                    alt={
                      i === index
                        ? vi
                          ? `Trái Đất chụp lúc ${formatTimeUtc(frame.takenAt)} UTC`
                          : `Earth at ${formatTimeUtc(frame.takenAt)} UTC`
                        : ""
                    }
                    fill
                    unoptimized
                    sizes="(min-width: 1280px) 500px, (min-width: 1024px) 440px, (min-width: 640px) 320px, 80vw"
                    priority={i === 0}
                    aria-hidden={i !== index}
                    /*
                     * Phóng 1,36 lần. Đo trên ảnh EPIC thật thì đĩa Trái Đất
                     * chỉ chiếm 73,8% bề ngang khung 1080 px, phần còn lại là
                     * khoảng đen. Không phóng thì khung tròn hiện ra một quầng
                     * đen dày quanh quả cầu, và người xem đọc quầng đó là một
                     * phần của thiết kế chứ không phải lề của tấm ảnh.
                     */
                    /*
                     * Hoà mờ 700 ms, gần nửa chu kỳ 1600 ms giữa hai khung.
                     *
                     * Ở 300 ms thì mỗi khung đứng yên 1,3 giây rồi đổi gần
                     * như tức thì — mắt đọc ra một chuỗi ảnh rời chứ không ra
                     * chuyển động. Hoà mờ dài gần nửa chu kỳ thì luôn có hai
                     * khung chồng nhau ở giữa, và chỗ chồng đó chính là thứ
                     * lấp vào khoảng trống 15–30 độ mà EPIC bỏ qua giữa hai
                     * lần chụp.
                     *
                     * Không dài hơn nửa chu kỳ: quá nửa thì khung thứ ba bắt
                     * đầu hiện trước khi khung thứ nhất tắt hẳn, và ba lớp
                     * chồng nhau cho ra một quả cầu nhoè.
                     *
                     * 1200 ms trên chu kỳ 2600 ms là 46% — sát trần ấy mà
                     * chưa chạm. Cặp cũ là 700/1600, tức 44%: cùng tỉ lệ,
                     * nhưng cả hai vế đều ngắn hơn nên mắt vẫn đọc ra nhịp
                     * cắt. Thứ đổi ở lượt này là ĐỘ DÀI tuyệt đối, không phải
                     * tỉ lệ.
                     *
                     * `ease-in-out` thay `ease-linear`: hoà tuyến tính đi qua
                     * mốc 50/50 với tốc độ tối đa, và đúng ở mốc đó hai khung
                     * cùng mờ một nửa — chỗ hình nhoè nhất. Đường cong chậm
                     * lại ở hai đầu và lướt nhanh qua giữa, nên quãng nhoè
                     * ngắn đi mà tổng thời gian vẫn dài ra.
                     */
                    className="scale-[1.36] object-cover transition-opacity duration-[1200ms] ease-in-out motion-reduce:transition-none"
                    style={{ opacity: i === index ? 1 : 0 }}
                  />
                  ),
                )}

              {status !== "ready" && (
                <div className="grid size-full place-items-center bg-[#040914]">
                  {status === "loading" && (
                    <Loader2
                      className="size-8 animate-spin text-sky-300/70"
                      aria-label={vi ? "Đang tải" : "Loading"}
                    />
                  )}
                  {status === "empty" && (
                    <div className="px-8 text-center">
                      <p className="text-sm text-white/70">
                        {vi
                          ? "Hiện chưa có dữ liệu hình ảnh Trái Đất."
                          : "No Earth imagery is available right now."}
                      </p>
                      <Button
                        type="button"
                        variant="stage-ghost"
                        onClick={() => setAttempt((n) => n + 1)}
                        className="mt-3 gap-2 border border-white/20 bg-white/10 px-4 text-sm font-medium hover:bg-white/20"
                      >
                        <RotateCcw className="size-4" aria-hidden />
                        {vi ? "Thử lại" : "Try again"}
                      </Button>
                    </div>
                  )}
                  {status === "error" && (
                    <AlertTriangle
                      className="size-8 text-amber-400"
                      aria-hidden
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------- Số liệu và nút */}
        <div className="min-w-0">
          {status === "error" ? (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5 p-5">
              <p className="text-sm leading-relaxed text-white/75">
                {/* Không khẳng định nguyên nhân (quét mobile 2026-12-08,
                    L9): bản cũ đổ chắc cho hạn mức DEMO_KEY kể cả khi lỗi
                    thật là mất mạng — request còn chưa gửi được. Nay nói
                    cả hai khả năng và khuyên thử lại. */}
                {vi
                  ? "Không tải được dữ liệu từ NASA. Có thể do kết nối mạng, hoặc cổng api.nasa.gov đang giới hạn lượt truy cập (30 lượt mỗi giờ cho mỗi địa chỉ IP khi dùng khoá DEMO_KEY) — hãy thử lại sau ít phút."
                  : "Could not load data from NASA. This may be a network problem, or the api.nasa.gov gateway may be rate-limiting requests (30 per hour per IP address on the DEMO_KEY) — please try again in a few minutes."}
              </p>
              <Button
                type="button"
                variant="stage-ghost"
                onClick={() => setAttempt((n) => n + 1)}
                className="mt-4 gap-2 border border-white/20 bg-white/10 px-4 text-sm font-medium hover:bg-white/20"
              >
                <RotateCcw className="size-4" aria-hidden />
                {vi ? "Thử lại" : "Try again"}
              </Button>
            </div>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {(
                  [
                    [
                      vi ? "Ngày chụp" : "Date",
                      current ? formatDateUtc(current.takenAt, locale) : "—",
                    ],
                    [
                      vi ? "Thời gian chụp" : "Time",
                      current ? `${formatTimeUtc(current.takenAt)} UTC` : "—",
                    ],
                    [vi ? "Nguồn" : "Source", "NASA EPIC"],
                    [vi ? "Vệ tinh" : "Spacecraft", "DSCOVR"],
                    [vi ? "Thiết bị" : "Instrument", "EPIC Camera"],
                    [
                      vi ? "Số khung hình" : "Frames",
                      frames.length > 0 ? String(frames.length) : "—",
                    ],
                    [
                      vi ? "Ảnh đã cũ" : "Image age",
                      current ? formatAge(current.takenAt, vi) : "—",
                    ],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-white/70">{label}</dt>
                    {/* `tabular-nums` giữ bề rộng chữ số cố định: không có nó
                        thì hàng số nhích ngang mỗi 250 ms theo đồng hồ. */}
                    <dd className="mt-0.5 font-mono text-white/90 tabular-nums">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 flex items-center gap-2">
                {(
                  [
                    {
                      key: "prev",
                      icon: ChevronLeft,
                      label: vi ? "Khung hình trước" : "Previous frame",
                      onClick: () => step(-1),
                    },
                    {
                      key: "toggle",
                      icon: playing ? Pause : Play,
                      label: playing
                        ? vi
                          ? "Tạm dừng"
                          : "Pause"
                        : vi
                          ? "Phát"
                          : "Play",
                      onClick: togglePlay,
                    },
                    {
                      key: "next",
                      icon: ChevronRight,
                      label: vi ? "Khung hình sau" : "Next frame",
                      onClick: () => step(1),
                    },
                  ] as const
                ).map(({ key, icon: Icon, label, onClick }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={onClick}
                    disabled={status !== "ready"}
                    aria-label={label}
                    title={label}
                    className="max-lg:min-h-11 max-lg:min-w-11 inline-flex size-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/85 transition-colors hover:border-white/35 hover:bg-white/15 hover:text-white focus-visible:ring-[3px] focus-visible:ring-sky-400/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
                  >
                    <Icon className="size-4" aria-hidden />
                  </button>
                ))}

                {status === "ready" && frames.length > 1 && (
                  <span className="ml-2 font-mono text-xs text-white/70 tabular-nums">
                    {index + 1}/{frames.length}
                  </span>
                )}
              </div>

              {/* Tua khung hình (TOOL-14): tới thẳng giờ muốn xem thay
                  vì bấm từng bước. Tua thì dừng vòng tự chạy. */}
              {status === "ready" && frames.length > 1 && (
                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={frames.length - 1}
                    step={1}
                    value={index}
                    aria-label={
                      vi ? "Tua khung hình theo thời gian chụp" : "Scrub frames by capture time"
                    }
                    onChange={(event) => {
                      const target = Number(event.target.value);
                      setPlaying(false);
                      void ensureFrame(target).then(() => setIndex(target));
                    }}
                    className="min-h-11 w-full cursor-pointer accent-sky-300"
                  />
                  <span className="shrink-0 font-mono text-xs text-white/70 tabular-nums">
                    {current ? `${formatTimeUtc(current.takenAt)} UTC` : ""}
                  </span>
                </div>
              )}

              {saveData && status === "ready" && !allLoaded && (
                <p className="mt-2 text-xs leading-relaxed text-white/70">
                  {vi
                    ? "Chế độ tiết kiệm dữ liệu đang bật nên chỉ khung đầu được tải. Bấm phát để tải các khung còn lại (khoảng 3 MB)."
                    : "Data saver is on, so only the first frame was loaded. Press play to load the remaining frames (about 3 MB)."}
                </p>
              )}

              {current?.caption && (
                <p className="mt-5 text-xs leading-relaxed text-white/70">
                  {current.caption}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
