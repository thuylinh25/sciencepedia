"use client";

import { useTranslations } from "next-intl";
import { Play, Sunrise } from "lucide-react";

import type { SkyReport } from "@/lib/night-sky/astro";

/**
 * Thẻ đầu cột panel: tiêu đề + dòng ban ngày (khi có) + nút mở tour
 * dẫn. Khối này từng mang thêm danh sách thiên thể "đang nhìn thấy",
 * bản tin AI và hai dòng trạng thái Mặt Trời — Linh đã bỏ cả ba
 * (2026-12-04). Riêng dòng "Ban ngày — bầu trời đêm bắt đầu lúc …"
 * thì cô ấy yêu cầu GIỮ nhưng chuyển chỗ cùng ngày: từ chip nổi trên
 * khung trời (ở khung hẹp bị nút la bàn che mất chữ) xuống đây, ngay
 * dưới tiêu đề. Muốn xem thiên thể nào thì tìm ở ô tìm kiếm ngay
 * dưới hoặc chạm thẳng trên khung trời, panel chi tiết vẫn mở như cũ.
 */
export function VisiblePanel({
  report,
  isNow,
  onStartTour,
  tonightMode,
  dayNote,
}: {
  report: SkyReport | null;
  isNow: boolean;
  /** Mở tour dẫn — tour dựng từ chính báo cáo này (xem `tour.ts`). */
  onStartTour?: () => void;
  /** Đang xem bầu trời TỐI NAY (giờ đang xem là ban ngày, báo cáo
   *  được tính tại hoàng hôn) — tiêu đề phải nói đúng điều đó thay
   *  vì hứa "đang nhìn thấy" giữa ban ngày. */
  tonightMode?: boolean;
  /** Dòng "Ban ngày — bầu trời đêm bắt đầu lúc …" đã định dạng sẵn
   *  (trang tính từ báo cáo của giờ đang xem); null = không hiện. */
  dayNote?: string | null;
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
      {dayNote && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-100/90">
          <Sunrise className="size-3.5 shrink-0" />
          {dayNote}
        </p>
      )}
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
