"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useProgress } from "@react-three/drei";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export { PANEL } from "@/components/human-atlas/panel";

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
  "rounded-3xl border border-stage-border bg-stage-panel/70 backdrop-blur-md";

/** Khung sân khấu tối toàn công cụ (Earth Climate, Reaction Lab). */
export const STAGE_DARK =
  "relative rounded-[28px] border border-stage-border bg-stage-bg text-stage-fg shadow-2xl";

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
  "rounded-3xl border border-stage-border bg-stage-panel/85 shadow-lg backdrop-blur-xl";

/** Khay nổi dính đáy giữa màn hình trên trang cuộn (khay so sánh của
 * Bảng tuần hoàn): cùng họ kính với `PANEL` nhưng bóng sâu hơn và nền
 * đặc hơn một nấc vì nó trôi trên nội dung đang cuộn.
 *
 * Dưới `lg` khay phải nổi TRÊN thanh tab dưới (cao 3.5rem + vùng an
 * toàn) cộng 1rem khoảng thở: `bottom-4` cũ đặt khay cùng z-40 với tab
 * bar nhưng tab bar render sau trong layout nên phủ gần hết khay trên
 * điện thoại (TOOL-02). Desktop không có tab bar, giữ `bottom-4`. */
export const FLOATING_TRAY =
  "fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 items-center gap-2 rounded-2xl border bg-background/92 px-3.5 py-2.5 shadow-xl backdrop-blur-xl supports-[backdrop-filter]:bg-background/85 lg:bottom-4";

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl")),
    );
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
  const { active, progress } = useProgress();
  if (!active) return null;
  if (variant === "pill") {
    return (
      <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
        <span className="flex items-center gap-2 rounded-full bg-black/55 px-3.5 py-1.5 text-xs text-white/75 backdrop-blur-md">
          <Loader2 className="size-3.5 animate-spin" />
          {label} {Math.round(progress)}%
        </span>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-stage-deep">
      <div className="w-56 space-y-3">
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
