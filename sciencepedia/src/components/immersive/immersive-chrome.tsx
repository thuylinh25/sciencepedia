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
import { Eye, EyeOff, Rocket } from "lucide-react";

import { cn } from "@/lib/utils";
import { useCompactStage } from "@/lib/hooks/use-low-power";
import {
  immersiveKeyAction,
  isEditableTarget,
} from "@/components/immersive/immersive-chrome-state";

/**
 * Mẫu dùng chung "pill kính + ẩn giao diện" cho các trang nhập vai
 * (bầu trời đêm, Ngân Hà, Vũ trụ, bản đồ bầu trời) — Linh duyệt
 * 2026-12-14, tham khảo trang thiên văn cá nhân "Khám Phá Vũ Trụ":
 * điều khiển chính gom vào MỘT pill kính nổi ở đáy sân khấu, nút
 * "Ẩn giao diện" làm mờ mọi chrome để còn lại cảnh sạch, và một nút
 * mắt mờ ở góc để gọi chrome trở lại. Chỉ lấy MẪU tương tác, không
 * lấy chữ/ảnh/giọng văn của trang tham khảo.
 *
 * Cách dùng ở mỗi trang:
 * 1. `const chrome = useImmersiveChrome()` và đặt
 *    `data-chrome-hidden={chrome.hidden || undefined}` lên tổ tiên
 *    chung của sân khấu + chrome.
 * 2. Đánh dấu mọi khối chrome (pill, panel, thẻ nổi, thanh điều
 *    khiển…) bằng thuộc tính `data-chrome`. Luật mờ nằm ở
 *    `globals.css`: `[data-chrome-hidden="true"] [data-chrome]` mờ
 *    dần về 0 + `visibility: hidden` + không bắt sự kiện. Cảnh 3D,
 *    nhãn thiên thể trong cảnh và dòng ghi công bắt buộc KHÔNG đánh
 *    dấu — chúng là nội dung, không phải chrome.
 * 3. Điều khiển chính đặt trong `<GlassPill>` kèm `<HideUiButton>`,
 *    và render `<RestoreUiButton>` khi `chrome.hidden`.
 *
 * Trạng thái chỉ sống trong lần xem trang này — ẩn giao diện là lựa
 * chọn khoảnh khắc ngắm cảnh, không phải tuỳ chọn lưu trữ.
 */

export function useImmersiveChrome() {
  const [hidden, setHidden] = useState(false);
  const hide = useCallback(() => setHidden(true), []);
  const show = useCallback(() => setHidden(false), []);
  const toggle = useCallback(() => setHidden((value) => !value), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = immersiveKeyAction(
        {
          key: event.key,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          isComposing: event.isComposing,
          targetIsEditable: isEditableTarget(event.target),
        },
        hidden,
      );
      if (action === "hide") setHidden(true);
      else if (action === "show") setHidden(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hidden]);

  return { hidden, hide, show, toggle };
}

/**
 * Mobile mặc định ẩn panel điều khiển (Linh 2026-12-21): điện thoại
 * mở trang là thấy mô hình sạch, chỉ còn nút mắt gọi panel và nút tàu
 * vũ trụ mở hành trình. Áp một lần khi biết compact; người dùng mở
 * panel rồi thì không tự ẩn lại. Desktop giữ nguyên hiện panel.
 */
export function useCompactDefaultHidden(chrome: {
  hide: () => void;
}): boolean {
  const compact = useCompactStage();
  const applied = useRef(false);
  useEffect(() => {
    if (compact && !applied.current) {
      applied.current = true;
      chrome.hide();
    }
  }, [compact, chrome]);
  return compact;
}

/**
 * Nút tàu vũ trụ nổi góc dưới-trái khi chrome đang ẩn trên mobile:
 * lối vào hành trình khám phá mà không cần mở panel đầy đủ. Bấm là
 * trang tự mở hành trình (và thường hiện lại chrome để đọc lời dẫn).
 */
export function JourneyFab({
  label,
  onStart,
  className,
}: {
  label: string;
  onStart: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onStart}
      aria-label={label}
      title={label}
      className={cn(
        "absolute bottom-3 left-3 z-50 grid size-11 place-items-center rounded-full border border-white/20 bg-black/55 text-amber-300 shadow-lg backdrop-blur-glass-md transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-white/70",
        className,
      )}
    >
      <Rocket className="size-5" aria-hidden />
    </button>
  );
}

