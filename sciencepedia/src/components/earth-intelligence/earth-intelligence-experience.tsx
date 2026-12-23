"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Info, Layers3, MapPin, Satellite } from "lucide-react";

import {
  EARTH_INTELLIGENCE_MANIFEST_URL,
  isEarthIntelligenceManifest,
  type EarthIntelligenceManifest,
} from "@/lib/earth-intelligence";

type Mode = "compare" | "change";

export function EarthIntelligenceExperience({ locale }: { locale: string }) {
  const t = useTranslations("earthIntelligence");
  const [manifest, setManifest] = useState<EarthIntelligenceManifest | null>(
    null,
  );
  const [loadError, setLoadError] = useState(false);
  const [regionId, setRegionId] = useState("");
  const [comparisonKey, setComparisonKey] = useState("");
  const [mode, setMode] = useState<Mode>("compare");
  const [split, setSplit] = useState(50);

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
        const firstComparison = firstRegion.comparisons[0];
        setComparisonKey(
          `${firstComparison.fromYear}-${firstComparison.toYear}`,
        );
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
        (item) => `${item.fromYear}-${item.toYear}` === comparisonKey,
      ) ?? region?.comparisons[0],
    [region, comparisonKey],
  );
  const fromYear = region?.years.find(
    (item) => item.year === comparison?.fromYear,
  );
  const toYear = region?.years.find((item) => item.year === comparison?.toYear);

  if (loadError) {
    return (
      <div className="rounded-3xl border border-destructive/30 bg-destructive/5 p-6 text-sm leading-relaxed">
        {t("loadError")}
      </div>
    );
  }

  if (!manifest || !region || !comparison || !fromYear || !toYear) {
    return (
      <div
        className="grid min-h-[28rem] place-items-center rounded-3xl border bg-card p-6 text-sm text-muted-foreground"
        role="status"
      >
        {t("loading")}
      </div>
    );
  }

  const regionName = locale === "en" ? region.nameEn : region.nameVi;
  const regionDescription =
    locale === "en" ? region.descriptionEn : region.descriptionVi;
  const number = new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    maximumFractionDigits: 3,
  });
  const percent = new Intl.NumberFormat(locale === "en" ? "en-US" : "vi-VN", {
    style: "percent",
    maximumFractionDigits: 1,
  });

  return (
    <section className="overflow-hidden rounded-[2rem] border bg-[#07131d] text-white shadow-overlay">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-300/30 bg-teal-300/10 px-3 py-1.5 text-xs font-semibold text-teal-100">
              <Satellite className="size-4" aria-hidden />
              AlphaEarth Foundations
            </span>
            <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/75">
              {t("annualBadge")}
            </span>
          </div>

          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 bg-black sm:aspect-[16/10]">
            {mode === "compare" ? (
              <>
                {/* Ảnh là bản đồ embedding đã xử lý, không phải ảnh vệ tinh màu thật. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={toYear.embeddingImage}
                  alt={t("embeddingAlt", {
                    region: regionName,
                    year: comparison.toYear,
                  })}
                  className="absolute inset-0 h-full w-full object-contain"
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
                    className="absolute inset-0 h-full w-full object-contain"
                    loading="eager"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_18px_rgba(255,255,255,0.8)]"
                  style={{ left: `${split}%` }}
                  aria-hidden
                />
                <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-sm font-bold">
                  {comparison.fromYear}
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-black/70 px-3 py-1 text-sm font-bold">
                  {comparison.toYear}
                </span>
              </>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={comparison.changeImage}
                  alt={t("changeAlt", {
                    region: regionName,
                    fromYear: comparison.fromYear,
                    toYear: comparison.toYear,
                  })}
                  className="absolute inset-0 h-full w-full object-contain"
                  loading="eager"
                />
                <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1 text-sm font-bold">
                  {comparison.fromYear} → {comparison.toYear}
                </span>
              </>
            )}
          </div>

          {mode === "compare" ? (
            <div className="mt-4">
              <label
                htmlFor="earth-intelligence-split"
                className="text-sm font-medium text-white/85"
              >
                {t("splitLabel")}
              </label>
              <input
                id="earth-intelligence-split"
                type="range"
                min={0}
                max={100}
                value={split}
                onChange={(event) => setSplit(Number(event.target.value))}
                className="mt-2 w-full accent-teal-300"
                aria-valuetext={`${split}%`}
              />
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3 text-xs text-white/75">
              <span>{t("changeLow")}</span>
              <div
                className="h-2 flex-1 rounded-full bg-gradient-to-r from-[#102a43] via-teal-400 to-amber-300"
                aria-hidden
              />
              <span>{t("changeHigh")}</span>
            </div>
          )}

          <p className="mt-4 flex gap-2 text-sm leading-relaxed text-white/70">
            <Info className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden />
            {mode === "compare" ? t("embeddingNote") : t("changeNote")}
          </p>
        </div>

        <aside className="border-t border-white/10 bg-white/[0.04] p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div className="space-y-5">
            <div>
              <label
                htmlFor="earth-intelligence-region"
                className="mb-2 flex items-center gap-2 text-sm font-semibold"
              >
                <MapPin className="size-4 text-teal-300" aria-hidden />
                {t("regionLabel")}
              </label>
              <select
                id="earth-intelligence-region"
                value={region.id}
                onChange={(event) => {
                  const nextRegion = manifest.regions.find(
                    (item) => item.id === event.target.value,
                  );
                  setRegionId(event.target.value);
                  if (nextRegion?.comparisons[0]) {
                    const next = nextRegion.comparisons[0];
                    setComparisonKey(`${next.fromYear}-${next.toYear}`);
                  }
                }}
                className="w-full rounded-xl border border-white/15 bg-[#0b1d2b] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-300 focus:ring-2 focus:ring-teal-300/30"
              >
                {manifest.regions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {locale === "en" ? item.nameEn : item.nameVi}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {regionDescription}
              </p>
            </div>

            <div>
              <label
                htmlFor="earth-intelligence-years"
                className="mb-2 block text-sm font-semibold"
              >
                {t("yearsLabel")}
              </label>
              <select
                id="earth-intelligence-years"
                value={`${comparison.fromYear}-${comparison.toYear}`}
                onChange={(event) => setComparisonKey(event.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#0b1d2b] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-300 focus:ring-2 focus:ring-teal-300/30"
              >
                {region.comparisons.map((item) => (
                  <option
                    key={`${item.fromYear}-${item.toYear}`}
                    value={`${item.fromYear}-${item.toYear}`}
                  >
                    {item.fromYear} → {item.toYear}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Layers3 className="size-4 text-teal-300" aria-hidden />
                {t("modeLabel")}
              </p>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("modeLabel")}>
                {(["compare", "change"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={mode === item}
                    onClick={() => setMode(item)}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-300/50 ${
                      mode === item
                        ? "border-teal-300 bg-teal-300 text-[#06231f]"
                        : "border-white/15 bg-white/5 text-white hover:bg-white/10"
                    }`}
                  >
                    {t(item === "compare" ? "compareMode" : "changeMode")}
                  </button>
                ))}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <dt className="text-white/70">{t("meanCosine")}</dt>
                <dd className="mt-1 text-lg font-bold">
                  {number.format(comparison.meanCosine)}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <dt className="text-white/70">{t("medianCosine")}</dt>
                <dd className="mt-1 text-lg font-bold">
                  {number.format(comparison.medianCosine)}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <dt className="text-white/70">{t("meanAngle")}</dt>
                <dd className="mt-1 text-lg font-bold">
                  {number.format(comparison.meanAngularDegrees)}°
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <dt className="text-white/70">{t("validCoverage")}</dt>
                <dd className="mt-1 text-lg font-bold">
                  {percent.format(comparison.validFraction)}
                </dd>
              </div>
            </dl>

            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm leading-relaxed text-amber-50/90">
              {t("interpretationWarning")}
            </div>

            <p className="text-xs leading-relaxed text-white/70">
              {manifest.attribution} {t("licenseNote", { license: manifest.license })}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
