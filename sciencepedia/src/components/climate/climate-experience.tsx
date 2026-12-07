"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, Database, Map as MapIcon, Snowflake, Thermometer } from "lucide-react";
import { toast } from "sonner";

import { Link } from "@/i18n/navigation";
import {
  FINAL_YEAR,
  FORK_YEAR,
  HEADLINE_STATS,
  ICE_ARCTIC_SEPTEMBER,
  LAST_OBSERVED_YEAR,
  TEMP_SERIES,
  iceMonthSeries,
  scenarioTempAt,
  tempVsPreIndustrial,
  type ScenarioKey,
} from "@/lib/climate";
import { cn } from "@/lib/utils";
import { GlobeViewer } from "./globe-viewer";
import { SeriesChart } from "./charts";
import { TimeMachineBar, type Speed } from "./time-machine-bar";
import { ClimateChapters, type ClimateCtx } from "./chapters";
import { SourceDrawer } from "./source-drawer";
import { useNumberFmt } from "./format";
import {
  EMPTY_PROGRESS,
  loadProgress,
  saveProgress,
  type BadgeId,
  type ClimateProgress,
} from "./achievements";

/**
 * Trải nghiệm "Khí hậu Trái Đất": một đồng hồ duy nhất (năm 1880–2100 +
 * kịch bản sau 2025) kéo theo quả địa cầu, bốn số liệu tiêu đề, mọi biểu
 * đồ của năm chương bên dưới. Bố cục theo mockup đã duyệt: sân khấu địa
 * cầu trái, cột chương + số liệu phải, thanh thời gian dính đáy.
 */

type LayerId = "temperature" | "koppen" | "ice";
const LAYER_IDS: LayerId[] = ["temperature", "koppen", "ice"];
const LAYER_ICONS = {
  temperature: Thermometer,
  koppen: MapIcon,
  ice: Snowflake,
} as const;

/** Góc chỏm băng từ diện tích (triệu km²): diện tích chỏm cầu = 2πr²(1−cosθ), r = 6371 km. */
function capTheta(extentMkm2: number): number {
  const hemisphere = 2 * Math.PI * 6371 ** 2 / 1e6; // ≈ 255 triệu km²
  return Math.acos(Math.min(1, Math.max(0, 1 - extentMkm2 / hemisphere)));
}

const sepByYear = new Map(ICE_ARCTIC_SEPTEMBER);
const febSouthByYear = new Map(iceMonthSeries("south", 2));
const ICE_LAST_YEAR = ICE_ARCTIC_SEPTEMBER[ICE_ARCTIC_SEPTEMBER.length - 1][0];

