"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  Info,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";

import { useAladin, type SkyView } from "@/hooks/use-aladin";
import { cn } from "@/lib/utils";
import {
  AUTO_ROTATE_RESUME_DELAY_MS,
  useAutoRotate,
} from "@/lib/hooks/use-auto-rotate";
import { Button } from "@/components/ui/button";

/**
 * Lớp duy nhất trong dự án chạm vào `window.A`.
 *
 * KHÔNG import file này bằng `import` tĩnh ở bất cứ đâu ngoài lệnh
 * `dynamic()` trong `aladin-viewer.tsx`. Import tĩnh sẽ kéo module này vào
 * chunk của route và phá đúng thứ nó sinh ra để bảo vệ: người đọc không mở
 * bản đồ thì không tải một byte nào của nó.
 */
export function AladinCanvas({
  view,
  label,
  onClose,
  fullscreenInfo,
  crumbRoot,
  crumbCurrent,
  openFullscreen,
  canSpin,
  showFullscreenToggle,
}: {
  view: SkyView;
  /** Nhãn cho trình đọc màn hình — canvas WebGL tự nó không mô tả được gì */
  label: string;
  /**
   * Đóng bản đồ và trả khung về tấm bìa. Chỉ truyền khi bản đồ được mở bằng
   * một cú bấm — người đã tự mở thì phải tự đóng được.
   */
  onClose?: () => void;
  /**
   * Thông tin về thiên thể, chỉ hiện khi ở TOÀN MÀN HÌNH.
   *
   * Trong thẻ thì đã có sẵn tên, số đo và mô tả ngay dưới khung, nên vẽ lại
   * là thừa. Toàn màn hình thì khung `position: fixed` phủ kín cửa sổ và
   * nuốt hết phần chữ đó — người xem còn lại một quả cầu không tên.
   */
  fullscreenInfo?: ReactNode;
  /**
   * Breadcrumb thay cho một mũi tên trơ trọi.
   *
   * Mũi tên nói được "lùi lại" nhưng không nói lùi về đâu, và ở toàn màn hình
   * thì không còn gì trên màn hình để đoán. Breadcrumb nói cả hai: đang đứng ở
   * đâu, và bấm thì về đâu. Nó cũng là khung chịu được việc sau này có thêm
   * cấp — thiên thể rồi tới đặc điểm bề mặt — mà không phải nghĩ lại từ đầu.
   */
  crumbRoot?: string;
  crumbCurrent?: string;
  /** Mở thẳng ở chế độ toàn màn hình — xem `useAladin` */
  openFullscreen?: boolean;
  /**
   * Cho bật tự quay. Chỉ bật ở bề mặt thiên thể: xoay một bản đồ bầu trời
   * theo kinh độ không có nghĩa vật lý nào, nó chỉ trôi ngang qua các chòm
   * sao.
   */
  canSpin?: boolean;
  /**
   * Nút phóng to/thu nhỏ ở góc trên phải.
   *
   * Mặc định TẮT, và mặc định ấy có lý do. Thư viện ảnh bề mặt hành tinh mở
   * thẳng ở chế độ toàn màn hình ngay khi bấm vào bìa, nên ở đó nút này chỉ
   * còn một việc — thoát ra khung nhỏ trong thẻ, trạng thái không ai muốn
   * tới. Đó cũng là lý do `showFullscreenControl` của Aladin bị tắt.
   *
   * Trang bản đồ bầu trời thì ngược lại: khung là một ô nhúng giữa trang, và
   * thứ người ta làm trong đó — dò tìm, phóng to, đổi khảo sát — cần chỗ.
   */
  showFullscreenToggle?: boolean;
}) {
  const t = useTranslations("sky");
  const {
    containerRef,
    status,
    errorKind,
    stalled,
    isFullscreen,
    toggleFullscreen,
    goTo,
    panTo,
    centre,
    fov,
    setSurvey,
    retry,
  } = useAladin({
    enabled: true,
    initialView: view,
    fullscreen: openFullscreen,
  });

  /**
   * Bảng thông tin mở sẵn hay không.
   *
   * Trên màn hình rộng thì mở: bảng nằm ở lề trái, còn quả cầu nằm giữa, hai
   * thứ không tranh chỗ nhau.
   *
   * Trên điện thoại thì đóng. Ở đó khung bề mặt thiên thể bị CSS ép về hình
   * vuông rộng bằng cả màn hình (xem `.aladin-body-view`), nên bất cứ thứ gì
   * rộng hơn một nút đều nằm đè lên chính quả cầu. Mở sẵn nghĩa là người mở
   * bản đồ ra thì thấy một bảng chữ, không thấy bản đồ.
   *
   * Đọc bề rộng một lần lúc mount thay vì dùng media query trong CSS, vì đây
   * là trạng thái BAN ĐẦU chứ không phải cách hiển thị: người dùng điện thoại
   * mở bảng ra rồi xoay ngang máy thì bảng phải vẫn mở.
   */
  const [infoOpen, setInfoOpen] = useState(true);

  useEffect(() => {
    setInfoOpen(window.matchMedia("(min-width: 640px)").matches);
  }, []);

  // Mặc định tự xoay ở bề mặt thiên thể (Linh 2026-12-15); giảm
  // chuyển động/Save-Data mặc định tắt, bấm tay ghi đè được, 55s tự
  // dừng (DELTA-C1/C4 — useAutoRotate).
  const { spinning: effectiveSpinning, toggle: toggleSpinning } =
    useAutoRotate();
  // DELTA-C2: đang kéo/chụm/cuộn thì vòng quay phải nhường tay —
  // trước đây interval 60ms vẫn pan trong lúc kéo, tranh với người
  // xem ngay lần kéo đầu tiên. Thả tay xong chờ 4s rảnh mới quay
  // tiếp (mỗi wheel/pointer mới đặt lại đồng hồ rảnh).
  const [interactionPaused, setInteractionPaused] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);

  /**
   * Tự quay bằng cách dịch tâm khung nhìn theo kinh độ.
   *
   * Aladin không có API quay, nhưng ở chế độ bề mặt thiên thể thì dịch tâm
   * theo kinh độ CHÍNH LÀ quay quả cầu — kinh độ là toạ độ quanh trục.
   *
   * ## Vì sao KHÔNG đọc ngược vị trí mỗi nhịp
   *
   * Bản cũ mỗi 60 ms đọc `centre()` rồi cộng 0,18° vào kết quả vừa đọc. Nó
   * giả định `gotoRaDec` đặt tâm tức thời, nên đọc ra luôn bằng thứ vừa
   * ghi. Không đúng: Aladin nội suy chuyển động, nên phép đọc rơi vào giữa
   * một cú bay còn đang chạy và trả về một vị trí dở dang. Bước kế tiếp cộng
   * lên một con số sai, sinh bước dài ngắn thất thường, và lệnh mới lại cắt
   * ngang lệnh cũ.
   *
   * Ở khung rộng 180° thì 0,18° quá nhỏ để thấy sai lệch. PHÓNG TO rồi bật
   * tự quay thì cùng sai lệch ấy chiếm vài phần trăm bề ngang mỗi nhịp, và
   * nó hiện ra đúng như người dùng báo: mô hình rung lắc mạnh.
   *
   * Nay kinh độ là một biến đếm do chính effect này giữ, và nó ĐỌC vị trí
   * thật đúng hai trường hợp: nhịp đầu tiên, và ngay sau khi người xem chạm
   * vào khung (`pointerdown` hoặc `wheel`, xem `touchedRef` ở trên). Ý định
   * của bản cũ được giữ — kéo giữa lúc đang quay thì quay tiếp từ chỗ vừa
   * kéo — mà không còn vòng phản hồi.
   *
   * Lượt sửa đầu dùng NGƯỠNG LỆCH thay cho cờ chạm: đọc vị trí thật mỗi
   * nhịp, và coi "lệch quá 1,5° so với lệnh vừa gửi" là dấu hiệu người xem
   * đã kéo. Cách đó vẫn rung, và rung đúng lúc PHÓNG TO GIỮA KHI ĐANG QUAY.
   * Lý do: phóng to làm Aladin dịch tâm khung thật, cú dịch ấy vượt ngưỡng,
   * biến đếm bị kéo ngược về vị trí đang nội suy dở, rồi lại chạy tới —
   * chính là vòng phản hồi cũ quay lại dưới một cái tên khác. Một ngưỡng đo
   * trên đại lượng mà chính mình đang ghi thì không phân biệt được "người
   * dùng đổi" với "hệ thống chưa theo kịp".
   *
   * ## Vì sao bước phải tỉ lệ với mức phóng
   *
   * 0,18° mỗi 60 ms là 3 độ mỗi giây, một vòng hai phút — đo trên khung rộng
   * 180°. Cùng bước ấy trên khung đã phóng tới 18° thì bề mặt trôi nhanh gấp
   * mười lần và không ai theo kịp. Bước nhân với `fov/180` giữ cho tốc độ
   * TRÔI TRÊN MÀN HÌNH không đổi ở mọi mức phóng.
   *
   * Bản đầu đặt 0,55 (9 độ mỗi giây, một vòng 40 giây) và nó quá nhanh để
   * làm việc mà chuyển động này sinh ra: nhìn kỹ một vùng bề mặt khi nó đi
   * qua. Rồi 0,18 (3 độ mỗi giây, một vòng hai phút) — vẫn bị báo là nhanh.
   *
   * Nay 0,11: 1,8 độ mỗi giây, một vòng hơn ba phút. Lý do hai lần trước đều
   * hụt là vì tôi đo "có thấy nó quay không", còn người xem đo "có kịp nhìn
   * một vết đen từ lúc nó hiện ra ở rìa tới lúc vào giữa không". Vế sau đòi
   * chậm hơn hẳn, và ở mức này thì một điểm trên xích đạo mất chừng 50 giây
   * để đi từ rìa vào tâm — đủ để nhìn, và vẫn đủ nhanh để không ai tưởng
   * hình đứng yên.
   *
   * Quả cầu R3F ở `globe-scene.tsx` chỉnh cùng đợt và cùng tỉ lệ, để hai
   * đường vào khác nhau của cùng một thiên thể không quay hai tốc độ.
   */
  /**
   * Cờ "người xem vừa chạm vào khung".
   *
   * Đây là đường DUY NHẤT khiến vòng quay đọc lại vị trí thật. Xem chú thích
   * của effect quay bên dưới để biết vì sao không được dùng ngưỡng lệch.
   */
  const touchedRef = useRef(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const activePointers = new Set<number>();
    let resumeTimer: number | undefined;

    const scheduleResume = () => {
      window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        // Quay tiếp từ đúng chỗ người xem vừa kéo tới.
        touchedRef.current = true;
        setInteractionPaused(false);
      }, AUTO_ROTATE_RESUME_DELAY_MS);
    };

    const onPointerDown = (e: PointerEvent) => {
      touchedRef.current = true;
      activePointers.add(e.pointerId);
      window.clearTimeout(resumeTimer);
      setInteractionPaused(true);
    };
    const onPointerEnd = (e: PointerEvent) => {
      if (!activePointers.delete(e.pointerId)) return;
      // Chụm hai ngón: chỉ hẹn quay lại khi ngón cuối cùng rời khung.
      if (activePointers.size === 0) scheduleResume();
    };
    const onWheel = () => {
      touchedRef.current = true;
      setInteractionPaused(true);
      scheduleResume();
    };

    // `pointerdown` bắt cả chuột lẫn chạm (kéo + chụm); thả tay nghe
    // trên window vì ngón tay thường rời khung trước khi nhả.
    node.addEventListener("pointerdown", onPointerDown);
    node.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    return () => {
      window.clearTimeout(resumeTimer);
      node.removeEventListener("pointerdown", onPointerDown);
      node.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [containerRef, status]);

  useEffect(() => {
    if (!effectiveSpinning || interactionPaused || status !== "ready") return;

    /** Kinh độ effect này đang điều khiển. `null` = chưa đọc lần nào. */
    let longitude: number | null = null;
    /** Vĩ độ giữ nguyên: quay quanh trục, không trôi lên xuống. */
    let latitude = 0;

    const STEP_AT_FULL_DISC = 0.11;

    touchedRef.current = false;

    const timer = window.setInterval(() => {
      // Đọc vị trí thật CHỈ khi chưa có mốc, hoặc khi người xem vừa chạm vào
      // khung. Mọi nhịp khác chạy hoàn toàn từ biến đếm.
      if (longitude === null || touchedRef.current) {
        const actual = centre();
        if (!actual) return;
        [longitude, latitude] = actual;
        touchedRef.current = false;
      }

      const width = fov() ?? 180;
      const step = STEP_AT_FULL_DISC * Math.min(1, width / 180);

      longitude = (longitude + step + 360) % 360;
      panTo(longitude, latitude);
    }, 60);

    return () => window.clearInterval(timer);
  }, [effectiveSpinning, interactionPaused, status, centre, fov, panTo]);

  /**
   * Gợi ý "kéo để xoay", tự tắt.
   *
   * Hiện 4,5 giây rồi biến mất, và biến mất ngay khi người xem chạm vào khung
   * — lúc đó họ đã biết nó kéo được, nên câu nhắc trở thành thứ che mất chính
   * cái vừa được khám phá.
   */
  useEffect(() => {
    if (status !== "ready") return;
    setHintVisible(true);
    const timer = window.setTimeout(() => setHintVisible(false), 4500);
    return () => window.clearTimeout(timer);
  }, [status]);

  const dismissHint = useCallback(() => setHintVisible(false), []);

  // So sánh theo giá trị: cha render lại với cùng toạ độ là chuyện thường, mà
  // mỗi lần `goTo` thừa là một lượt yêu cầu ô tile mới.
  const appliedRef = useRef<string>(viewKey(view));

  useEffect(() => {
    if (status !== "ready") return;

    const key = viewKey(view);
    if (key === appliedRef.current) return;

    /* Đổi MỖI khảo sát thì chỉ đổi lớp ảnh, không đi qua `goTo`.

       `goTo` kéo theo `setFoV` tính từ `view.fovDeg` — mức phóng MẶC ĐỊNH
       của mục tiêu, chứ không phải mức người xem đang dùng. Mà việc người ta
       làm với bộ chọn khảo sát là so sánh cùng một vùng trời qua nhiều bước
       sóng: phóng sâu vào một vùng rồi bấm lần lượt DSS2 · 2MASS · AllWISE.
       Nếu mỗi lần bấm lại bị kéo về khung rộng ban đầu thì phép so sánh ấy
       không làm được. */
    const samePlace = placeKey(key) === placeKey(appliedRef.current);
    appliedRef.current = key;

    if (samePlace && view.survey) {
      setSurvey(view.survey);
      return;
    }

    goTo(view);
  }, [status, view, goTo, setSurvey]);

  return (
    <div className="absolute inset-0">
      {/* Aladin tự chèn canvas vào đây. React luôn coi div này là rỗng —
          xem phần dọn dẹp trong `useAladin`. */}
      <div
        ref={containerRef}
        role="application"
        aria-label={label}
        onPointerDown={dismissHint}
        onWheel={dismissHint}
        className="size-full"
      />

      {/* Nút phóng to/thu nhỏ, góc trên PHẢI.

          Trái đã có nút lùi và breadcrumb; chồng thêm vào đó là bắt mắt chọn
          giữa hai thứ ở cùng một chỗ. Phải thì trống — logo Aladin nằm ở góc
          dưới phải, cách xa.

          `z-20` chứ không `z-10`: ở toàn màn hình, khung là một lớp fixed phủ
          kín trang, và nút này phải nằm trên nó để còn bấm thoát ra được.

          Nhãn và tiêu đề đổi theo trạng thái — một nút "Toàn màn hình" khi
          đang ở toàn màn hình là nói sai việc nó sắp làm.

          Có viền sáng mờ và phóng nhẹ khi rê chuột: nút nằm trên ảnh bầu trời,
          mà ảnh đó chỗ đen chỗ sáng nên một nút chỉ có nền đen mờ sẽ chìm hẳn
          ở những vùng tối. Viền 1px giữ cho nó luôn có mép ở mọi nền. */}
      {showFullscreenToggle && status === "ready" && (
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
          title={isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
          className="absolute top-2 right-2 z-20 inline-flex items-center justify-center rounded-full bg-black/70 p-2.5 text-white ring-1 ring-white/15 backdrop-blur-glass-sm transition-[background-color,transform,box-shadow] hover:scale-105 hover:bg-black/90 hover:ring-white/40"
        >
          {isFullscreen ? (
            <Minimize2 className="size-4" aria-hidden />
          ) : (
            <Maximize2 className="size-4" aria-hidden />
          )}
        </button>
      )}

      {/*
        Ở toàn màn hình, khung Aladin là một lớp `position: fixed` đè lên cả
        trang (xem `.aladin-fullscreen` trong `globals.css`), nên nút này phải
        cố định và nằm cao hơn lớp đó. Trong thẻ thì nó chỉ là một nút góc.
      */}
      {/*
        Trong thẻ thì chỉ một nút lùi; breadcrumb để dành cho toàn màn hình.

        Ở trong thẻ, cả lưới thiên thể vẫn nằm ngay xung quanh, nên một đường
        dẫn nhắc "bạn đang ở Hệ Mặt Trời, mục Sao Kim" là nói lại thứ người
        xem đang nhìn thấy — và nó chiếm mất một góc của khung ảnh vốn đã nhỏ.
        Toàn màn hình thì ngược lại: khung phủ kín cửa sổ, không còn gì khác
        trên màn hình để định vị, nên lúc đó đường dẫn mới có việc để làm.
      */}
      {/* `!isFullscreen || status !== "ready"` chứ không chỉ `!isFullscreen`.

          `isFullscreen` khởi tạo bằng chính tuỳ chọn `fullscreen` (xem
          `use-aladin.ts`), nên nó đã là `true` ngay từ lần render ĐẦU — trước
          khi script Aladin tải xong và trước khi lớp `.aladin-fullscreen` được
          gắn vào DOM. Trong quãng đó khung vẫn nằm gọn trong thẻ.

          Không có vế thứ hai thì suốt quãng tải, cả nút này lẫn breadcrumb bên
          dưới đều biến mất, và người bấm nhầm không có đường lui nào. */}
      {onClose &&
        status !== "error" &&
        (!isFullscreen || status !== "ready") && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("backToList")}
            title={t("backToList")}
            className="absolute top-2 left-2 z-10 inline-flex items-center justify-center rounded-full bg-black/65 p-2 text-white backdrop-blur-glass-sm transition-colors hover:bg-black/85"
          >
            <ArrowLeft className="size-4" aria-hidden />
          </button>
        )}

      {/* Breadcrumb chỉ hiện khi ĐÃ toàn màn hình THẬT.

          Đây là lỗi đã thấy trên máy thật: `isFullscreen` bật `true` ngay lúc
          mount, nhưng khung Aladin còn đang tải và vẫn nằm trong thẻ. Kết quả
          là một breadcrumb `position: fixed` trôi lên góc trái trên cùng của
          trang, đè lên logo và thanh điều hướng, trong khi thẻ bên dưới vẫn
          quay vòng "Đang tải bản đồ bầu trời…".

          Hai lớp phủ `fixed` khác (bảng thông tin, nút mở lại) đã có sẵn điều
          kiện `status === "ready"`; chỗ này bị bỏ sót. */}
      {/* Nền sao nhấp nháy nhẹ quanh đĩa thiên thể (chỉ bề mặt thiên
          thể — canSpin; bản đồ bầu trời đã có sao thật). */}
      {canSpin && status === "ready" && isFullscreen && (
        <div
          aria-hidden
          className="aladin-starfield pointer-events-none fixed inset-0 z-fullscreen-backdrop"
        />
      )}

      {onClose && status === "ready" && isFullscreen && (
        <nav
          aria-label={
            crumbRoot ? `${crumbRoot} / ${crumbCurrent ?? ""}` : undefined
          }
          className="fixed top-4 left-4 z-fullscreen flex items-center gap-1.5 rounded-full bg-black/65 px-2 py-1.5 text-xs text-white backdrop-blur-glass-sm"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label={t("backToList")}
            title={t("backToList")}
            className="max-lg:min-h-11 inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 font-medium transition-colors hover:bg-white/15"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {crumbRoot}
          </button>

          {crumbCurrent && (
            <>
              <ChevronRight
                className="size-3.5 shrink-0 text-white/40"
                aria-hidden
              />
              <span aria-current="page" className="pr-1.5 text-white/70">
                {crumbCurrent}
              </span>
            </>
          )}
        </nav>
      )}

      {/* Ghim vào mép trái cửa sổ, không vào khung: ở chế độ bề mặt thiên thể
          khung bị CSS ép về hình vuông giữa màn hình (xem `.aladin-body-view`),
          nên mép trái của nó không phải mép trái của cái người xem đang nhìn. */}
      {fullscreenInfo && isFullscreen && status === "ready" && infoOpen && (
        /* Nền đặc hơn và viền sáng hơn bản đầu: bảng nằm trên ảnh bầu trời
           hoặc bề mặt hành tinh, và cả hai đều tối — ở bg-black/70 thì khối
           bảng gần như tan vào nền, chữ vẫn đọc được nhưng mắt không thấy đâu
           là mép bảng. slate-900 là xanh đen chứ không phải đen tuyệt đối,
           nên nó tách khỏi nền bằng sắc màu chứ không chỉ bằng độ sáng. */
        <div className="fixed top-16 left-4 z-fullscreen max-h-[calc(100dvh-6rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-white/[0.08] bg-stage-panel/85 p-4 text-white shadow-overlay backdrop-blur-glass-xl">
          <button
            type="button"
            onClick={() => setInfoOpen(false)}
            aria-label={t("close")}
            title={t("close")}
            className="absolute top-3 right-3 rounded-full p-1 text-white/50 after:absolute after:-inset-2.5 after:content-[''] transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" aria-hidden />
          </button>

          {fullscreenInfo}
        </div>
      )}

      {/* Nút gọi bảng trở lại. Đặt cùng hàng với nút tự quay để mọi điều khiển
          của chế độ toàn màn hình nằm trên một đường, thay vì rải bốn góc. */}
      {fullscreenInfo && isFullscreen && status === "ready" && !infoOpen && (
        <button
          type="button"
          onClick={() => setInfoOpen(true)}
          aria-label={t("showInfo")}
          title={t("showInfo")}
          className="max-lg:min-h-11 fixed top-4 right-28 z-fullscreen inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-glass-sm transition-colors hover:bg-black/85"
        >
          <Info className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">{t("showInfo")}</span>
        </button>
      )}

      {status === "ready" && hintVisible && (
        <div
          className={cn(
            "pointer-events-none hidden items-center gap-2 rounded-full bg-black/70 [@media(pointer:fine)]:sm:flex px-3 py-1.5 text-xs text-white/85 backdrop-blur-glass-sm transition-opacity duration-500",
            isFullscreen
              ? "fixed bottom-6 left-1/2 z-fullscreen -translate-x-1/2"
              : "absolute bottom-3 left-1/2 z-10 -translate-x-1/2",
          )}
        >
          <MousePointer2 className="size-3.5" aria-hidden />
          {/* TOOL-18: hint tách theo loại con trỏ — "cuộn để phóng to"
              là thao tác chuột, trên cảm ứng phải nói chụm hai ngón
              (mẫu zoom-journey). */}
          <span className="[@media(pointer:coarse)]:hidden">
            {t("dragHint")}
          </span>
          <span className="hidden [@media(pointer:coarse)]:inline">
            {t("dragHintTouch")}
          </span>
        </div>
      )}

      {canSpin && status === "ready" && (
        <button
          type="button"
          onClick={toggleSpinning}
          aria-label={t("autoRotate")}
          title={t("autoRotate")}
          aria-pressed={effectiveSpinning}
          className={cn(
            "max-lg:min-h-11 inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-glass-sm transition-colors hover:bg-black/85",
            isFullscreen
              ? "fixed top-4 right-16 z-fullscreen"
              : "absolute top-2 right-12 z-10",
          )}
        >
          {effectiveSpinning ? (
            <Pause className="size-3.5" aria-hidden />
          ) : (
            <Play className="size-3.5" aria-hidden />
          )}
          <span>{t("autoRotate")}</span>
        </button>
      )}

      {status === "loading" && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 grid place-items-center bg-stage-void"
        >
          <span className="flex items-center gap-3 text-sm text-white/70">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("loading")}
          </span>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 grid place-items-center bg-stage-void px-6">
          <div className="max-w-sm text-center">
            <AlertTriangle
              className="mx-auto size-6 text-amber-400"
              aria-hidden
            />
            {/* Hai nguyên nhân, hai thông báo (quét mobile 2026-12-08,
                L15): thiếu WebGL2 thì ẩn nút thử lại — bấm bao nhiêu lần
                cũng không đổi kết quả, và câu chữ phải nói thẳng là cần
                trình duyệt mới hơn; lỗi tải thì giữ nút thử lại. */}
            <p className="mt-3 text-sm leading-relaxed text-white/70">
              {errorKind === "webgl" ? t("errorWebgl") : t("errorLoad")}
            </p>
            {errorKind !== "webgl" && (
              <Button
                size="sm"
                variant="outline"
                onClick={retry}
                className="mt-4 gap-2"
              >
                <RotateCcw className="size-4" />
                {t("retry")}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Thông báo nghẽn máy chủ ảnh — KHÁC lớp phủ `error` ở trên.
          `error` là khi script Aladin không nạp nổi hoặc thiếu WebGL2: khung
          CHẾT, nên phủ kín và bắt thử lại. Nghẽn tile thì khung vẫn sống:
          người xem vẫn kéo/phóng được, và ảnh có thể tự về khi máy chủ đáp
          ứng (hook tự gỡ thông báo khi tile đầu tiên tới). Nên nó là một dải
          ở đáy khung, không chặn thao tác, kèm nút thử lại = dựng lại
          instance để Aladin xin tile lại từ đầu thay vì chờ những request
          đã bị bỏ cuộc. */}
      {status === "ready" && stalled && (
        <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center px-4">
          <div
            role="status"
            className="flex max-w-md items-start gap-3 rounded-xl border border-amber-300/25 bg-[#0a0e1a]/95 px-4 py-3 shadow-overlay backdrop-blur-glass"
          >
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-amber-400"
              aria-hidden
            />
            <div>
              <p className="text-sm leading-relaxed text-white/80">
                {t("stalled")}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={retry}
                className="mt-2.5 gap-2"
              >
                <RotateCcw className="size-4" />
                {t("retry")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Phần TOẠ ĐỘ của `viewKey` — cùng chỗ nhưng khác khảo sát thì hai chuỗi này
 * bằng nhau. Cắt theo dấu phân cách cuối cùng vì survey là trường cuối.
 */
function placeKey(key: string): string {
  return key.slice(0, key.lastIndexOf("|"));
}

function viewKey(view: SkyView): string {
  return `${view.ra.toFixed(6)}|${view.dec.toFixed(6)}|${view.fovDeg}|${
    view.survey ?? ""
  }`;
}
