"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import { ArrowLeft, Database, Map as MapIcon, Snowflake, Thermometer } from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  FINAL_YEAR,
  FORK_YEAR,
  ICE_ARCTIC_SEPTEMBER,
  LAST_OBSERVED_YEAR,
  iceMonthSeries,
  scenarioTempAt,
  tempVsPreIndustrial,
  type ScenarioKey,
} from "@/lib/climate";
import { cn } from "@/lib/utils";
import {
  GestureHint,
  PANEL_DARK,
  STAGE_DARK,
  StageFullscreenButton,
  StageResetButton,
} from "@/components/tools/shell-kit";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { GlobeViewer } from "./globe-viewer";
import { StagePanel } from "./stage-panel";
import { TimeMachineBar, type Speed } from "./time-machine-bar";
import { ClimateChapters, type ClimateCtx } from "./chapters";
import { SourceDrawer } from "./source-drawer";
import { useNumberFmt } from "./format";
import { loadBirthYear, saveBirthYear } from "./birth-year";

/**
 * Trải nghiệm "Khí hậu Trái Đất": một đồng hồ duy nhất (năm 1880–2100 +
 * kịch bản sau 2025) kéo theo quả địa cầu, khối số liệu + biểu đồ của
 * panel sân khấu (riêng theo chương — xem stage-panel.tsx), mọi biểu đồ
 * của năm chương bên dưới. Bố cục theo mockup đã duyệt: sân khấu địa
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
  const fmt = useNumberFmt();
  const reducedMotion = usePrefersReducedMotion();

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
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const { frameRef, isFullscreen, toggleFullscreen } =
    useStageFullscreen<HTMLDivElement>();

  useEffect(() => {
    setBirthYear(loadBirthYear());
  }, []);

  const handleBirthYearChange = useCallback((y: number | null) => {
    setBirthYear(y);
    saveBirthYear(y);
  }, []);

  /* ---------------------------------------------------------- đồng hồ */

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
        setYear(prev + 1);
      },
      Math.round(150 / speed),
    );
    return () => clearInterval(id);
  }, [playing, speed]);

  const togglePlay = useCallback(() => {
    if (!playing && year >= FINAL_YEAR) setYear(1880);
    setPlaying((v) => !v);
  }, [playing, year]);

  /* ---------------------------------------------------------- lớp + kịch bản + chương */

  const toggleLayer = useCallback((id: LayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  /* ---------------------------------------------------------- chương: một nguồn sự thật */

  /**
   * `activeChapter` là nguồn sự thật duy nhất cho cả thẻ chương trên bảng
   * điều khiển lẫn chip được tô sáng. Hai đường cùng ghi vào nó:
   *  - bấm chip → ghi NGAY, panel đổi tại chỗ, trang KHÔNG cuộn (yêu cầu rõ
   *    của chủ sở hữu 2026-12-08: bấm chip mà trang nhảy xuống mục chương
   *    ở dưới là lỗi);
   *  - cuộn tay → IntersectionObserver ghi chương đang nằm trong dải đọc.
   * Không cơ chế nào ghi đè lựa chọn của chip khi người dùng đang ở đầu
   * trang: ở đó không mục [data-chapter] nào lọt vào dải đọc nên observer
   * không tự bắn ngược về chương 1.
   * (Đời trước chip vừa ghi vừa cuộn tới mục, kèm vòng chờ cuộn lắng rồi
   * đồng bộ lại theo vị trí thăm dò — cuộn bị ngắt là panel kẹt hoặc bị
   * revert, đúng lỗi "bấm chương 2 mà panel không chuyển".)
   */
  const activateChapter = useCallback((n: number) => {
    setActiveChapter(n);
  }, []);

  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>("[data-chapter]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const n = Number(entry.target.getAttribute("data-chapter"));
          if (!n) continue;
          activateChapter(n);
        }
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [activateChapter]);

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

  const layerCaption = LAYER_IDS.filter((id) => layers[id])
    .map((id) => t(`layers.${id}.caption`))
    .join(" ");

  const ctx: ClimateCtx = {
    year,
    scenario,
    onSelectScenario: setScenario,
    birthYear,
    onBirthYearChange: handleBirthYearChange,
  };

  return (
    <div className={STAGE_DARK}>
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
      <div className="relative px-4 py-4 sm:px-6 lg:px-8 lg:py-7">
        {/* Hàng đầu: quay lại · tiêu đề · nguồn */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm whitespace-nowrap text-white/70 transition hover:text-white lg:min-h-0"
          >
            <ArrowLeft className="size-4" />
            Sciencepedia
          </Link>
          {/* Không truncate (quét mobile 2026-12-08, M1): "KHÍ HẬU TRÁI
              ĐẤT" bị cắt thành "KHÍ HẬU TRÁI Đ…" ở cả 390 và 360 vì
              tracking 0.18em làm chữ cần 146px trong khung 138px. Dưới sm
              thu tracking còn 0.08em và bỏ truncate — thà xuống dòng còn
              hơn mất chữ của chính tiêu đề trang. */}
          <h1 className="min-w-0 text-xs font-extrabold tracking-[0.08em] text-white uppercase sm:tracking-[0.18em] sm:text-sm">
            {t("title")}
          </h1>
          <button
            type="button"
            onClick={() => setSourcesOpen(true)}
            aria-label={t("sourcesButton")}
            className="ml-auto inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-panel whitespace-nowrap text-white/75 transition hover:bg-white/10 hover:text-white lg:min-h-0"
          >
            <Database className="size-3.5" />
            <span className="hidden sm:inline">{t("sourcesButton")}</span>
          </button>
        </div>

        {/* Mô hình và dữ liệu ngang hàng (Linh chốt 2026-12-22): desktop
            hai cột bằng nhau — sân khấu địa cầu trái, biểu đồ/dữ liệu
            phải, không cái trên cái dưới; thanh thời gian dính đáy toàn
            bề ngang, không che mô hình. Ba khối đặt ô tường minh
            (col/row-start) và cùng lg:order-none: bản trước sân khấu
            giữ order-1 trong khi hai khối kia order-none (=0) nên grid
            xếp dữ liệu → thanh năm → mô hình dọc cột trái, cột phải
            trống (Linh chụp 2026-12-22). Dưới lg xếp dọc: sân khấu →
            thanh thời gian → thẻ chương/số liệu để đọc được trên mobile. */}
        <div className="mt-4 flex flex-col gap-4 lg:mt-5 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-5">
          {/* Sân khấu: dưới lg là cột dọc — hàng năm/anomaly, hàng chip
              lớp, rồi mới tới vùng địa cầu riêng; không chữ/nút nào vẽ
              đè lên đĩa địa cầu. Từ lg các khối ấy quay về overlay góc
              sân khấu như cũ. */}
          <div
            ref={frameRef}
            className={cn(
              "relative order-1 flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-[radial-gradient(120%_100%_at_30%_0%,rgba(56,189,248,0.10),rgba(2,6,23,0.35)_55%)] lg:order-none lg:col-start-1 lg:row-start-1 lg:block lg:min-h-[540px]",
              isFullscreen && "h-full rounded-none bg-stage-bg",
            )}
          >
            {/* Chiều cao vùng địa cầu dưới lg theo svh (Linh duyệt
                2026-12-15): 380px cố định đẩy thanh thời gian xuống dưới
                nếp gấp — đáy thanh 864px ở khung 390×844, thanh trượt bị
                thanh tab dưới che. 33svh (≈278px ở 844, ≈264px ở 800)
                đưa trọn thanh thời gian lên khung đầu; sàn 220px giữ
                địa cầu đọc được ở điện thoại nằm ngang, trần 380px giữ
                nguyên cỡ cũ ở khung cao. */}
            <div
              className={cn(
                "relative order-3 mt-2 h-[clamp(220px,33svh,380px)] shrink-0 lg:absolute lg:inset-0 lg:mt-0 lg:h-auto",
                isFullscreen && "mt-0 h-auto min-h-0 flex-1",
              )}
            >
              <GlobeViewer
                tempVsPI={globeTemp}
                showTemp={layers.temperature}
                showKoppen={layers.koppen}
                showIce={layers.ice}
                capNorthTheta={capNorth}
                capSouthTheta={capSouth}
                autoRotate={!reducedMotion}
                resetSignal={resetSignal}
                loadingLabel={t("stage.loadingGlobe")}
                webglUnsupportedLabel={t("stage.webglUnsupported")}
              />
              {/* Lối về khi lạc góc + toàn màn hình (TOOL-09) và gợi ý
                  cử chỉ (TOOL-08) — góc dưới-trái vùng địa cầu, không
                  đè đĩa ở tâm; chú thích lớp giữ góc dưới-phải. */}
              <div className="absolute bottom-3 left-3 z-10 flex gap-1.5">
                <StageResetButton
                  onReset={() => setResetSignal((n) => n + 1)}
                />
                <StageFullscreenButton
                  isFullscreen={isFullscreen}
                  onToggle={toggleFullscreen}
                />
              </div>
              <GestureHint
                storageKey="climate"
                variant="rotate"
                className="bottom-16 lg:bottom-4"
              />
            </div>
            <div className="pointer-events-none order-1 flex items-start justify-between gap-4 px-4 pt-4 lg:absolute lg:top-4 lg:right-5 lg:block lg:px-0 lg:pt-0 lg:text-right">
              <p className="text-4xl font-extrabold tracking-tight text-white tabular-nums lg:text-5xl">
                {year}
              </p>
              <p aria-live="polite" className="max-w-[190px] text-right text-xs leading-snug text-white/70 lg:mt-1 lg:max-w-[240px]">
                {yearReadout}
              </p>
            </div>
            {/* Hàng nút lớp: dưới lg là hàng ngang riêng phía trên vùng
                địa cầu (cuộn ngang nếu hẹp), không đè lên mô hình; từ
                lg quay về góc trên trái sân khấu như cũ. */}
            <div className="order-2 flex gap-1.5 overflow-x-auto px-4 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:absolute lg:top-4 lg:left-4 lg:max-w-[70%] lg:flex-wrap lg:overflow-visible lg:px-0 lg:pt-0">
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
                      "inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full border px-2 py-1.5 text-meta font-semibold backdrop-blur-glass-md transition focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none lg:min-h-0 lg:gap-1.5 lg:px-3 lg:text-xs",
                      on
                        ? "border-sky-400/60 bg-sky-400/20 text-white"
                        : "border-white/15 bg-black/45 text-white/70 hover:text-white",
                    )}
                  >
                    <Icon className="size-3.5" />
                    {t(`layers.${id}.name`)}
                  </button>
                );
              })}
            </div>
            {layerCaption && (
              <p className="pointer-events-none order-4 px-4 pt-1 pb-3 text-meta leading-snug text-white/70 lg:absolute lg:right-5 lg:bottom-4 lg:max-w-[38%] lg:px-0 lg:pt-0 lg:pb-0 lg:text-right">
                {layerCaption}
              </p>
            )}
          </div>

          <div className="order-3 flex flex-col gap-4 lg:order-none lg:col-start-2 lg:row-start-1">
            <div className={cn(PANEL_DARK, "p-5")}>
              <p className="text-label font-extrabold tracking-[0.16em] text-sky-400">
                {tc(`ch${activeChapter}.kicker`)}
              </p>
              <p className="mt-2 font-display text-[1.625rem] leading-snug font-bold text-white">
                {tc(`ch${activeChapter}.title`)}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/70">
                {tc(`ch${activeChapter}.lead`)}
              </p>
              <p className="mt-3 text-xs text-white/70">{t("dashboard.chapterHint")}</p>
            </div>

            {/* Số liệu + biểu đồ RIÊNG theo chương đang mở (StagePanel):
                chương 1 đọc theo năm của thanh thời gian, chương 2–5 là
                giá trị tham chiếu của từng chương — thay cho khối số liệu
                chung cả năm chương trước 2026-12-08. */}
            <StagePanel chapter={activeChapter} year={year} scenario={scenario} birthYear={birthYear} />

            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => activateChapter(n)}
                  aria-current={activeChapter === n}
                  className={cn(
                    "min-h-11 flex-1 rounded-xl border px-1 py-2 text-center text-meta leading-tight font-bold transition focus-visible:ring-2 focus-visible:ring-sky-300/60 focus-visible:outline-none lg:min-h-0",
                    activeChapter === n
                      ? "border-sky-400/55 bg-sky-400/[0.14] text-white"
                      : "border-white/10 bg-white/[0.03] text-white/70 hover:text-white",
                  )}
                >
                  {n} · {tc(`ch${n}.short`)}
                </button>
              ))}
            </div>
          </div>

          {/* Thanh thời gian: dưới lg là hàng riêng trong luồng ngay
              dưới sân khấu (order-2) — không dính đáy nên không che thẻ
              chương và không bị thanh tab dưới (fixed, cao 56px + vùng
              an toàn) cắt mất thanh trượt. Vùng địa cầu co theo svh
              (xem trên) để trọn thanh nằm trong khung đầu, không cần
              cuộn. Từ lg giữ dính đáy như cũ. */}
          <div className="order-2 lg:sticky lg:bottom-3 lg:z-30 lg:order-none lg:col-span-2 lg:row-start-2">
            <TimeMachineBar
              year={year}
              onYearChange={setYear}
              playing={playing}
              onTogglePlay={togglePlay}
              speed={speed}
              onSpeedChange={setSpeed}
              scenario={scenario}
            />
          </div>
        </div>

        <ClimateChapters ctx={ctx} />

        <p className="mt-12 border-t border-white/[0.07] pt-4 text-xs leading-relaxed text-white/70">
          {t("footerNote")}
        </p>
      </div>

      <SourceDrawer open={sourcesOpen} onOpenChange={setSourcesOpen} />
    </div>
  );
}
