"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { findCatalogEntry } from "@/lib/night-sky/catalog";
import type {
  MeteorShower,
  ShowerActivity,
} from "@/lib/night-sky/showers";
import { fmtDegrees } from "@/components/night-sky/sky-format";
import { Badge } from "@/components/ui/badge";

/** Vị trí điểm phát xạ đã tính cho nơi + lúc đang xem (cùng bộ số
    trang dùng để vẽ vòng ngắm chọn). */
export type SelectedShowerData = {
  altitudeDeg: number;
  azimuthDeg: number;
  compassVi: string;
  compassEn: string;
};

/** "13 tháng 12" / "Dec 13" — dựng từ số tháng/ngày danh nghĩa bằng
    mốc UTC cố định để nhãn không bao giờ trôi theo múi giờ của máy
    hay của điểm quan sát: ngày cực điểm là một sự kiện lịch, không
    phải một thời điểm cần đổi múi. */
function fmtMonthDay(month: number, day: number, isEnglish: boolean): string {
  const probe = new Date(Date.UTC(2026, month - 1, day));
  const monthName = new Intl.DateTimeFormat(isEnglish ? "en-GB" : "vi-VN", {
    month: isEnglish ? "short" : "long",
    timeZone: "UTC",
  }).format(probe);
  return isEnglish ? `${monthName} ${day}` : `${day} ${monthName}`;
}

function fmtWindow(shower: MeteorShower, isEnglish: boolean): string {
  if (shower.startMonth === shower.endMonth) {
    const probe = new Date(Date.UTC(2026, shower.startMonth - 1, 1));
    const monthName = new Intl.DateTimeFormat(isEnglish ? "en-GB" : "vi-VN", {
      month: isEnglish ? "short" : "long",
      timeZone: "UTC",
    }).format(probe);
    return isEnglish
      ? `${monthName} ${shower.startDay}–${shower.endDay}`
      : `${shower.startDay}–${shower.endDay} ${monthName}`;
  }
  return `${fmtMonthDay(shower.startMonth, shower.startDay, isEnglish)} – ${fmtMonthDay(shower.endMonth, shower.endDay, isEnglish)}`;
}

/**
 * Panel thông tin mưa sao băng — cùng khung trình bày với
 * `ObjectPanel` (nút quay lại, tiêu đề, thẻ loại, đoạn mô tả, lưới
 * số liệu, dòng gợi ý quan sát, hàng hành động) nhưng dữ kiện đến từ
 * `lib/night-sky/showers.ts`: cửa sổ hoạt động và điểm phát xạ khớp
 * engine, cực điểm khớp ước lệ sự kiện của trang, ZHR/thiên thể
 * mẹ/tốc độ là con số danh nghĩa IMO và được chú thích là điều kiện
 * lý tưởng ngay dưới lưới số liệu.
 *
 * Không có nút "Soi sâu": điểm phát xạ không phải một đích thật bên
 * Bản đồ bầu trời sâu — giữ đúng tiền lệ PR-B (chỉ gắn khi có đích).
 */
export function ShowerPanel({
  activity,
  data,
  onBack,
}: {
  activity: ShowerActivity;
  data: SelectedShowerData | null;
  onBack: () => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const { shower } = activity;
  const name = isEnglish ? shower.nameEn : shower.nameVi;
  const altName = isEnglish ? shower.nameVi : shower.nameEn;
  const description = isEnglish
    ? shower.descriptionEn
    : shower.descriptionVi;

  const radiantConstellation = findCatalogEntry(
    shower.radiantConstellationId,
  );
  const compass = data
    ? isEnglish
      ? data.compassEn
      : data.compassVi
    : null;

  const stats: { label: string; value: string }[] = [];
  if (data) {
    stats.push({
      label: t("statAltitude"),
      value: fmtDegrees(data.altitudeDeg),
    });
  }
  if (compass) {
    stats.push({ label: t("statDirection"), value: compass });
  }
  stats.push({
    label: t("statShowerPeak"),
    value: fmtMonthDay(shower.peakMonth, shower.peakDay, isEnglish),
  });
  stats.push({
    label: t("statShowerWindow"),
    value: fmtWindow(shower, isEnglish),
  });
  stats.push({ label: t("statZhr"), value: `~${shower.zhr}` });
  stats.push({
    label: t("statParent"),
    value: isEnglish ? shower.parentEn : shower.parentVi,
  });
  if (radiantConstellation) {
    stats.push({
      label: t("statRadiant"),
      value: isEnglish
        ? radiantConstellation.nameEn
        : radiantConstellation.nameVi,
    });
  }
  stats.push({
    label: t("statSpeed"),
    value: `${shower.speedKmS} km/s`,
  });

  const viewing = (): string => {
    const parts: string[] = [];
    const days = activity.daysToPeak;
    if (Math.abs(days) <= 1) parts.push(t("showerPeakTonight"));
    else if (days > 1)
      parts.push(t("showerPeakSoon", { days: Math.ceil(days) }));
    else parts.push(t("showerPeakPast", { days: Math.ceil(-days) }));
    if (data) {
      if (data.altitudeDeg <= 0) parts.push(t("showerRadiantBelow"));
      else if (data.altitudeDeg < 25) parts.push(t("showerRadiantLow"));
      else parts.push(t("showerRadiantHigh"));
    }
    return parts.join(" ");
  };

  return (
    <section className="rounded-2xl border bg-card p-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        {t("backToList")}
      </button>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            {name}
          </h2>
          <p className="text-sm text-muted-foreground">{altName}</p>
        </div>
        <Badge variant="soft">{t("typeMeteorShower")}</Badge>
      </div>

      {!data ? (
        <p className="mt-4 animate-pulse text-sm text-muted-foreground">
          {t("panelLoading")}
        </p>
      ) : (
        <>
          <p className="mt-4 text-sm leading-relaxed">{description}</p>

          <dl className="mt-4 grid grid-cols-2 gap-3">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl bg-background px-3 py-2"
              >
                <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                <dd className="mt-0.5 text-sm font-semibold">{stat.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
            {t("showerZhrNote")}
          </p>

          <p className="mt-4 text-sm leading-relaxed">{viewing()}</p>
          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
            {t("showerRadiantNote")}
          </p>

          <div className="mt-5 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/search?q=${encodeURIComponent(name)}`}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition hover:bg-accent"
              >
                {t("linkReadMore")}
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
