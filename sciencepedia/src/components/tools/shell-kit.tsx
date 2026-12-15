"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Loader2, Maximize, Minimize, RotateCcw, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  resolveSceneFrameloop,
  type SceneFrameloop,
} from "@/lib/hooks/scene-frameloop";
import { Button } from "@/components/ui/button";

export type { SceneFrameloop } from "@/lib/hooks/scene-frameloop";

export { PANEL } from "@/components/human-atlas/panel";
export { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";

/**
 * Bộ vỏ công cụ dùng chung (audit H4): trước đây mỗi công cụ flagship tự
 * chế sân khấu, panel nổi, cổng WebGL và lớp phủ tải — một sửa chữa về
 * tương phản/khả năng truy cập phải làm chín lần. Kit này gom các mảnh
 * đó về một chỗ: hằng lớp cho sân khấu/panel/thanh đáy, cổng WebGL và
 * lớp phủ tiến độ tải. Panel sáng chuẩn của site vẫn là `PANEL` (gốc ở
 * `human-atlas/panel.ts`, xuất lại tại đây để có một cửa nhập duy nhất).
 */

/** Panel kính tối trên sân khấu tối (Earth Climate): thẻ chương + số liệu. */
export const PANEL_DARK =
  "rounded-3xl border border-stage-border bg-stage-panel/70 backdrop-blur-glass-md";

/** Khung sân khấu tối toàn công cụ (Earth Climate, Reaction Lab). */
export const STAGE_DARK =
  "relative rounded-[28px] border border-stage-border bg-stage-bg text-stage-fg shadow-overlay";

/** Bề mặt phẳng của thanh/cột nằm SÁT trong sân khấu tối (thanh tiêu đề,
 * thanh phương trình và hai cột bên của Reaction Lab): cùng họ navy với
 * sân khấu nhưng không bo góc, không kính mờ như `PANEL_DARK` — vì nó áp
 * sát viền sân khấu thay vì nổi trên cảnh. Độ mờ riêng của từng cột (cột
 * nguyên tố mờ hơn, cột bài học đặc hơn để chữ đọc rõ) vẫn do trang chọn
 * bằng lớp `bg-stage-bar/…` ghi đè sau hằng này. */
export const STAGE_BAR_DARK = "border-stage-border bg-stage-bar/85";

/** Thanh điều khiển dính đáy khi cuộn (thanh thời gian của Earth Climate). */
export const BOTTOM_BAR_STICKY = "sticky bottom-3 z-30";

/** Mặt của chính thanh đáy: đặc và mờ đục hơn panel thường để nội dung
 * cuộn qua bên dưới không xuyên thấu gây khó đọc. */
export const BOTTOM_BAR_PANEL =
  "rounded-3xl border border-stage-border bg-stage-panel/85 shadow-lg backdrop-blur-glass-xl";

/** Khay nổi dính đáy giữa màn hình trên trang cuộn (khay so sánh của
 * Bảng tuần hoàn): cùng họ kính với `PANEL` nhưng bóng sâu hơn và nền
 * đặc hơn một nấc vì nó trôi trên nội dung đang cuộn.
 *
 * Dưới `lg` khay phải nổi TRÊN thanh tab dưới (cao 3.5rem + vùng an
 * toàn) cộng 1rem khoảng thở: `bottom-4` cũ đặt khay cùng z-tray (40) với tab
 * bar nhưng tab bar render sau trong layout nên phủ gần hết khay trên
 * điện thoại (TOOL-02). Desktop không có tab bar, giữ `bottom-4`. */
export const FLOATING_TRAY =
  "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-tray flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-center gap-2 rounded-2xl border bg-background/92 px-3.5 py-2.5 shadow-xl backdrop-blur-glass-xl supports-[backdrop-filter]:bg-background/85 lg:bottom-4";

/**
 * Cổng kiểm tra DUY NHẤT cho mọi sân khấu three.js (TOOL-06): kiểm tra
 * đúng `webgl2` vì three 0.180 bỏ WebGL1 — bản cũ tạo context `webgl`
 * nên máy chỉ có WebGL1 qua cổng rồi Canvas mới hỏng thành trang
 * trắng, không fallback. Nay máy ấy nhận khối báo lỗi trung thực của
 * từng trang (nhãn đã ghi rõ WebGL2). Context kiểm tra được giải
 * phóng ngay bằng `WEBGL_lose_context`: trình duyệt di động giới hạn
 * số context sống, một context kiểm tra rò rỉ là một cảnh thật bị giết
 * oan về sau.
 */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** null = chưa kiểm tra (SSR/khung đầu), true/false = đã biết. */
export function useWebGLSupport(): boolean | null {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  useEffect(() => {
    setWebgl(supportsWebGL());
  }, []);
  return webgl;
}

/**
 * Cổng WebGL: chưa biết thì chưa vẽ gì, không hỗ trợ thì hiện dòng báo
 * thay cho canvas. Mọi trang 3D đi qua cổng này thay vì tự kiểm tra.
 */
export function WebGLGate({
  unsupportedLabel,
  fallbackClassName,
  children,
}: {
  unsupportedLabel: string;
  fallbackClassName?: string;
  children: ReactNode;
}) {
  const webgl = useWebGLSupport();
  if (webgl === null) return null;
  if (webgl === false) {
    return (
      <div
        className={
          fallbackClassName ??
          "grid h-full place-items-center px-6 text-center text-sm text-white/70"
        }
      >
        {unsupportedLabel}
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Dừng vòng lặp render khi cảnh 3D ngoài màn hình (PERF-10, kiểm
 * toán UX 2026-12-15): IntersectionObserver trên chính thẻ canvas
 * (ref của R3F Canvas trỏ tới HTMLCanvasElement) + `visibilitychange`
 * cho tab ẩn. Ngoài viewport/tab ẩn → `frameloop="never"`; hiện lại
 * → trả đúng nhịp nền cảnh tự khai (`always`/`demand`/`never`, luật
 * thuần ở `lib/hooks/scene-frameloop.ts`). Cảnh `demand` khi hiện
 * lại được R3F vẽ một khung ngay lúc đổi frameloop, và tương tác
 * tiếp theo invalidate qua OrbitControls/InvalidateOnRender như cũ —
 * hook không đổi cách cảnh tự yêu cầu khung.
 *
 * Mặc định coi như ĐANG hiện: trình duyệt thiếu IntersectionObserver
 * hoặc canvas chưa gắn ref thì cảnh chạy như trước, không bao giờ
 * kẹt ở trạng thái dừng vì hook. `rootMargin` 120px cho cảnh thức
 * dậy ngay trước khi cuộn tới, tránh khung hình đông cứng đầu tiên.
 *
 * Cách dùng trong tệp cảnh:
 * `const sceneLoop = useSceneFrameloop(base)` rồi gắn
 * `ref={sceneLoop.ref}` + `frameloop={sceneLoop.frameloop}` vào Canvas.
 * Hook cố ý không import three/fiber (PERF-05): nó chỉ trả ref +
 * chuỗi frameloop, tệp cảnh (đã ở chunk three) tự gắn vào Canvas.
 */
export function useSceneFrameloop(base: SceneFrameloop = "always"): {
  ref: (element: HTMLCanvasElement | null) => void;
  frameloop: SceneFrameloop;
} {
  const [inViewport, setInViewport] = useState(true);
  const [documentHidden, setDocumentHidden] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const ref = useCallback((element: HTMLCanvasElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setInViewport(entry.isIntersecting);
      },
      { rootMargin: "120px" },
    );
    observer.observe(element);
    observerRef.current = observer;
  }, []);

  useEffect(() => {
    const sync = () => setDocumentHidden(document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    },
    [],
  );

  return {
    ref,
    frameloop: resolveSceneFrameloop(base, { inViewport, documentHidden }),
  };
}

/**
 * Tiến độ tải asset của cảnh 3D, đọc từ store `useProgress` của drei —
 * nhưng nạp drei bằng `import()` động thay vì import tĩnh (PERF-05):
 * import tĩnh ở đây kéo three.js vào chunk đầu của MỌI vỏ công cụ dùng
 * shell-kit (kể cả vỏ chỉ lấy hằng lớp), phá tách chunk của cảnh
 * `dynamic(..., ssr:false)` — đo production 2026-12-15: chunk three
 * 101.066 B gzip nằm ngay trong HTML đầu của Reaction Lab và DNA.
 * Nạp động thì drei/three chỉ về cùng lúc với chunk cảnh; store là
 * zustand vanilla nên đăng ký muộn vẫn đọc được trạng thái hiện tại
 * qua `getState()` rồi mới `subscribe`. Lớp phủ có thể hiện chậm hơn
 * một nhịp so với trước — đổi lại giao diện vỏ không phải chờ three.
 */
function useSceneLoadProgress(): { active: boolean; progress: number } {
  const [state, setState] = useState({ active: false, progress: 0 });
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    import("@react-three/drei")
      .then(({ useProgress }) => {
        if (cancelled) return;
        const sync = () => {
          const next = useProgress.getState();
          setState((prev) =>
            prev.active === next.active && prev.progress === next.progress
              ? prev
              : { active: next.active, progress: next.progress },
          );
        };
        sync();
        unsubscribe = useProgress.subscribe(sync);
      })
      .catch(() => {
        // drei không nạp được thì cảnh 3D cũng không nạp được —
        // SceneErrorBoundary/dynamic fallback là nơi báo lỗi, lớp phủ
        // tiến độ chỉ lặng lẽ không hiện.
      });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);
  return state;
}

/**
 * Lớp phủ tiến độ tải của cảnh 3D, hai biến thể theo ngôn ngữ giao diện
 * đã duyệt của từng công cụ: "skeleton" (khung xương + phần trăm, trang
 * mô hình) và "pill" (viên thuốc nhỏ giữa sân khấu, Earth Climate).
 */
export function SceneLoadOverlay({
  label,
  variant,
}: {
  label: string;
  variant: "skeleton" | "pill";
}) {
  const { active, progress } = useSceneLoadProgress();
  if (!active) return null;
  if (variant === "pill") {
    return (
      <div
        role="status"
        aria-label={label}
        className="pointer-events-none absolute inset-0 z-10 grid place-items-center"
      >
        <span
          aria-hidden
          className="flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-1.5 text-xs text-white/75 backdrop-blur-glass-md"
        >
          <Loader2 className="size-3.5 animate-spin" />
          {label} {Math.round(progress)}%
        </span>
      </div>
    );
  }
  return (
    <div
      role="status"
      aria-label={label}
      className="absolute inset-0 z-10 grid place-items-center bg-stage-deep"
    >
      <div aria-hidden className="w-56 space-y-3">
        <div className="h-3 w-3/4 animate-pulse rounded bg-white/15" />
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
        <p className="flex items-center gap-2 pt-2 text-sm text-white/70">
          <Loader2 className="size-4 animate-spin" />
          {label} {Math.round(progress)}%
        </p>
      </div>
    </div>
  );
}

/** Gộp lớp tuỳ chọn vào lớp nền của kit — tiện cho các thẻ panel. */
export function panelDark(extra?: string): string {
  return cn(PANEL_DARK, extra);
}

/* ------------------------------------------------------------------ */
/*  Gợi ý cử chỉ dùng chung (TOOL-08)                                  */
/* ------------------------------------------------------------------ */

/**
 * Pill gợi ý cử chỉ cho sân khấu 3D: trước đây 7/12 công cụ không có
 * gợi ý xoay/chụm nào (Hệ Mặt Trời/Ngân Hà/Vũ trụ chỉ có dòng phụ ẩn
 * dưới `sm` — đúng nhóm cảm ứng cần nó nhất lại không thấy). Mẫu theo
 * các hint đã có (bầu trời đêm, Zoom): tách chữ theo loại con trỏ,
 * tự tắt sau tương tác đầu tiên ngoài pill, và nhớ đã xem theo từng
 * công cụ trong localStorage để không làm phiền lần sau. Nút đóng có
 * vùng chạm 44px bằng hộp giả `after:-inset-2.5` quanh icon 24px —
 * pill giữ mỏng mà vẫn đạt sàn chạm.
 *
 * `variant="select"` cho cảnh chạm/bấm chọn được đối tượng;
 * `"rotate"` cho cảnh chỉ xoay/phóng (Khí hậu, Phòng phản ứng, nguyên
 * tử) — không hứa thao tác chọn mà cảnh không có.
 */
export function GestureHint({
  storageKey,
  variant = "select",
  className,
}: {
  /** Định danh công cụ, vd "solar" — khoá nhớ đã xem riêng từng nơi. */
  storageKey: string;
  variant?: "select" | "rotate";
  className?: string;
}) {
  const t = useTranslations("common");
  const [visible, setVisible] = useState(false);
  const pillRef = useRef<HTMLDivElement>(null);
  const key = `sciencepedia:hint:${storageKey}`;

  useEffect(() => {
    try {
      if (window.localStorage.getItem(key) !== "1") setVisible(true);
    } catch {
      // localStorage bị chặn (cửa sổ riêng tư): cứ hiện, đóng tay được.
      setVisible(true);
    }
  }, [key]);

  useEffect(() => {
    if (!visible) return;
    const dismiss = () => {
      setVisible(false);
      try {
        window.localStorage.setItem(key, "1");
      } catch {
        // Không nhớ được thì lần sau hiện lại — không phải lỗi.
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (pillRef.current?.contains(event.target as Node)) return;
      dismiss();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [visible, key]);

  if (!visible) return null;

  const touchKey =
    variant === "select" ? "gestureHintTouch" : "gestureHintTouchRotate";
  const fineKey =
    variant === "select" ? "gestureHintFine" : "gestureHintFineRotate";

  return (
    <div
      ref={pillRef}
      data-chrome
      className={cn(
        "absolute bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/15 bg-black/55 py-1 pr-1.5 pl-3.5 text-xs whitespace-nowrap text-white/85 shadow-lg backdrop-blur-glass-md",
        className,
      )}
    >
      <span className="[@media(pointer:fine)]:hidden">{t(touchKey)}</span>
      <span className="hidden [@media(pointer:fine)]:inline">{t(fineKey)}</span>
      <button
        type="button"
        aria-label={t("dismissHint")}
        onClick={() => {
          setVisible(false);
          try {
            window.localStorage.setItem(key, "1");
          } catch {
            // Như trên: không nhớ được cũng không sao.
          }
        }}
        className="relative grid size-6 shrink-0 place-items-center rounded-full text-white/70 transition-colors after:absolute after:-inset-2.5 after:content-[''] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Nút sân khấu dùng chung (TOOL-09)                                  */
/* ------------------------------------------------------------------ */

/**
 * Nút icon kính trên sân khấu tối — một hình dạng duy nhất cho toàn
 * màn hình/đặt lại góc nhìn ở mọi công cụ, thay mỗi trang tự pha
 * (kính white/10 ở Hệ Mặt Trời, pill ở Ngân Hà, nút chữ ở Phòng phản
 * ứng…). Sàn chạm 44px dưới lg, 40px từ lg — cùng tầng với
 * `ui/button` cỡ icon.
 */
export function StageIconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-glass transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-40 lg:size-10",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Nút toàn màn hình sân khấu (dùng với `useStageFullscreen`). */
export function StageFullscreenButton({
  isFullscreen,
  onToggle,
  className,
}: {
  isFullscreen: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const t = useTranslations("common");
  return (
    <StageIconButton
      label={t(isFullscreen ? "exitFullscreen" : "fullscreen")}
      onClick={onToggle}
      className={className}
    >
      {isFullscreen ? (
        <Minimize className="size-4" aria-hidden />
      ) : (
        <Maximize className="size-4" aria-hidden />
      )}
    </StageIconButton>
  );
}

/** Nút đặt lại góc nhìn — lối về khi lạc camera ở mọi sân khấu 3D. */
export function StageResetButton({
  onReset,
  label,
  className,
}: {
  onReset: () => void;
  /** Nhãn riêng của trang nếu có (vd `solar.reset`); mặc định common. */
  label?: string;
  className?: string;
}) {
  const t = useTranslations("common");
  return (
    <StageIconButton
      label={label ?? t("resetView")}
      onClick={onReset}
      className={className}
    >
      <RotateCcw className="size-4" aria-hidden />
    </StageIconButton>
  );
}

/* ------------------------------------------------------------------ */
/*  Mất WebGL context (TOOL-17)                                        */
/* ------------------------------------------------------------------ */

/**
 * Lớp bảo vệ mất WebGL context dùng chung: trước đây chỉ Human Atlas
 * nghe `webglcontextlost` — mọi cảnh R3F còn lại đóng băng/trắng lặng
 * khi hệ điều hành thu hồi context (nhiều tab, nhiều canvas như hub/
 * Zoom, máy yếu). Bọc quanh cảnh: nghe sự kiện trên canvas thật bên
 * trong (tìm qua MutationObserver vì canvas do R3F dựng sau), hiện
 * lớp phủ trung thực + nút dựng lại cảnh (đổi key remount toàn bộ
 * cây con → context mới). `preventDefault` trên sự kiện lost cho phép
 * trình duyệt tự khôi phục; nếu nó khôi phục được (`restored`) lớp
 * phủ tự rút, người dùng không phải làm gì.
 */
export function ContextLostGuard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations("common");
  const wrapRef = useRef<HTMLDivElement>(null);
  const [lost, setLost] = useState(false);
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let canvas: HTMLCanvasElement | null = null;

    const onLost = (event: Event) => {
      // Cho phép khôi phục: không preventDefault thì context chết hẳn.
      event.preventDefault();
      setLost(true);
    };
    const onRestored = () => setLost(false);

    const attach = () => {
      const next = wrap.querySelector("canvas");
      if (next === canvas) return;
      canvas?.removeEventListener("webglcontextlost", onLost);
      canvas?.removeEventListener("webglcontextrestored", onRestored);
      canvas = next;
      canvas?.addEventListener("webglcontextlost", onLost);
      canvas?.addEventListener("webglcontextrestored", onRestored);
    };
    attach();
    const observer = new MutationObserver(attach);
    observer.observe(wrap, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      canvas?.removeEventListener("webglcontextlost", onLost);
      canvas?.removeEventListener("webglcontextrestored", onRestored);
    };
  }, [epoch]);

  return (
    <div ref={wrapRef} className={cn("relative h-full w-full", className)}>
      <div key={epoch} className="h-full w-full">
        {children}
      </div>
      {lost && (
        <div
          role="alert"
          className="absolute inset-0 z-30 grid place-items-center bg-black/60 px-6 backdrop-blur-glass-sm"
        >
          <div className="max-w-sm text-center">
            <p className="text-sm font-semibold text-white">
              {t("contextLost")}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-white/70">
              {t("contextLostHint")}
            </p>
            <Button
              type="button"
              variant="stage"
              onClick={() => {
                setLost(false);
                setEpoch((n) => n + 1);
              }}
              className="mt-4 gap-2 px-4 text-sm font-semibold"
            >
              <RotateCcw className="size-4" aria-hidden />
              {t("reloadScene")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
