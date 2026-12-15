"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { SkyEvent } from "@/lib/night-sky/events";
import { utcToWallParts } from "@/lib/night-sky/timezone";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Lịch chọn ngày/giờ của thanh công cụ bầu trời đêm (mockup Linh duyệt
 * 2026-12-07): lưới tháng mở đầu tuần vào thứ Hai, ngày có sự kiện ghi
 * luôn tên sự kiện trong ô, hàng cuối là ô giờ + nút "Bây giờ".
 *
 * Sự kiện KHÔNG có dữ liệu riêng ở đây: `eventsForMonth` do trang cha
 * cấp, chạy module `upcomingSkyEvents` với điểm dò là đầu tháng đang
 * xem để lật tới tháng nào cũng có tên sự kiện đúng.
 *
 * Mọi mốc ngày tính theo giờ tường tại múi giờ của nơi đang xem
 * (`utcToWallParts`), nhất quán với phần còn lại của trang: ngày
 * đang chọn là ngày địa phương của `time`, "hôm nay" là ngày địa
 * phương của hiện tại thật. Tên tháng/thứ lấy từ Intl theo locale
 * đang hoạt động.
 */
export function SkyCalendar({
  tz,
  time,
  eventsForMonth,
  onPickDay,
  onPickTime,
  onNow,
}: {
  tz: string;
  /** Thời điểm đang xem — quyết định ngày đang chọn + giờ giữ lại. */
  time: Date;
  eventsForMonth: (year: number, month: number) => SkyEvent[];
  onPickDay: (year: number, month: number, day: number) => void;
  onPickTime: (hour: number, minute: number) => void;
  onNow: () => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const intlLocale = isEnglish ? "en-GB" : "vi-VN";

  const selected = utcToWallParts(tz, time);
  /* Tháng đang lật xem: khởi tạo từ tháng của giờ đang xem; component
     được mount lại mỗi lần mở lịch nên luôn bắt đầu ở tháng hiện tại
     của bầu trời đang xem. */
  const [view, setView] = useState({
    year: selected.year,
    month: selected.month,
  });

  const today = useMemo(() => utcToWallParts(tz, new Date()), [tz]);

  /* Tên sự kiện theo ngày trong tháng đang xem: một ngày có thể có
     hai sự kiện (mưa sao băng trùng pha trăng) — ô chỉ chứa một tên
     nên lấy sự kiện sớm nhất trong ngày; mảng từ module đã sắp theo
     thời gian nên phần tử đầu tiên trúng ngày là đúng. */
  const eventByDay = useMemo(() => {
    const map = new Map<number, string>();
    for (const event of eventsForMonth(view.year, view.month)) {
      const day = utcToWallParts(tz, event.instant).day;
      if (!map.has(day)) {
        map.set(day, isEnglish ? event.nameEn : event.nameVi);
      }
    }
    return map;
  }, [eventsForMonth, isEnglish, tz, view.month, view.year]);

  const monthTitle = useMemo(() => {
    const name = new Intl.DateTimeFormat(intlLocale, {
      month: "long",
    }).format(new Date(Date.UTC(view.year, view.month - 1, 1)));
    return `${name.charAt(0).toUpperCase()}${name.slice(1)} · ${view.year}`;
  }, [intlLocale, view.month, view.year]);

  /* Thứ trong tuần bắt đầu từ thứ Hai: 2024-01-01 là thứ Hai, lấy
     tên ngắn của 7 ngày liên tiếp từ ngày đó theo locale. */
  const weekdays = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(intlLocale, { weekday: "short" });
    return Array.from({ length: 7 }, (_, i) =>
      fmt.format(new Date(Date.UTC(2024, 0, 1 + i))),
    );
  }, [intlLocale]);

  /* 42 ô = 6 hàng × 7 ngày, bắt đầu từ thứ Hai của tuần chứa ngày 1.
     Ngày là khái niệm lịch trừu tượng (không gắn múi giờ) nên tính
     bằng số học UTC trên chính bộ ba năm/tháng/ngày. */
  const cells = useMemo(() => {
    const firstWeekday = new Date(
      Date.UTC(view.year, view.month - 1, 1),
    ).getUTCDay();
    const offset = (firstWeekday + 6) % 7;
    const start = Date.UTC(view.year, view.month - 1, 1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start + i * 86_400_000);
      return {
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
      };
    });
  }, [view.month, view.year]);

  const shiftMonth = (delta: number) => {
    setView((v) => {
      const total = v.year * 12 + (v.month - 1) + delta;
      return { year: Math.floor(total / 12), month: (total % 12) + 1 };
    });
  };

  return (
    <div
      role="dialog"
      aria-label={t("timeLabel")}
      className="w-full max-w-[25rem] rounded-2xl border border-white/10 bg-stage-bar/95 p-4 shadow-overlay backdrop-blur-glass-md"
    >
      <div className="mb-2 flex items-center justify-between">
        <p className="text-base font-bold text-white">{monthTitle}</p>
        <div className="flex gap-1.5">
          <button
            type="button"
            aria-label={t("calendarPrevMonth")}
            onClick={() => shiftMonth(-1)}
            className="max-lg:min-h-11 max-lg:min-w-11 grid size-7 place-items-center rounded-lg bg-white/[0.06] text-stage-soft transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label={t("calendarNextMonth")}
            onClick={() => shiftMonth(1)}
            className="max-lg:min-h-11 max-lg:min-w-11 grid size-7 place-items-center rounded-lg bg-white/[0.06] text-stage-soft transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-[3px]">
        {weekdays.map((weekday) => (
          <div
            key={weekday}
            className="py-1 text-center text-meta font-semibold text-stage-faint"
          >
            {weekday}
          </div>
        ))}
        {cells.map((cell) => {
          const inMonth = cell.year === view.year && cell.month === view.month;
          const isSelected =
            cell.year === selected.year &&
            cell.month === selected.month &&
            cell.day === selected.day;
          const isToday =
            cell.year === today.year &&
            cell.month === today.month &&
            cell.day === today.day;
          const eventName = inMonth ? eventByDay.get(cell.day) : undefined;
          return (
            <button
              key={`${cell.year}-${cell.month}-${cell.day}`}
              type="button"
              onClick={() => {
                onPickDay(cell.year, cell.month, cell.day);
                if (!inMonth) setView({ year: cell.year, month: cell.month });
              }}
              className={cn(
                "flex min-h-11 flex-col items-center rounded-[10px] px-0.5 pt-1.5 pb-1 text-sm transition-colors",
                isSelected
                  ? "bg-stage-accent text-[#1a1405]"
                  : eventName
                    ? "bg-stage-accent/10 hover:bg-stage-accent/20"
                    : "hover:bg-white/10",
                !inMonth && !isSelected && "opacity-40",
                isToday &&
                  !isSelected &&
                  "outline-1 -outline-offset-1 outline-white/40",
              )}
            >
              <span className="leading-none font-semibold">{cell.day}</span>
              {eventName && (
                <span
                  className={cn(
                    "mt-1 text-meta leading-[1.15] font-semibold break-words",
                    isSelected ? "text-[#7c5410]" : "text-stage-accent",
                  )}
                >
                  {isSelected ? eventName : `● ${eventName}`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-2.5 border-t border-white/10 pt-3">
        <label
          htmlFor="sky-calendar-time"
          className="text-panel text-stage-dim"
        >
          {t("calendarTimeLabel")}
        </label>
        <input
          id="sky-calendar-time"
          type="time"
          value={`${pad(selected.hour)}:${pad(selected.minute)}`}
          onChange={(event) => {
            const match = /^(\d{2}):(\d{2})/.exec(event.target.value);
            if (match) onPickTime(Number(match[1]), Number(match[2]));
          }}
          className="max-lg:min-h-11 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm font-semibold text-stage-fg [color-scheme:dark]"
        />
        <Button
          type="button"
          variant="stage"
          size="sm"
          onClick={onNow}
          className="ml-auto inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-panel font-bold text-stage-accent-ink hover:bg-[#ffe27a] lg:min-h-0"
        >
          {t("now")}
        </Button>
      </div>
    </div>
  );
}