export function ClimateExperience() {
  const t = useTranslations("earthClimate");
  const tc = useTranslations("earthClimate.chapters");
  const ta = useTranslations("earthClimate.achievements");
  const fmt = useNumberFmt();
  const reducedMotion = useReducedMotion() ?? false;

  const [year, setYear] = useState(LAST_OBSERVED_YEAR);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [scenario, setScenario] = useState<ScenarioKey | null>(null);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({
    temperature: true,
    koppen: false,
    ice: false,
  });
  const [activeChapter, setActiveChapter] = useState(1);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [progress, setProgress] = useState<ClimateProgress>(EMPTY_PROGRESS);

  const progressRef = useRef<ClimateProgress>(EMPTY_PROGRESS);
  const hydratedRef = useRef(false);

  useEffect(() => {
    const loaded = loadProgress();
    progressRef.current = loaded;
    setProgress(loaded);
    hydratedRef.current = true;
  }, []);

  const applyProgress = useCallback(
    (mutate: (p: ClimateProgress) => ClimateProgress) => {
      if (!hydratedRef.current) return;
      const next = mutate(progressRef.current);
      if (next === progressRef.current) return;
      const newBadges = next.badges.filter(
        (b) => !progressRef.current.badges.includes(b),
      );
      progressRef.current = next;
      setProgress(next);
      saveProgress(next);
      for (const id of newBadges) {
        toast.success(ta("unlocked", { name: ta(`items.${id}.name`) }));
      }
    },
    [ta],
  );

  const award = useCallback(
    (id: BadgeId, condition: boolean, base: ClimateProgress) =>
      condition && !base.badges.includes(id)
        ? { ...base, badges: [...base.badges, id] }
        : base,
    [],
  );

  /* ---------------------------------------------------------- đồng hồ */

  const handleYearChange = useCallback(
    (next: number, manual: boolean) => {
      setYear(next);
      applyProgress((p) => {
        let out: ClimateProgress = {
          ...p,
          maxYear: Math.max(p.maxYear, next),
        };
        if (manual) out = award("firstScrub", true, out);
        out = award("reach2100", next >= FINAL_YEAR, out);
        return out;
      });
    },
    [applyProgress, award],
  );

  const yearRef = useRef(year);
  yearRef.current = year;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => {
        const prev = yearRef.current;
        if (prev >= FINAL_YEAR) {
          setPlaying(false);
          return;
        }
        const next = prev + 1;
        setYear(next);
        applyProgress((p) => {
          let out: ClimateProgress = {
            ...p,
            maxYear: Math.max(p.maxYear, next),
          };
          out = award("reach2100", next >= FINAL_YEAR, out);
          return out;
        });
      },
      Math.round(150 / speed),
    );
    return () => clearInterval(id);
  }, [playing, speed, applyProgress, award]);

  const togglePlay = useCallback(() => {
    if (!playing && year >= FINAL_YEAR) setYear(1880);
    setPlaying((v) => !v);
  }, [playing, year]);

  /* ---------------------------------------------------------- lớp + kịch bản + chương */

  const toggleLayer = useCallback(
    (id: LayerId) => {
      setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
      applyProgress((p) => {
        const seen = p.layersSeen.includes(id)
          ? p.layersSeen
          : [...p.layersSeen, id];
        let out: ClimateProgress = { ...p, layersSeen: seen };
        out = award("allLayers", LAYER_IDS.every((l) => seen.includes(l)), out);
        return out;
      });
    },
    [applyProgress, award],
  );

  const selectScenario = useCallback(
    (s: ScenarioKey) => {
      setScenario(s);
      applyProgress((p) => {
        const seen = p.scenariosSeen.includes(s)
          ? p.scenariosSeen
          : [...p.scenariosSeen, s];
        let out: ClimateProgress = { ...p, scenariosSeen: seen };
        out = award("bothScenarios", seen.length >= 2, out);
        return out;
      });
    },
    [applyProgress, award],
  );

  /* ---------------------------------------------------------- chương: một nguồn sự thật */

  /**
   * `activeChapter` là nguồn sự thật duy nhất cho cả thẻ chương trên bảng
   * điều khiển lẫn chip được tô sáng. Hai đường cùng ghi vào nó:
   *  - bấm chip → ghi NGAY (panel đổi tại chỗ) rồi mới cuộn tới mục;
   *  - cuộn tay → IntersectionObserver ghi chương đang nằm trong dải đọc.
   * Trước đây chip chỉ cuộn và để observer tự suy ra chương: cuộn bị ngắt
   * giữa chừng, hoặc cuộn ngược lên qua chương khác, là panel kẹt ở chương
   * cũ/trung gian — đúng lỗi "bấm chương 2 mà panel không chuyển".
   */
  const scrollTargetRef = useRef<number | null>(null);
  const scrollSettleRef = useRef<number | null>(null);

  const activateChapter = useCallback(
    (n: number) => {
      setActiveChapter(n);
      applyProgress((p) => {
        if (p.chaptersSeen.includes(n)) return p;
        const seen = [...p.chaptersSeen, n];
        let out: ClimateProgress = { ...p, chaptersSeen: seen };
        out = award("allChapters", seen.length >= 5, out);
        return out;
      });
    },
    [applyProgress, award],
  );

  /** Chương đang chứa đường thăm dò 40% chiều cao khung nhìn (giữa dải đọc
   *  -35%/--55% của observer), hoặc null nếu đang ở vùng bảng điều khiển. */
  const chapterAtProbe = useCallback((): number | null => {
    const probe = window.innerHeight * 0.4;
    const sections = document.querySelectorAll<HTMLElement>("[data-chapter]");
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom >= probe) {
        return Number(s.getAttribute("data-chapter")) || null;
      }
    }
    return null;
  }, []);

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>("[data-chapter]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const n = Number(entry.target.getAttribute("data-chapter"));
          if (!n) continue;
          // Đang nhảy bằng chip: các chương lướt qua dải đọc trên đường đi
          // không được ghi đè lựa chọn — chỉ chương đích mới được ghi.
          if (scrollTargetRef.current !== null && n !== scrollTargetRef.current)
            continue;
          activateChapter(n);
        }
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [activateChapter]);

  useEffect(
    () => () => {
      if (scrollSettleRef.current !== null)
        window.clearInterval(scrollSettleRef.current);
    },
    [],
  );

  const scrollToChapter = (n: number) => {
    activateChapter(n);
    scrollTargetRef.current = n;
    document
      .getElementById(`climate-ch${n}`)
      ?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    // Theo dõi tới khi cuộn lắng: nhả khoá, rồi đồng bộ theo vị trí thật —
    // nếu người dùng ngắt cuộn giữa chừng và dừng ở chương khác, panel
    // theo chương đang đọc thật, không kẹt ở chương đã bấm.
    if (scrollSettleRef.current !== null)
      window.clearInterval(scrollSettleRef.current);
    let lastY = window.scrollY;
    let still = 0;
    const started = Date.now();
    scrollSettleRef.current = window.setInterval(() => {
      const y = window.scrollY;
      still = y === lastY ? still + 1 : 0;
      lastY = y;
      if (still >= 5 || Date.now() - started > 4000) {
        if (scrollSettleRef.current !== null)
          window.clearInterval(scrollSettleRef.current);
        scrollSettleRef.current = null;
        const target = scrollTargetRef.current;
        scrollTargetRef.current = null;
        const found = chapterAtProbe();
        if (found !== null && found !== target) activateChapter(found);
      }
    }, 100);
  };

  /* ---------------------------------------------------------- giá trị theo đồng hồ */

  const globeTemp = useMemo(() => {
    if (year <= FORK_YEAR) return tempVsPreIndustrial(year);
    return scenario
      ? scenarioTempAt(scenario, year)
      : tempVsPreIndustrial(FORK_YEAR);
  }, [year, scenario]);

  const iceYear = Math.min(Math.max(year, ICE_ARCTIC_SEPTEMBER[0][0]), ICE_LAST_YEAR);
  const capNorth = capTheta(sepByYear.get(iceYear) ?? 5);
  const capSouth = capTheta(febSouthByYear.get(iceYear) ?? 3);

  const yearReadout =
    year <= FORK_YEAR
      ? t("stage.tempReadout", {
          value: fmt.signedExplicit(tempVsPreIndustrial(year) ?? 0, 2),
        })
      : scenario
        ? t("stage.scenarioReadout", {
            name: tc(`ch4.scenarios.${scenario}.name`),
            value: fmt.signedExplicit(scenarioTempAt(scenario, year) ?? 0, 2),
          })
        : t("stage.scenarioPrompt");

  const ctx: ClimateCtx = {
    year,
    scenario,
    onSelectScenario: selectScenario,
    birthYear: progress.birthYear,
    onBirthYearChange: (y) =>
      applyProgress((p) => ({ ...p, birthYear: y })),
    badges: progress.badges,
    scenariosSeen: progress.scenariosSeen,
    maxYear: progress.maxYear,
    onOpenSources: () => setSourcesOpen(true),
  };

  const stats = HEADLINE_STATS;

  return (
    <div className="relative rounded-[28px] border border-white/10 bg-[#020617] text-slate-100 shadow-2xl">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[28px]"
        style={{
          backgroundImage:
            "radial-gradient(1px 1px at 12% 22%, rgba(255,255,255,.7) 50%, transparent 51%)," +
            "radial-gradient(1px 1px at 32% 68%, rgba(255,255,255,.45) 50%, transparent 51%)," +
            "radial-gradient(1.5px 1.5px at 54% 12%, rgba(255,255,255,.6) 50%, transparent 51%)," +
            "radial-gradient(1px 1px at 71% 44%, rgba(255,255,255,.5) 50%, transparent 51%)," +
            "radial-gradient(1px 1px at 86% 80%, rgba(255,255,255,.55) 50%, transparent 51%)," +
            "radial-gradient(60rem 30rem at 85% -10%, rgba(56,189,248,.10), transparent 60%)",
        }}
      />
      <div className="relative px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        {/* Hàng đầu: quay lại · tiêu đề · nguồn */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 text-sm whitespace-nowrap text-white/65 transition hover:text-white"
          >
            <ArrowLeft className="size-4" />
            Sciencepedia
          </Link>
          <h1 className="min-w-0 truncate text-xs font-extrabold tracking-[0.18em] text-white uppercase sm:text-sm">
            {t("title")}
          </h1>
          <button
            type="button"
            onClick={() => setSourcesOpen(true)}
            aria-label={t("sourcesButton")}
            className="ml-auto inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[13px] whitespace-nowrap text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            <Database className="size-3.5" />
            <span className="hidden sm:inline">{t("sourcesButton")}</span>
          </button>
        </div>

        {/* Bảng điều khiển */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_0.85fr]">
          <div className="relative min-h-[380px] overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(120%_100%_at_30%_0%,rgba(56,189,248,0.10),rgba(2,6,23,0.35)_55%)] lg:min-h-[540px]">
            <div className="absolute inset-0">
              <GlobeViewer
                tempVsPI={globeTemp}
                showTemp={layers.temperature}
                showKoppen={layers.koppen}
                showIce={layers.ice}
                capNorthTheta={capNorth}
                capSouthTheta={capSouth}
                autoRotate={!reducedMotion}
                loadingLabel={t("stage.loadingGlobe")}
                webglUnsupportedLabel={t("stage.webglUnsupported")}
              />
            </div>
            <div className="pointer-events-none absolute top-4 right-5 text-right">
              <p className="text-5xl font-extrabold tracking-tight text-white tabular-nums">
                {year}
              </p>
              <p aria-live="polite" className="mt-1 max-w-[240px] text-xs leading-snug text-white/65">
                {yearReadout}
              </p>
            </div>
            {/* Hàng nút lớp ở GÓC TRÊN sân khấu: đáy sân khấu là vùng
                thanh thời gian dính đáy trượt qua khi cuộn, để nút ở đó
                là bị che đúng lúc người xem đang đọc các chương. */}
            <div className="absolute top-4 left-4 flex max-w-[70%] flex-wrap gap-1.5">
              {LAYER_IDS.map((id) => {
                const Icon = LAYER_ICONS[id];
                const on = layers[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleLayer(id)}
                    aria-pressed={on}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none",
                      on
                        ? "border-sky-400/60 bg-sky-400/20 text-white"
                        : "border-white/15 bg-black/45 text-white/60 hover:text-white",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {t(`layers.${id}.name`)}
                  </button>
                );
              })}
            </div>
            <p className="pointer-events-none absolute right-5 bottom-4 hidden max-w-[38%] text-right text-[11px] leading-snug text-white/45 md:block">
              {LAYER_IDS.filter((id) => layers[id])
                .map((id) => t(`layers.${id}.caption`))
                .join(" ")}
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="rounded-3xl border border-white/10 bg-[#0f172a]/70 p-5 backdrop-blur-md">
              <p className="text-[11.5px] font-extrabold tracking-[0.16em] text-sky-400">
                {tc(`ch${activeChapter}.kicker`)}
              </p>
              <p className="mt-2 font-display text-[26px] leading-snug font-bold text-white">
                {tc(`ch${activeChapter}.title`)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/65">
                {tc(`ch${activeChapter}.lead`)}
              </p>
              <p className="mt-3 text-xs text-white/40">{t("dashboard.chapterHint")}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3">
                <p className="text-[22px] font-extrabold text-red-400 tabular-nums">
                  {stats.warming !== null
                    ? `${fmt.signedExplicit(stats.warming, 1)} °C`
                    : "—"}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                  {t("stats.warmingLabel", {
                    from: stats.warmingFromYear,
                    to: stats.warmingToYear,
                  })}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3">
                <p className="text-[22px] font-extrabold text-purple-300 tabular-nums">
                  {fmt.num(stats.co2Ppm, 1)} ppm
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                  {t("stats.co2Label", { year: stats.co2Year })}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3">
                <p className="text-[22px] font-extrabold text-sky-400 tabular-nums">
                  {stats.seaLevelRise !== null
                    ? `+${fmt.num(stats.seaLevelRise, 0)} mm`
                    : "—"}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                  {t("stats.seaLevelLabel", {
                    from: stats.seaLevelFromYear,
                    to: stats.seaLevelToYear,
                  })}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3">
                <p className="text-[22px] font-extrabold text-sky-300 tabular-nums">
                  {stats.arcticSeptemberTrendPctPerDecade !== null
                    ? `${fmt.signed(stats.arcticSeptemberTrendPctPerDecade, 1)} %`
                    : "—"}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-snug text-white/55">
                  {t("stats.iceLabel")}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#0f172a]/70 p-4 backdrop-blur-md">
              <p className="text-[13px] font-semibold text-white">{t("miniChart.title")}</p>
              <SeriesChart
                ariaLabel={t("miniChart.title")}
                series={[{ data: TEMP_SERIES, color: "#f87171", width: 2, area: true }]}
                xDomain={[1880, 2026]}
                yDomain={[-0.6, 1.5]}
                yTicks={[0, 1]}
                xTicks={[1900, 2000]}
                progressYear={Math.min(year, FORK_YEAR)}
                zeroLine
                formatY={(v) => fmt.signed(v)}
                height={104}
              />
              <p className="text-[11px] text-white/40">{t("miniChart.source")}</p>
            </div>

            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => scrollToChapter(n)}
                  aria-current={activeChapter === n}
                  className={cn(
                    "flex-1 rounded-xl border px-1 py-2 text-center text-[11px] leading-tight font-bold transition focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none",
                    activeChapter === n
                      ? "border-sky-400/55 bg-sky-400/[0.14] text-white"
                      : "border-white/10 bg-white/[0.03] text-white/45 hover:text-white",
                  )}
                >
                  {n} · {tc(`ch${n}.short`)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Thanh thời gian — dính đáy khi đọc các chương */}
        <div className="sticky bottom-3 z-30 mt-5">
          <TimeMachineBar
            year={year}
            onYearChange={(y) => handleYearChange(y, true)}
            playing={playing}
            onTogglePlay={togglePlay}
            speed={speed}
            onSpeedChange={setSpeed}
            scenario={scenario}
          />
        </div>

        <ClimateChapters ctx={ctx} />

        <p className="mt-12 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-white/35">
          {t("footerNote")}
        </p>
      </div>

      <SourceDrawer open={sourcesOpen} onOpenChange={setSourcesOpen} />
    </div>
  );
}
