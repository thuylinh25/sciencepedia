"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, ChevronsLeftRight, Info } from "lucide-react";

import {
  EARTH_INTELLIGENCE_MANIFEST_URL,
  isEarthIntelligenceManifest,
  type EarthIntelligenceManifest,
} from "@/lib/earth-intelligence";

type Mode = "compare" | "change";

const REGION_SHORT_KEYS: Record<string, string> = {
  hanoi: "regionShortHanoi",
  "ho-chi-minh-city": "regionShortHoChiMinhCity",
  "mekong-delta-can-tho": "regionShortMekongDeltaCanTho",
  "central-highlands-da-lat": "regionShortCentralHighlandsDaLat",
  "cat-tien-forest": "regionShortCatTienForest",
};

function comparisonId(fromYear: number, toYear: number) {
  return `${fromYear}-${toYear}`;
}

export function EarthIntelligenceExperience({ locale }: { locale: string }) {
  const t = useTranslations("earthIntelligence");
  const [manifest, setManifest] = useState<EarthIntelligenceManifest | null>(
    null,
  );
  const [loadError, setLoadError] = useState(false);
  const [regionId, setRegionId] = useState("");
  const [comparisonKey, setComparisonKey] = useState("");
  const [mode, setMode] = useState<Mode>("compare");
  const [split, setSplit] = useState(52);

  useEffect(() => {
    const controller = new AbortController();
    fetch(EARTH_INTELLIGENCE_MANIFEST_URL, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data: unknown = await response.json();
        if (!isEarthIntelligenceManifest(data)) {
          throw new Error("Invalid Earth Intelligence manifest");
        }
        setManifest(data);
        const firstRegion = data.regions[0];
        setRegionId(firstRegion.id);
        // Mở bằng cặp dài nhất đã xử lý thật (2017 → 2025 trong mẫu hiện tại),
        // đúng nhịp “đài quan trắc” của mockup đã duyệt.
        const longest = [...firstRegion.comparisons].sort(
          (a, b) => b.toYear - b.fromYear - (a.toYear - a.fromYear),
        )[0];
        setComparisonKey(comparisonId(longest.fromYear, longest.toYear));
      })
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== "AbortError") {
          setLoadError(true);
        }
      });
    return () => controller.abort();
  }, []);

  const region = useMemo(
    () => manifest?.regions.find((item) => item.id === regionId),
    [manifest, regionId],
  );
  const comparison = useMemo(
    () =>
      region?.comparisons.find(
        (item) => comparisonId(item.fromYear, item.toYear) === comparisonKey,
      ) ?? region?.comparisons[0],
    [region, comparisonKey],
  );
  const fromYear = region?.years.find(
    (item) => item.year === comparison?.fromYear,
  );
  const toYear = region?.years.find((item) => item.year === comparison?.toYear);

  if (loadError) {
    return (
      <div className="rounded-3xl border border-red-300/30 bg-red-300/10 p-6 text-sm leading-relaxed text-red-50">
        {t("loadError")}
      </div>
    );
  }

  if (!manifest || !region || !comparison || !fromYear || !toYear) {
    return (
      <div
        className="grid aspect-square max-h-[44rem] min-h-[24rem] w-full place-items-center rounded-[1.4rem] border border-white/15 bg-white/[0.04] p-6 text-sm text-white/70 lg:max-w-[48.75rem]"
        role="status"
      >
        {t("loading")}
      </div>
    );
  }

  const isEn = locale === "en";
  const regionName = isEn ? region.nameEn : region.nameVi;
  const number = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN", {
    maximumFractionDigits: 3,
  });
  const oneDecimal = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const percent = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN", {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const coordinate = new Intl.NumberFormat(isEn ? "en-US" : "vi-VN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
  const [centerLon, centerLat] = region.center;
  const years = region.years.map((item) => item.year);

  const chooseComparison = (nextFrom: number, nextTo: number) => {
    let from = nextFrom;
    let to = nextTo;
    if (from >= to) {
      const valid = region.comparisons.find(
        (item) => item.fromYear === from || item.toYear === to,
      );
      if (valid) {
        from = valid.fromYear;
        to = valid.toYear;
      }
    }
    if (
      region.comparisons.some(
        (item) => item.fromYear === from && item.toYear === to,
      )
    ) {
      setComparisonKey(comparisonId(from, to));
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,48.75rem)_21.75rem] lg:justify-center lg:gap-[2.125rem]">
      <figure className="min-w-0">
        <div className="relative aspect-square overflow-hidden rounded-[1.15rem] border border-white/20 bg-[#0a1622] shadow-[0_30px_80px_rgba(0,0,0,0.55),0_0_0_6px_rgba(255,255,255,0.03)] sm:rounded-[1.4rem]">
          {mode === "compare" ? (
            <>
              {/* Ảnh embedding PCA đã xử lý, không phải ảnh vệ tinh màu thật. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={toYear.embeddingImage}
                alt={t("embeddingAlt", {
                  region: regionName,
                  year: comparison.toYear,
                })}
                className="absolute inset-0 h-full w-full object-cover"
                loading="eager"
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                aria-hidden
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={fromYear.embeddingImage}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="eager"
                />
              </div>
            </>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={comparison.changeImage}
              alt={t("changeAlt", {
                region: regionName,
                fromYear: comparison.fromYear,
                toYear: comparison.toYear,
              })}
              className="absolute inset-0 h-full w-full object-cover"
              loading="eager"
            />
          )}

          {/* Lưới toạ độ + vignette: chỉ là lớp đọc bản đồ, không đổi dữ liệu. */}
          <div
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(4,16,28,0.4),transparent_22%,transparent_78%,rgba(4,16,28,0.5)),repeating-linear-gradient(0deg,transparent_0,transparent_calc(12.5%-1px),rgba(255,255,255,0.08)_calc(12.5%-1px),rgba(255,255,255,0.08)_12.5%),repeating-linear-gradient(90deg,transparent_0,transparent_calc(12.5%-1px),rgba(255,255,255,0.08)_calc(12.5%-1px),rgba(255,255,255,0.08)_12.5%)]"
            aria-hidden
          />

          {mode === "compare" ? (
            <>
              <span className="absolute left-3 top-3 z-10 rounded-full border border-white/20 bg-[#04101c]/85 px-3.5 py-1.5 backdrop-blur-sm sm:left-4 sm:top-4">
                <small className="block text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-teal-200">
                  {t("before")}
                </small>
                <strong className="block text-[0.95rem] leading-tight">
                  {comparison.fromYear}
                </strong>
              </span>
              <span className="absolute right-3 top-3 z-10 rounded-full border border-white/20 bg-[#04101c]/85 px-3.5 py-1.5 text-right backdrop-blur-sm sm:right-4 sm:top-4">
                <small className="block text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-teal-200">
                  {t("after")}
                </small>
                <strong className="block text-[0.95rem] leading-tight">
                  {comparison.toYear}
                </strong>
              </span>
              <input
                id="earth-intelligence-split"
                type="range"
                min={0}
                max={100}
                value={split}
                onChange={(event) => setSplit(Number(event.target.value))}
                aria-label={t("splitLabel")}
                aria-valuetext={`${split}%`}
                className="peer absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
              />
              <div
                className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white shadow-[0_0_16px_rgba(0,0,0,0.8)]"
                style={{ left: `${split}%` }}
                aria-hidden
              />
              <div
                className="pointer-events-none absolute top-1/2 z-10 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-white bg-[#ffd84d] text-[#1a1602] shadow-[0_8px_24px_rgba(0,0,0,0.45)] peer-focus-visible:ring-4 peer-focus-visible:ring-teal-300/70"
                style={{ left: `${split}%` }}
                aria-hidden
              >
                <ChevronsLeftRight className="size-5" strokeWidth={2.6} />
              </div>
            </>
          ) : (
            <span className="absolute left-3 top-3 z-10 rounded-full border border-white/20 bg-[#04101c]/85 px-3.5 py-2 text-sm font-bold backdrop-blur-sm sm:left-4 sm:top-4">
              {comparison.fromYear} → {comparison.toYear}
            </span>
          )}

          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-4 text-xs text-white sm:inset-x-4 sm:bottom-3.5">
            <div className="w-[39.0625%] min-w-28 max-w-44">
              <div className="flex justify-between border-b-[3px] border-white pb-1 font-bold [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]">
                <span>0</span>
                <span>5</span>
                <span>10 km</span>
              </div>
            </div>
            <p className="hidden text-right leading-relaxed text-white/85 [text-shadow:0_1px_8px_rgba(0,0,0,0.85)] sm:block">
              <strong className="text-white">{regionName}</strong> ·{" "}
              {coordinate.format(centerLat)}° {isEn ? "N" : "B"},{" "}
              {coordinate.format(centerLon)}° {isEn ? "E" : "Đ"}
              <br />
              {t("windowLabel")} · {t("north")} ↑
            </p>
            <p className="font-bold [text-shadow:0_1px_8px_rgba(0,0,0,0.85)] sm:hidden">
              ↑ {isEn ? "N" : "B"}
            </p>
          </div>
        </div>

        <figcaption className="mt-3 flex flex-col gap-1 text-[0.8rem] leading-relaxed text-slate-400 sm:flex-row sm:justify-between sm:gap-5">
          <span>
            <strong className="text-slate-200">
              {t("figureLabel")} · {t("figureCaption")}
            </strong>
          </span>
          <span className="shrink-0">{t("overviewNote")}</span>
        </figcaption>

        {mode === "change" ? (
          <div className="mt-3 flex items-center gap-3 text-xs text-white/75">
            <span>{t("changeLow")}</span>
            <div
              className="h-2 flex-1 rounded-full bg-gradient-to-r from-[#0d1b2e] via-teal-400 to-amber-200"
              aria-hidden
            />
            <span>{t("changeHigh")}</span>
          </div>
        ) : null}
      </figure>

      <aside className="min-w-0 space-y-6">
        <section aria-labelledby="earth-intelligence-region-label">
          <h2
            id="earth-intelligence-region-label"
            className="mb-2.5 text-[0.72rem] font-extrabold uppercase tracking-[0.2em] text-teal-300"
          >
            {t("regionLabel")}
          </h2>
          <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
            {manifest.regions.map((item) => {
              const active = item.id === region.id;
              const thumb = item.years[item.years.length - 1];
              const name = isEn ? item.nameEn : item.nameVi;
              const shortKey = REGION_SHORT_KEYS[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRegionId(item.id)}
                  className={`flex w-32 shrink-0 snap-start flex-col items-start gap-2 rounded-2xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/70 lg:w-full lg:flex-row lg:items-center lg:gap-3 lg:px-2.5 lg:py-2 ${
                    active
                      ? "border-[#ffd84d]/50 bg-white/[0.07] text-white"
                      : "border-transparent text-slate-300 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb.embeddingImage}
                    alt=""
                    width={960}
                    height={960}
                    loading="lazy"
                    className="h-14 w-full rounded-[0.65rem] object-cover lg:size-11 lg:shrink-0"
                  />
                  <span className="min-w-0">
                    <strong
                      className={`block truncate text-[0.95rem] ${active ? "text-[#ffd84d]" : ""}`}
                    >
                      {name}
                    </strong>
                    <small className="mt-0.5 block text-xs leading-snug text-slate-400">
                      {shortKey
                        ? t(shortKey)
                        : isEn
                          ? item.descriptionEn
                          : item.descriptionVi}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1 hidden text-sm leading-relaxed text-slate-400 lg:block">
            {isEn ? region.descriptionEn : region.descriptionVi}
          </p>
        </section>

        <section aria-labelledby="earth-intelligence-years-label">
          <h2
            id="earth-intelligence-years-label"
            className="mb-2.5 text-[0.72rem] font-extrabold uppercase tracking-[0.2em] text-teal-300"
          >
            {t("yearsLabel")}
          </h2>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
            <label className="rounded-2xl border border-teal-300/50 bg-teal-300/10 px-3 py-2.5 text-center focus-within:ring-2 focus-within:ring-teal-300/60">
              <span className="block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t("fromYear")}
              </span>
              <select
                value={comparison.fromYear}
                onChange={(event) =>
                  chooseComparison(
                    Number(event.target.value),
                    comparison.toYear,
                  )
                }
                className="w-full cursor-pointer appearance-none bg-transparent text-center text-[1.35rem] font-bold leading-tight text-white outline-none [&>option]:bg-[#0b1d2b]"
              >
                {years.slice(0, -1).map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
            <ArrowRight className="size-5 text-[#ffd84d]" aria-hidden />
            <label className="rounded-2xl border border-teal-300/50 bg-teal-300/10 px-3 py-2.5 text-center focus-within:ring-2 focus-within:ring-teal-300/60">
              <span className="block text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-slate-400">
                {t("toYear")}
              </span>
              <select
                value={comparison.toYear}
                onChange={(event) =>
                  chooseComparison(
                    comparison.fromYear,
                    Number(event.target.value),
                  )
                }
                className="w-full cursor-pointer appearance-none bg-transparent text-center text-[1.35rem] font-bold leading-tight text-white outline-none [&>option]:bg-[#0b1d2b]"
              >
                {years.slice(1).map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>

        <div
          className="grid grid-cols-2 rounded-full border border-white/10 bg-white/[0.06] p-1"
          role="group"
          aria-label={t("modeLabel")}
        >
          {(["compare", "change"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => setMode(item)}
              className={`rounded-full px-3 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/70 ${
                mode === item
                  ? "bg-[#ffd84d] text-[#1a1602]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {t(item === "compare" ? "compareMode" : "changeMode")}
            </button>
          ))}
        </div>

        <section className="border-t border-white/10 pt-5" aria-live="polite">
          <p className="font-display text-[2.9rem] leading-none tracking-tight">
            {oneDecimal.format(comparison.meanAngularDegrees)}
            <span className="text-teal-300">°</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {t("meanAngleExplanation", {
              fromYear: comparison.fromYear,
              toYear: comparison.toYear,
            })}
          </p>
          <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
            <div>
              <dd className="text-lg font-bold">
                {number.format(comparison.meanCosine)}
              </dd>
              <dt className="text-xs text-slate-400">{t("meanCosine")}</dt>
            </div>
            <div>
              <dd className="text-lg font-bold">
                {number.format(comparison.medianCosine)}
              </dd>
              <dt className="text-xs text-slate-400">{t("medianCosine")}</dt>
            </div>
            <div>
              <dd className="text-lg font-bold">
                {percent.format(comparison.validFraction)}
              </dd>
              <dt className="text-xs text-slate-400">{t("validCoverage")}</dt>
            </div>
          </dl>
        </section>

        <p className="border-l-[3px] border-[#ffd84d] pl-3 text-[0.83rem] leading-relaxed text-amber-100/85">
          {t("interpretationWarning")}
        </p>

        <p className="flex gap-2 text-xs leading-relaxed text-slate-400">
          <Info className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden />
          <span>
            {mode === "compare" ? t("embeddingNote") : t("changeNote")}{" "}
            {manifest.attribution}{" "}
            {t("licenseNote", { license: manifest.license })}
          </span>
        </p>
      </aside>
    </div>
  );
}
