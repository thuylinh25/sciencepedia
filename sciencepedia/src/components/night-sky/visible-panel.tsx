"use client";

import { useTranslations } from "next-intl";
import { Play } from "lucide-react";

import type { SkyReport } from "@/lib/night-sky/astro";

/**
 * Thẻ đầu cột panel: tiêu đề + nút mở tour dẫn. Khối này từng mang
 * thêm danh sách thiên thể "đang nhìn thấy", bản tin AI và dòng trạng
 * thái Mặt Trời — Linh đã bỏ lần lượt cả ba (2026-12-04; dòng Mặt Trời
 * là phần cuối cùng, bỏ theo khung đỏ trên ảnh chụp chiều hôm đó).
 * Muốn xem thiên thể nào thì tìm ở ô tìm kiếm ngay dưới hoặc chạm
 * thẳng trên khung trời, panel chi tiết vẫn mở như cũ. Giờ Mặt Trời
 * mọc/lặn vẫn hiện ở chip ban ngày ngay trên khung trời, không mất
 * thông tin — chỉ bỏ bản sao trong cột panel này.
 */
export function VisiblePanel({
  report,
  isNow,
  onStartTour,
  tonightMode,
}: {
  report: SkyReport | null;
  isNow: boolean;
  /** Mở tour dẫn — tour dựng từ chính báo cáo này (xem `tour.ts`). */
  onStartTour?: () => void;
  /** Đang xem bầu trời TỐI NAY (giờ đang xem là ban ngày, báo cáo
   *  được tính tại hoàng hôn) — tiêu đề phải nói đúng điều đó thay
   *  vì hứa "đang nhìn thấy" giữa ban ngày. */
  tonightMode?: boolean;
}) {
  const t = useTranslations("nightSky");

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0D1730] p-4">
      <h2 className="text-[13px] font-semibold tracking-[0.08em] uppercase">
        {tonightMode
          ? t("visibleTonight")
          : isNow
            ? t("visibleNow")
            : t("visibleAtTime")}
      </h2>
      {/* CTA chính của cả trang (redesign): nút accent vàng đầy bề
          ngang ngay đầu thẻ — trước đây là một nút viền nhỏ ở góc,
          người đọc gần như không thấy có tour. */}
      {onStartTour && (
        <button
          type="button"
          onClick={onStartTour}
          disabled={!report}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FFD84D] to-[#F0BE2E] px-4 py-3 text-sm font-semibold text-[#1A1602] shadow-[0_10px_28px_rgba(255,216,77,0.28)] transition hover:brightness-105 disabled:opacity-50"
        >
          <Play className="size-4 fill-current" />
          {t("tourStart")}
        </button>
      )}

      {!report && (
        <p className="mt-3 animate-pulse text-sm text-muted-foreground">
          {t("panelLoading")}
        </p>
      )}
    </section>
  );
}
