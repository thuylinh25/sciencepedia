"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowUpRight, Star } from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  isMoonFaint,
  type BodyMagnitudeDistance,
  type BodyReport,
  type MoonReport,
  type StarReport,
} from "@/lib/night-sky/astro";
import {
  findCatalogEntry,
  type CatalogEntry,
} from "@/lib/night-sky/catalog";
import { constellationMeaning } from "@/lib/night-sky/constellation-meaning";
import {
  centuryOrdinalEn,
  lightDepartureEra,
  lightDuration,
  lightSecondsFromKm,
  skyTargetForCatalogId,
} from "@/lib/night-sky/story";
import {
  fmtDayMonth,
  fmtDegrees,
  fmtEventTime,
} from "@/components/night-sky/sky-format";
import { Badge } from "@/components/ui/badge";

/** Dữ liệu đã tính cho thiên thể đang chọn: thiên thể hệ Mặt Trời đi qua
    báo cáo mọc/lặn của `astro.ts`; sao, thiên thể sâu và chòm sao chỉ có
    độ cao/phương vị của điểm cố định (tâm chòm / vị trí thiên thể). */
export type SelectedObjectData =
  | { kind: "body"; report: BodyReport; magDist: BodyMagnitudeDistance }
  | {
      kind: "fixed";
      altitudeDeg: number;
      azimuthDeg: number;
      compassVi: string;
      compassEn: string;
      /** Sao và thiên thể sâu có thêm báo cáo đầy đủ (toạ độ theo thời
          điểm + mọc/lặn qua kinh tuyến) cho thẻ thông tin; tâm chòm
          sao thì chỉ có độ cao/phương vị như cũ. */
      star?: StarReport;
    };

/**
 * Panel thông tin thiên thể của Sciencepedia — thay hộp thông tin mặc
 * định của engine (đã vô hiệu hoá trong `virtualsky.js`). Mọi con số đều
 * do astronomy-engine tính cho đúng nơi + lúc đang xem; phần chữ là nội
 * dung biên tập trong `catalog.ts` hoặc câu ghép từ chính dữ liệu đó.
 */