/**
 * Toàn màn hình thật trên khung sân khấu — bản cài đặt DUY NHẤT của
 * họ tràn viền (kiểm toán §14 P2-3). Trước hook này, cùng một khối
 * `requestFullscreen` + nghe `fullscreenchange` bị chép ở Hệ Mặt
 * Trời, Ngân Hà, Vũ Trụ, vỏ xem mô hình và bầu trời đêm.
 *
 * Trạng thái lấy từ sự kiện `fullscreenchange` chứ không tự lật khi
 * bấm, vì Esc/thao tác của trình duyệt cũng đổi được trạng thái mà
 * nút bấm không biết. Gắn `frameRef` lên chính phần tử sân khấu
 * (StageFrame) để chip tiêu đề, panel và pill điều khiển đi theo
 * vào toàn màn hình, còn header/thanh tab của site biến mất.
 *
 * Ngoại lệ có chủ đích: bản đồ Aladin (`hooks/use-aladin.ts`) không
 * dùng Fullscreen API mà gắn lớp CSS `aladin-fullscreen` — API đòi
 * cử chỉ người dùng, bị iframe chặn và không có trên iOS Safari cho
 * phần tử thường, trong khi bản đồ bề mặt thiên thể phải mở thẳng ở
 * toàn màn hình ngay khi bấm bìa. Lý do đầy đủ nằm ở hook đó và ADR
 * docs/decisions/2026-12-14-p2-3-p2-7-stage-infra.md.
 */
export function useStageFullscreen<T extends HTMLElement = HTMLDivElement>() {
  const frameRef = useRef<T>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void frameRef.current?.requestFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const onChange = () =>
      setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  return { frameRef, isFullscreen, toggleFullscreen };
}

/**
 * Bề mặt pill kính: navy trong mờ + blur + viền tóc, bo tròn hẳn.
 * Cùng ngôn ngữ lớp phủ với sàn điều khiển bầu trời đêm và thẻ nổi
 * Ngân Hà/Vũ trụ (`bg-black/45 backdrop-blur-glass` trên nền trời tối) —
 * pill luôn ngồi trên cảnh tối nên không theo theme sáng/tối.
 */
export const glassPillClass =
  "flex items-center gap-1.5 rounded-full border border-white/15 bg-stage-bar/70 px-2 py-1.5 text-white shadow-floating backdrop-blur-glass-xl";

export function GlassPill({
  label,
  className,
  children,
}: {
  /** Nhãn a11y cho nhóm điều khiển trong pill. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-chrome
      role="group"
      aria-label={label}
      className={cn(glassPillClass, className)}
    >
      {children}
    </div>
  );
}

/** Vạch ngăn mảnh giữa các cụm nút trong pill. */
export function PillDivider() {
  return <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-white/15" />;
}

type PillButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Trạng thái bật/tắt của nút (aria-pressed + nền sáng). */
  pressed?: boolean;
};

/**
 * Nút trong pill kính. Sàn chạm 44px ở MỌI bề rộng (mẫu tham khảo
 * dùng nút to kiểu điện ảnh; trang nhập vai là nơi người dùng chạm
 * nhiều nhất nên không hạ xuống 32/40px ở desktop như thanh cũ).
 */
export function PillButton({
  pressed,
  className,
  type = "button",
  ...props
}: PillButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-white/70 disabled:pointer-events-none disabled:opacity-40",
        pressed && "bg-white/15",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Nút "Ẩn giao diện" sống trong pill (hoặc thanh bài học). Chữ hiện
 * từ sm trở lên; màn hẹp chỉ còn biểu tượng để pill không tràn —
 * aria-label luôn mang đủ tên.
 */
export function HideUiButton({
  onHide,
  iconOnly = false,
  className,
}: {
  onHide: () => void;
  iconOnly?: boolean;
  className?: string;
}) {
  const t = useTranslations("common");
  return (
    <PillButton
      onClick={onHide}
      aria-label={t("hideUi")}
      aria-keyshortcuts="h"
      title={`${t("hideUi")} (H)`}
      className={className}
    >
      <EyeOff className="size-4 shrink-0" aria-hidden />
      {!iconOnly && <span className="hidden sm:inline">{t("hideUi")}</span>}
    </PillButton>
  );
}

/**
 * Nút mắt gọi chrome trở lại — thứ DUY NHẤT còn lại trên cảnh khi
 * chrome đã ẩn, nên nó mờ (không phá cảnh) nhưng đủ to để chạm
 * (44px) và sáng hẳn khi rê chuột / nhận focus. Tự nhận focus khi
 * xuất hiện: nút vừa bấm để ẩn đã `visibility: hidden` nên focus
 * của bàn phím cần một chỗ đậu nhìn thấy được.
 *
 * Đặt INSIDE phần tử sân khấu (và inside phần tử toàn màn hình nếu
 * trang có) — đặt ngoài thì vào toàn màn hình nút biến mất và người
 * dùng chỉ còn phím H/Esc để thoát.
 */
export function RestoreUiButton({
  onShow,
  className,
}: {
  onShow: () => void;
  className?: string;
}) {
  const t = useTranslations("common");
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onShow}
      aria-label={t("showUi")}
      aria-keyshortcuts="h"
      title={`${t("showUi")} (H)`}
      className={cn(
        "absolute right-3 bottom-3 z-50 grid size-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white/80 opacity-45 shadow-lg backdrop-blur-glass-md transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white/70",
        className,
      )}
    >
      <Eye className="size-5" aria-hidden />
    </button>
  );
}
