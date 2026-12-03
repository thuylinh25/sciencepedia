"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, Star, X } from "lucide-react";

import { Link } from "@/i18n/navigation";
import type { BodyMagnitudeDistance } from "@/lib/night-sky/astro";
import {
  findCatalogEntry,
  type CatalogEntry,
} from "@/lib/night-sky/catalog";
import type { SelectedObjectData } from "@/components/night-sky/object-panel";
import {
  fmtAzDms,
  fmtDecDms,
  fmtEventTime,
  fmtRaDms,
} from "@/components/night-sky/sky-format";
import { Badge } from "@/components/ui/badge";

/**
 * Thẻ thông tin RÚT GỌN nổi trên bản đồ khi chọn một thiên thể — theo
 * mẫu thẻ của các planetarium (bản mockup đã duyệt 03/12/2026): các số
 * chính tại đúng thời điểm đang xem, dạng độ–phút–giây. Bản ĐẦY ĐỦ vẫn
 * ở panel trong sidebar; thẻ này chỉ là lớp đọc nhanh trên khung trời
 * và chỉ hiện ở màn hình lớn (điện thoại đã có panel trong sheet).
 * Chỉ link nội bộ Sciencepedia, theo quyết định của Linh.
 */
export function ObjectCard({
  entry,
  data,
  tz,
  viewedTime,
  onClose,
  isFavorite,
  onToggleFavorite,
}: {
  entry: CatalogEntry;
  data: SelectedObjectData | null;
  tz: string;
  viewedTime: Date;
  onClose: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const name = isEnglish ? entry.nameEn : entry.nameVi;
  const nf = (digits: number) =>
    new Intl.NumberFormat(isEnglish ? "en-US" : "vi-VN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });

  const typeLabel =
    entry.type === "sun"
      ? t("typeSun")
      : entry.type === "moon"
        ? t("typeMoon")
        : entry.type === "planet"
          ? t("typePlanet")
          : t("typeStar");

  const subtitle =
    entry.type === "star" && entry.designation
      ? entry.designation
      : isEnglish
        ? entry.nameVi
        : entry.nameEn;

  const rows: Array<{ label: string; value: string; note?: string }> = [];
  if (data?.kind === "body") {
    const { report, magDist } = data;
    rows.push({
      label: t("statMagnitude"),
      value: magDist.magnitude.toFixed(2),
      note: t("cardAtViewedTime"),
    });
    rows.push({
      label: t("cardDistance"),
      value: formatBodyDistance(magDist, t, nf),
      note: t("cardAtViewedTime"),
    });
    rows.push({
      label: t("cardRaDec"),
      value: `${fmtRaDms(report.raHours)} · ${fmtDecDms(report.decDeg)}`,
    });
    rows.push({
      label: t("cardAzAlt"),
      value: `${fmtAzDms(report.azimuthDeg)} · ${fmtDecDms(report.altitudeDeg)}`,
    });
    rows.push({
      label: `${t("statRise")} / ${t("statSet")}`,
      value:
        report.rise && report.set
          ? `${fmtEventTime(tz, report.rise, locale, viewedTime)} / ${fmtEventTime(tz, report.set, locale, viewedTime)}`
          : "—",
    });
  } else if (data?.kind === "fixed" && data.star) {
    const star = data.star;
    if (entry.magnitude !== undefined) {
      rows.push({
        label: t("statMagnitude"),
        value: entry.magnitude.toFixed(2),
      });
    }
    if (entry.distanceLy !== undefined) {
      rows.push({
        label: t("cardDistance"),
        value: `${entry.distanceApprox ? "≈ " : ""}${t("cardDistanceLy", {
          value: nf(entry.distanceLy >= 100 ? 0 : 2).format(entry.distanceLy),
        })}`,
      });
    }
    if (entry.designationShort || entry.catalogIds) {
      rows.push({
        label: t("cardAlsoKnown"),
        value: [entry.designationShort, entry.catalogIds]
          .filter(Boolean)
          .join(" · "),
      });
    }
    if (entry.spectralType) {
      rows.push({ label: t("cardSpectral"), value: entry.spectralType });
    }
    rows.push({
      label: t("cardRaDec"),
      value: `${fmtRaDms(star.raHours)} · ${fmtDecDms(star.decDeg)}`,
    });
    rows.push({
      label: t("cardAzAlt"),
      value: `${fmtAzDms(star.azimuthDeg)} · ${fmtDecDms(star.altitudeDeg)}`,
    });
    rows.push({
      label: `${t("statRise")} / ${t("statSet")}`,
      value:
        star.rise && star.set
          ? `${fmtEventTime(tz, star.rise, locale, viewedTime)} / ${fmtEventTime(tz, star.set, locale, viewedTime)}`
          : star.rise === null && star.set === null
            ? t("cardCircumpolar")
            : "—",
    });
  }

  const hostConstellation =
    entry.type === "star" && entry.constellationId
      ? findCatalogEntry(entry.constellationId)
      : undefined;
  /* Thẻ rút gọn chỉ mang MỘT dòng sự kiện (fact* của danh mục, vốn viết
     cho thẻ tour) thay vì đoạn mô tả đầy đủ của panel — đoạn dài bị
     line-clamp cắt giữa câu trông như lỗi. Sao dùng câu chòm chứa. */
  const description =
    entry.type === "star" && hostConstellation
      ? t("starInConstellation", {
          name: isEnglish ? hostConstellation.nameEn : hostConstellation.nameVi,
        })
      : isEnglish
        ? (entry.factEn ?? entry.descriptionEn)
        : (entry.factVi ?? entry.descriptionVi);

  return (
    <section
      aria-label={name}
      className="pointer-events-auto w-[336px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/10 bg-[#0D1730]/95 p-4 text-slate-100 shadow-2xl backdrop-blur"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display truncate text-lg font-bold tracking-tight">
            {name}
          </h3>
          <p className="truncate text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Badge variant="soft">{typeLabel}</Badge>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={isFavorite ?? false}
              aria-label={isFavorite ? t("favoriteRemove") : t("favoriteAdd")}
              title={isFavorite ? t("favoriteRemove") : t("favoriteAdd")}
              className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Star
                className={
                  isFavorite
                    ? "size-4 fill-amber-400 text-amber-400"
                    : "size-4"
                }
              />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t("cardClose")}
            className="rounded-full p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {!data ? (
        <p className="mt-3 animate-pulse text-sm text-slate-400">
          {t("panelLoading")}
        </p>
      ) : (
        <>
          <dl className="mt-3 space-y-1.5">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <dt className="shrink-0 text-xs text-slate-400">{row.label}</dt>
                <dd className="text-right tabular-nums">
                  <span className="font-semibold">{row.value}</span>
                  {row.note && (
                    <span className="block text-[11px] font-normal text-slate-500">
                      {row.note}
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          {description && (
            <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-slate-300">
              {description}
            </p>
          )}

          <Link
            href={`/search?q=${encodeURIComponent(name)}`}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#FFD84D] underline-offset-4 hover:underline"
          >
            {t("linkArticles", { name })}
            <ArrowUpRight className="size-3.5" />
          </Link>
        </>
      )}
    </section>
  );
}

/** Khoảng cách thiên thể hệ Mặt Trời: bậc tỷ/triệu km cho gọn, kèm AU —
    riêng Mặt Trăng (0,0026 AU) thì chỉ hiện km. */
function formatBodyDistance(
  magDist: BodyMagnitudeDistance,
  t: (key: string, values?: Record<string, string>) => string,
  nf: (digits: number) => Intl.NumberFormat,
): string {
  const km = magDist.distanceKm;
  const au = magDist.distanceAu;
  const head =
    km >= 1e9
      ? t("cardBillionKm", { value: nf(2).format(km / 1e9) })
      : km >= 1e6
        ? t("cardMillionKm", { value: nf(1).format(km / 1e6) })
        : `${nf(0).format(km)} km`;
  return au >= 0.1 ? `${head} · ${nf(2).format(au)} AU` : head;
}