export function ObjectPanel({
  entry,
  data,
  moon,
  tz,
  viewedTime,
  onBack,
  isFavorite,
  onToggleFavorite,
}: {
  entry: CatalogEntry;
  data: SelectedObjectData | null;
  moon: MoonReport | null;
  tz: string;
  viewedTime: Date;
  onBack: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";
  const name = isEnglish ? entry.nameEn : entry.nameVi;
  const altName = isEnglish ? entry.nameVi : entry.nameEn;

  const altitude = data
    ? data.kind === "body"
      ? data.report.altitudeDeg
      : data.altitudeDeg
    : null;
  const compass = data
    ? data.kind === "body"
      ? isEnglish
        ? data.report.compassEn
        : data.report.compassVi
      : isEnglish
        ? data.compassEn
        : data.compassVi
    : null;

  const typeLabel =
    entry.type === "sun"
      ? t("typeSun")
      : entry.type === "moon"
        ? t("typeMoon")
        : entry.type === "planet"
          ? t("typePlanet")
          : entry.type === "star"
            ? t("typeStar")
            : entry.type === "dso"
              ? t(
                  entry.dsoKind === "galaxy"
                    ? "typeGalaxy"
                    : entry.dsoKind === "nebula"
                      ? "typeNebula"
                      : entry.dsoKind === "open-cluster"
                        ? "typeOpenCluster"
                        : entry.dsoKind === "globular-cluster"
                          ? "typeGlobularCluster"
                          : "typeSupernovaRemnant",
                )
              : t("typeConstellation");

  const feasibility = (): string => {
    if (!data || altitude === null) return "";
    if (altitude <= 0) {
      if (
        data.kind === "body" &&
        data.report.rise &&
        data.report.rise.getTime() > viewedTime.getTime() - 15 * 60_000
      ) {
        return t("belowHorizonRises", {
          time: fmtEventTime(tz, data.report.rise, locale, viewedTime),
        });
      }
      return t("belowHorizon");
    }
    switch (entry.type) {
      case "sun":
        return t("feasibilitySun");
      case "moon":
        /* Trăng non dưới ngưỡng mờ (~5% mặt sáng) thì không được hứa
           "nhìn rõ bằng mắt thường": lưỡi liềm gần như vô hình dù
           đang ở trên chân trời (QA production 2026-12-08). */
        if (moon && isMoonFaint(moon.illumFraction)) {
          return t("feasibilityMoonFaint", {
            pct: Math.max(1, Math.round(moon.illumFraction * 100)),
          });
        }
        return t("feasibilityNakedEye");
      case "planet":
        if (entry.body === "Mercury") return t("feasibilityMercury");
        if (entry.body === "Uranus") return t("feasibilityBinoculars");
        if (entry.body === "Neptune") return t("feasibilityTelescope");
        return t("feasibilityNakedEye");
      case "star": {
        const mag = entry.magnitude ?? 3;
        if (mag <= 1.5) return t("feasibilityStarBright");
        if (mag <= 2.5) return t("feasibilityStar");
        return t("feasibilityStarFaint");
      }
      case "dso": {
        // Thiên thể sâu là vật thể MỞ RỘNG: cùng một cấp sao tích phân
        // khó thấy hơn sao điểm, nên các mốc nới hơn thang của sao —
        // M45 (1,6) và M31/M42 (3,4–4,0) thấy bằng mắt thường ở trời
        // tối, M13 (5,8) là đất của ống nhòm, phần còn lại cần kính.
        const mag = entry.magnitude ?? 9;
        if (mag <= 2) return t("feasibilityNakedEye");
        if (mag <= 4.5) return t("feasibilityStar");
        if (mag <= 6.5) return t("feasibilityBinoculars");
        return t("feasibilityTelescope");
      }
      case "constellation":
        return t("feasibilityConstellation");
      default:
        return "";
    }
  };

  const numFmt = (opts?: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(isEnglish ? "en-US" : "vi-VN", opts);

  /** Sao và thiên thể sâu đều mang khoảng cách danh mục theo năm ánh
      sáng (khác hẳn khoảng cách SỐNG của thiên thể hệ Mặt Trời). */
  const catalogDistanceLy =
    entry.type === "star" || entry.type === "dso"
      ? entry.distanceLy
      : undefined;

  /** Khoảng cách danh mục, định dạng một lần để ô thống kê và hộp thời
      gian ánh sáng dùng chung một con số. Thiên thể gần giữ nhiều chữ
      số lẻ (Sirius 8,61), thiên thể xa làm tròn nguyên (548). */
  const distanceYearsText =
    catalogDistanceLy !== undefined
      ? numFmt({
          maximumFractionDigits:
            catalogDistanceLy < 20 ? 2 : catalogDistanceLy < 100 ? 1 : 0,
        }).format(catalogDistanceLy)
      : null;

  const hostConstellation =
    (entry.type === "star" || entry.type === "dso") && entry.constellationId
      ? findCatalogEntry(entry.constellationId)
      : undefined;

  /** Đoạn kể biên tập của chính thiên thể (9 thiên thể hệ Mặt Trời và
      8 thiên thể sâu có sẵn; sao mới có cho sao đã viết riêng — đầu
      tiên là Betelgeuse). Sao chưa có đoạn kể thì thẻ dùng câu ghép
      trung tính như cũ. */
  const storyText = isEnglish ? entry.descriptionEn : entry.descriptionVi;
  const hasStory =
    Boolean(storyText) && entry.type !== "constellation";

  /** Đích "Soi sâu" bên Bản đồ bầu trời sâu — chỉ thiên thể có ánh xạ
      tường minh trong `story.ts` mới có, còn lại là null. */
  const deepTarget = skyTargetForCatalogId(entry.id);

  /**
   * Hộp thời gian ánh sáng: với thiên thể hệ Mặt Trời là khoảng cách
   * SỐNG tại thời điểm đang xem quy ra thời gian ánh sáng; với sao và
   * thiên thể sâu là khoảng cách danh mục (năm ánh sáng = số năm ánh
   * sáng đã đi), kèm khung thế kỷ khi năm khởi hành đủ xa và còn trong
   * Công nguyên.
   */
  let lightBox: { main: string; sub: string } | null = null;
  if (data?.kind === "body") {
    const duration = lightDuration(
      lightSecondsFromKm(data.magDist.distanceKm),
    );
    const durationText = t(
      duration.unit === "second"
        ? "lightDurationSecond"
        : duration.unit === "minute"
          ? "lightDurationMinute"
          : "lightDurationHour",
      { value: duration.value },
    );
    const distanceText = `${numFmt({ notation: "compact", compactDisplay: "long", maximumFractionDigits: 2 }).format(data.magDist.distanceKm)} km · ${numFmt({ maximumFractionDigits: 2 }).format(data.magDist.distanceAu)} AU`;
    lightBox = {
      main: t("lightTimeBody", { name, duration: durationText }),
      sub: t("lightDistanceNow", { distance: distanceText }),
    };
  } else if (catalogDistanceLy !== undefined && distanceYearsText !== null) {
    const era = lightDepartureEra(catalogDistanceLy, viewedTime);
    lightBox = {
      main: era
        ? t("lightTimeStarEra", {
            name,
            years: distanceYearsText,
            century: isEnglish
              ? centuryOrdinalEn(era.century)
              : String(era.century),
          })
        : t("lightTimeStar", { name, years: distanceYearsText }),
      sub:
        t("lightDistanceStar", { ly: distanceYearsText }) +
        (entry.distanceApprox
          ? ` · ${t(entry.type === "dso" ? "lightDistanceApproxNoteDso" : "lightDistanceApproxNote")}`
          : ""),
    };
  }

  const stats: Array<{ label: string; value: string }> = [];
  if (data && altitude !== null && compass) {
    stats.push({ label: t("statAltitude"), value: fmtDegrees(altitude) });
    stats.push({ label: t("statDirection"), value: compass });
  }
  if (data?.kind === "body") {
    const report = data.report;
    stats.push({
      label: t("statRise"),
      value: report.rise
        ? fmtEventTime(tz, report.rise, locale, viewedTime)
        : "—",
    });
    stats.push({
      label: t("statSet"),
      value: report.set
        ? fmtEventTime(tz, report.set, locale, viewedTime)
        : "—",
    });
    stats.push({
      label: t("statCulmination"),
      value: report.culmination
        ? `${fmtEventTime(tz, report.culmination.time, locale, viewedTime)} · ${fmtDegrees(report.culmination.altitudeDeg)}`
        : "—",
    });
    // Cấp sao + khoảng cách sống của thiên thể: `magDist` đã được tính
    // và truyền vào từ lâu nhưng trước đây không hiện ở đâu cả.
    stats.push({
      label: t("statMagnitude"),
      value: data.magDist.magnitude.toFixed(2),
    });
    stats.push({
      label: t("statDistance"),
      value: `${numFmt({ maximumFractionDigits: 2 }).format(data.magDist.distanceAu)} AU`,
    });
  }
  if (entry.type === "moon" && moon) {
    stats.push({
      label: t("statIllumination"),
      value: `${Math.round(moon.illumFraction * 100)}%`,
    });
    stats.push({
      label: t("statPhase"),
      value: isEnglish ? moon.phaseNameEn : moon.phaseNameVi,
    });
    if (moon.nextFullMoon) {
      stats.push({
        label: t("statNextFull"),
        value: fmtDayMonth(tz, moon.nextFullMoon, locale),
      });
    }
    if (moon.nextNewMoon) {
      stats.push({
        label: t("statNextNew"),
        value: fmtDayMonth(tz, moon.nextNewMoon, locale),
      });
    }
  }
  if (
    (entry.type === "star" || entry.type === "dso") &&
    entry.magnitude !== undefined
  ) {
    stats.push({
      label: t("statMagnitude"),
      value: entry.magnitude.toFixed(2),
    });
  }
  if (
    (entry.type === "star" || entry.type === "dso") &&
    distanceYearsText !== null
  ) {
    stats.push({
      label: t("statDistance"),
      value: `${entry.distanceApprox ? "≈ " : ""}${distanceYearsText} ${t("unitLightYears")}`,
    });
  }
  if (entry.type === "star" && entry.spectralType) {
    stats.push({
      label: t("statSpectral"),
      value: entry.spectralType,
    });
  }
  if (entry.type === "dso" && entry.angularSizeArcmin !== undefined) {
    // Đường kính biểu kiến lớn nhất: từ 90′ trở lên đọc theo độ cho
    // trực quan (M31 ≈ 3,0° — gấp sáu lần Trăng tròn), dưới đó giữ
    // phút cung như các danh mục vẫn ghi.
    const size = entry.angularSizeArcmin;
    stats.push({
      label: t("statAngularSize"),
      value:
        size >= 90
          ? `${numFmt({ maximumFractionDigits: 1 }).format(size / 60)}°`
          : `${numFmt({ maximumFractionDigits: Number.isInteger(size) ? 0 : 1 }).format(size)}′`,
    });
  }
  if (
    (entry.type === "star" || entry.type === "dso") &&
    hostConstellation
  ) {
    stats.push({
      label: t("statConstellation"),
      value: isEnglish ? hostConstellation.nameEn : hostConstellation.nameVi,
    });
  }

  const meaning =
    entry.type === "constellation"
      ? constellationMeaning(entry.id)
      : undefined;

  const isBody = entry.type === "sun" || entry.type === "moon" || entry.type === "planet";

  const description =
    entry.type === "star"
      ? (storyText ??
        (hostConstellation
          ? t("starInConstellation", {
              name: isEnglish
                ? hostConstellation.nameEn
                : hostConstellation.nameVi,
            })
          : undefined))
      : entry.type === "constellation"
        ? undefined
        : storyText;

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
        <div className="flex items-start gap-1.5">
          <Badge variant="soft">{typeLabel}</Badge>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={isFavorite ?? false}
              aria-label={isFavorite ? t("favoriteRemove") : t("favoriteAdd")}
              title={isFavorite ? t("favoriteRemove") : t("favoriteAdd")}
              className="relative after:absolute after:-inset-2.5 after:content-[''] rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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
        </div>
      </div>

      {!data ? (
        <p className="mt-4 animate-pulse text-sm text-muted-foreground">
          {t("panelLoading")}
        </p>
      ) : (
        <>
          {description && (
            <p
              className={`mt-4 text-sm leading-relaxed ${
                hasStory ? "" : "text-muted-foreground"
              }`}
            >
              {description}
            </p>
          )}

          {lightBox && (
            <div className="mt-3 rounded-xl border border-primary/25 bg-primary/[0.07] px-3.5 py-3">
              <p className="text-sm leading-relaxed font-medium">
                {lightBox.main}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {lightBox.sub}
              </p>
            </div>
          )}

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

          {meaning && (
            <div className="mt-5 border-t pt-4">
              <h3 className="font-display text-base font-bold tracking-tight">
                {t("meaningTitle")}
              </h3>
              <dl className="mt-3 space-y-3">
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t("meaningOrigin")}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {isEnglish ? meaning.originEn : meaning.originVi}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {t("statBrightest")}
                  </dt>
                  <dd className="mt-1 text-sm leading-relaxed">
                    {isEnglish ? meaning.brightestEn : meaning.brightestVi}
                  </dd>
                </div>
                {(isEnglish ? meaning.notableEn : meaning.notableVi) && (
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("meaningNotable")}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed">
                      {isEnglish ? meaning.notableEn : meaning.notableVi}
                    </dd>
                  </div>
                )}
                {(isEnglish ? meaning.tipEn : meaning.tipVi) && (
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {t("meaningTip")}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed">
                      {isEnglish ? meaning.tipEn : meaning.tipVi}
                    </dd>
                  </div>
                )}
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {t("constellationNote")}
              </p>
            </div>
          )}

          <p className="mt-4 text-sm leading-relaxed">{feasibility()}</p>

          {/* Hàng hành động của thẻ câu chuyện: "Soi sâu" chỉ hiện khi
              thiên thể có đích thật bên Bản đồ bầu trời sâu; thiên thể
              hệ Mặt Trời lấy mô hình 3D làm hành động chính; "Đọc thêm"
              luôn trỏ về tìm bài viết như đường cũ. */}
          <div className="mt-5 border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {deepTarget ? (
                <Link
                  href={`/space-map?object=${deepTarget}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-raised transition hover:bg-primary/90"
                >
                  {t("linkDeepSky")}
                  <ArrowUpRight className="size-4" />
                </Link>
              ) : isBody ? (
                <Link
                  href="/solar-system"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-raised transition hover:bg-primary/90"
                >
                  {t("linkSolarSystem")}
                  <ArrowUpRight className="size-4" />
                </Link>
              ) : null}
              <Link
                href={`/search?q=${encodeURIComponent(name)}`}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition hover:bg-accent"
              >
                {t("linkReadMore")}
                <ArrowUpRight className="size-4" />
              </Link>
            </div>
            {deepTarget && (
              <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                {t("deepSkyCaption", { name })}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
