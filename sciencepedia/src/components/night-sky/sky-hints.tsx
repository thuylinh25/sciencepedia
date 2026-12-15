"use client";

import { useTranslations } from "next-intl";
import { MousePointerClick, Move, X, ZoomIn } from "lucide-react";

import {
  SKY_HINT_ORDER,
  type SkyHintId,
} from "@/lib/night-sky/hints";
import { cn } from "@/lib/utils";

/**
 * Viên gợi ý khám phá cho người lần đầu (Top 10, mục 9) — theo đúng
 * mockup đã duyệt: một viên kính mờ viền vàng nổi giữa đáy khung
 * trời (điện thoại: ngay dưới thanh công cụ gọn), mỗi lần một gợi
 * ý, bấm thân viên để qua gợi ý kế, ✕ để tắt cả chuỗi. Trạng thái
 * chuỗi (đang ở gợi ý nào, đã xong chưa) do trang giữ qua máy trạng
 * thái thuần ở `lib/night-sky/hints.ts`; component này chỉ trình
 * bày. Hiệu ứng hiện vào chỉ chạy khi người đọc không chọn giảm
 * chuyển động (`motion-safe:`).
 */
const HINT_ICONS = {
  pan: Move,
  zoom: ZoomIn,
  pick: MousePointerClick,
} as const;

export function SkyHints({
  hint,
  stepIndex,
  onNext,
  onDismiss,
}: {
  /** Gợi ý đang hiện; trang chỉ mount component khi có gợi ý. */
  hint: SkyHintId;
  stepIndex: number;
  onNext: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("nightSky");
  const Icon = HINT_ICONS[hint];
  const text =
    hint === "pan"
      ? t("hintPan")
      : hint === "zoom"
        ? t("hintZoom")
        : t("hintPick");

  return (
    <div
      data-chrome
      className={cn(
        "pointer-events-none absolute inset-x-0 z-20 flex justify-center px-3",
        // Desktop: giữa khung, ngay trên sàn điều khiển (mockup).
        // Điện thoại: dưới thanh công cụ gọn — đáy khung đã chật
        // (sàn + sheet peek + la bàn + đồng hồ), chen vào đó là đè
        // lên điều khiển khác (mockup bản mobile cũng đặt ở trên).
        "max-lg:top-[4.25rem] lg:bottom-[5.5rem]",
      )}
    >
      <div
        key={hint}
        className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full border border-stage-accent/40 bg-stage-ink/80 py-2 pr-2 pl-4 text-amber-100 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur-glass-md motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300"
      >
        <Icon className="size-4 shrink-0 text-stage-accent" aria-hidden />
        <button
          type="button"
          onClick={onNext}
          aria-label={t("hintNext")}
          className="min-w-0 text-left text-xs leading-snug font-medium sm:text-panel"
        >
          {text}
          <span className="ml-2 text-meta font-semibold whitespace-nowrap text-amber-100/50 tabular-nums">
            {t("hintStep", {
              current: stepIndex + 1,
              total: SKY_HINT_ORDER.length,
            })}
          </span>
        </button>
        {/* Vùng chạm 40px bằng lớp giả -inset-2: viên gợi ý không
            được phình theo nút (quét mobile 2026-12-09, H-1). */}
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t("hintDismiss")}
          className="relative grid size-6 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors after:absolute after:-inset-2.5 after:rounded-full after:content-[''] hover:bg-white/20"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
