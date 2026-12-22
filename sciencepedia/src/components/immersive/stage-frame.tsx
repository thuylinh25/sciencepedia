import {
  createElement,
  forwardRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

/**
 * StageFrame + SourceNote — khuôn sân khấu tràn viền dùng chung
 * (kiểm toán kiến trúc 2026-12-14, §8.2 + §14 P2-3/P2-7).
 *
 * Trước component này, công thức chiều cao sân khấu tràn viền bị chép
 * nguyên văn ở Hệ Mặt Trời, Ngân Hà, Vũ Trụ, bản đồ bầu trời, hành
 * trình thu phóng và vỏ xem mô hình — trong khi bầu trời đêm và Bản
 * đồ cơ thể dùng công thức cũ không trừ thanh tab di động, nên đáy
 * sân khấu (và điều khiển neo đáy) chui xuống dưới thanh tab cố định
 * ở điện thoại. StageFrame chốt MỘT công thức cho cả họ:
 *
 * - Chiều cao = 100dvh trừ header dính (64px; lg 80px) và, dưới lg,
 *   trừ thanh tab cố định 52px + vùng an toàn dưới đáy máy — đúng
 *   chiều cao thanh tab trong `layout/bottom-tab-bar.tsx`. Px CỐ
 *   ĐỊNH, không rem: phóng chữ hệ thống làm rem phình, công thức trừ
 *   thừa một dải trống trên thanh tab và sân khấu bị đẩy xuống dưới
 *   header (Linh chụp Atlas trong Facebook 2026-12-22).
 * - Vào toàn màn hình thật (`isFullscreen`, lấy từ
 *   `useStageFullscreen` trong immersive-chrome) thì trọn 100dvh,
 *   không còn phép trừ nào đúng nữa.
 *
 * Không "use client": khung thuần trình bày, trang server
 * (bầu trời đêm, Bản đồ cơ thể) dùng thẳng được.
 *
 * StageFrame cố ý MỎNG: chỉ khung + chiều cao. Panel, pill điều
 * khiển, cơ chế chọn đối tượng vẫn thuộc từng trang (kiểm toán §8.2
 * mục 6: không trừu tượng hoá xuyên họ render). Màu nền/chữ, scroll-mt
 * và các lớp phủ truyền qua `className` như trước — đổi sang
 * StageFrame không đổi hình, chỉ đổi nơi công thức sống.
 */

/** Công thức chiều cao duy nhất của họ sân khấu tràn viền. Trừ cả
 * inset-top vì header đệm vùng an toàn trên (MOB-02) nên cao hơn
 * 4rem/5rem đúng khoảng đó ở PWA standalone. */
export const STAGE_HEIGHT_CLASS =
  "h-[calc(100dvh-64px-52px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] lg:h-[calc(100dvh-80px-env(safe-area-inset-top))]";

export type StageFrameProps = HTMLAttributes<HTMLElement> & {
  /** Thẻ gốc: `div` mặc định; trang có landmark riêng dùng `section`. */
  as?: "div" | "section";
  /** Đang ở toàn màn hình thật — khung cao trọn màn hình. */
  isFullscreen?: boolean;
  /**
   * Chiều cao tối thiểu của sân khấu. Mặc định 30rem (họ tràn viền);
   * Bản đồ cơ thể giữ 18rem lịch sử của nó để màn hình thấp không bị
   * ép khung cao hơn cửa sổ.
   */
  minHeightClass?: string;
  children?: ReactNode;
};

export const StageFrame = forwardRef<HTMLElement, StageFrameProps>(
  function StageFrame(
    {
      as = "div",
      isFullscreen = false,
      minHeightClass = "min-h-[30rem]",
      className,
      children,
      ...props
    },
    ref,
  ) {
    return createElement(
      as,
      {
        ...props,
        ref,
        "data-stage-frame": true,
        className: cn(
          "relative w-full overflow-hidden",
          STAGE_HEIGHT_CLASS,
          minHeightClass,
          className,
          isFullscreen && "h-dvh min-h-0 lg:h-dvh",
        ),
      },
      children,
    );
  },
);

/**
 * SourceNote — một khuôn cho dòng ghi công / tuyên bố trung thực
 * (disclaimer, ghi công CC BY) trên sân khấu công
 * cụ (kiểm toán §8.2 mục 4).
 *
 * Luật bất biến: SourceNote KHÔNG mang `data-chrome` — ẩn giao diện
 * (immersive-chrome) không được ẩn ghi công bắt buộc hay nhãn trung
 * thực. Trước đây ghi công của 32 trang mô hình nằm trong panel mang
 * `data-chrome` nên bấm "Ẩn giao diện" là ghi công biến mất cùng
 * panel; khuôn này tách nó ra khỏi chrome mà giữ nguyên vị trí hình.
 *
 * Ba biến thể theo đúng ba vị trí đã tồn tại trong mã, không phát
 * minh vị trí mới:
 * - `panel`: hộp kính cuối cột panel (vỏ xem mô hình).
 * - `overlay`: dòng chữ nhỏ nổi góc sân khấu (ghi công ảnh bầu trời).
 * - `inline`: đoạn chữ nhỏ trong luồng đọc dưới sân khấu (disclaimer
 *   Ngân Hà/Vũ Trụ).
 */
export function SourceNote({
  variant = "inline",
  className,
  children,
}: {
  variant?: "panel" | "overlay" | "inline";
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      data-source-note={variant}
      className={cn(
        variant === "panel" &&
          "rounded-2xl border border-white/10 bg-stage-panel/70 px-3.5 py-2.5 text-xs leading-relaxed text-white/75 backdrop-blur-glass-md [&_a]:underline [&_a]:underline-offset-2",
        variant === "overlay" &&
          "pointer-events-none text-meta tracking-wide text-white/70 [text-shadow:0_1px_4px_rgba(0,0,0,0.9)]",
        variant === "inline" &&
          "text-xs leading-relaxed text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}
