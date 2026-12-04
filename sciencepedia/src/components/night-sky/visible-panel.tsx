"use client";

import { useLocale, useTranslations } from "next-intl";
import { Play, Sun } from "lucide-react";

import type { SkyReport } from "@/lib/night-sky/astro";
import { fmtEventTime } from "@/components/night-sky/sky-format";

/**
 * Thẻ đầu cột panel: trạng thái Mặt Trời tại nơi/giờ đang xem + nút mở
 * tour dẫn. Trước đây thẻ này còn kèm danh sách hành tinh "đang nhìn
 * thấy" và dòng Mặt Trăng/sao chổi — Linh bỏ cả danh sách lẫn bản tin
 * AI (2026-12-04) để cột panel gọn lại; muốn xem thiên thể nào thì
 * tìm ở ô tìm kiếm ngay dưới hoặc chạm thẳng trên khung trời, panel
 * chi tiết vẫn mở như cũ.
 */
export function VisiblePanel({
  report,
  placeLabel,
  tz,
  viewedTime,
  isNow,
  onStartTour,
  tonightMode,
  tonightSunset,
}: {
  report: SkyReport | null;
  placeLabel: string;
  tz: string;
  viewedTime: Date;
  isNow: boolean;
  /** Mở tour dẫn — tour dựng từ chính báo cáo này (xem `tour.ts`). */
  onStartTour?: () => void;
  /** Đang xem bầu trời TỐI NAY (giờ đang xem là ban ngày, báo cáo
   *  được tính tại hoàng hôn) — tiêu đề và gợi ý phải nói đúng điều
   *  đó thay vì hứa "đang nhìn thấy" giữa ban ngày. */
  tonightMode?: boolean;
  /** Hoàng hôn của ngày đang xem (từ báo cáo tại giờ đang xem) —
   *  ở chế độ tối nay, dòng Mặt Trời phải nói về TỐI NAY (hoàng hôn
   *  mấy giờ, tối hẳn từ mấy giờ) thay vì mượn trạng thái tại đúng
   *  khoảnh khắc hoàng hôn, vốn luôn là "chạng vạng" và đọc như thể
   *  trời đang chạng vạng ngay giữa ban ngày. */
  tonightSunset?: Date | null;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();

  const sunBanner = (): string => {
    if (!report) return "";
    const { sun } = report;
    if (tonightMode) {
      return tonightSunset
        ? sun.darkTime
          ? t("sunDayTonight", {
              place: placeLabel,
              sunset: fmtEventTime(tz, tonightSunset, locale, viewedTime),
              dark: fmtEventTime(tz, sun.darkTime, locale, viewedTime),
            })
          : t("sunDayTonightNoDark", {
              place: placeLabel,
              sunset: fmtEventTime(tz, tonightSunset, locale, viewedTime),
            })
        : t("sunNoEvent", { place: placeLabel });
    }
    if (sun.state === "day") {
      return sun.sunset
        ? t("sunDay", {
            place: placeLabel,
            time: fmtEventTime(tz, sun.sunset, locale, viewedTime),
          })
        : t("sunNoEvent", { place: placeLabel });
    }
    if (sun.state === "twilight") {
      return sun.darkTime
        ? t("sunTwilight", {
            place: placeLabel,
            time: fmtEventTime(tz, sun.darkTime, locale, viewedTime),
          })
        : t("sunTwilightNoDark", { place: placeLabel });
    }
    if (!sun.sunrise) return t("sunNoEvent", { place: placeLabel });
    const sunrise = fmtEventTime(tz, sun.sunrise, locale, viewedTime);
    return isNow
      ? t("sunNightTonight", { place: placeLabel, time: sunrise })
      : t("sunNight", { place: placeLabel, time: sunrise });
  };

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

      {!report ? (
        <p className="mt-3 animate-pulse text-sm text-muted-foreground">
          {t("panelLoading")}
        </p>
      ) : (
        <>
          <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
            <Sun className="mt-0.5 size-4 shrink-0 text-amber-500" />
            <span>{sunBanner()}</span>
          </p>
          {tonightMode && (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {t("tonightHint")}
            </p>
          )}
        </>
      )}
    </section>
  );
}
