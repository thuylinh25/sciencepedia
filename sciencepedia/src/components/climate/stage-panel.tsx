"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

import {
  CO2_ANNUAL_FULL,
  FORK_YEAR,
  HEADLINE_STATS,
  LAST_OBSERVED_YEAR,
  TEMP_SERIES,
  TEMP_VS_PI_SERIES,
  scenarioPath,
  type ScenarioKey,
} from "@/lib/climate";
import {
  CO2_COVERAGE,
  CO2_GROWTH_WINDOW,
  ICE_COVERAGE,
  SCENARIO_PANEL,
  SEA_LEVEL_COVERAGE,
  WARMING_RATE_WINDOW,
  co2GrowthPpmPerYear,
  latestObservedTempVsPI,
  warmingRatePerDecade,
  warmestYear,
  yearSnapshot,
} from "@/lib/climate/panel";
import { cn } from "@/lib/utils";
import { panelDark } from "@/components/tools/shell-kit";
import { ChartDataTable, SeriesChart } from "./charts";
import { useNumberFmt } from "./format";

/**
 * Khối số liệu + biểu đồ của panel sân khấu, RIÊNG theo chương đang mở
 * (duyệt của chủ sở hữu 2026-12-08 — trước đó cả năm chương dùng chung
 * một khối HEADLINE_STATS). Chương 1 đọc theo năm của thanh thời gian;
 * chương 2–5 là giá trị tham chiếu cố định của từng chương. Mọi con số
 * tính từ dữ liệu đóng gói qua lib/climate/panel — không viết tay.
 */

type StatCard = {
  value: string;
  label: string;
  color: string;
  wide?: boolean;
};

const DASH = "—";

/**
 * Bảng dữ liệu trợ năng cho biểu đồ kịch bản (Chương 4/5): quan trắc đổi
 * sang mốc 1880–1900 + hai đường kịch bản, một hàng mỗi năm. Trước đợt
 * tỉa trùng 2026-12-11 biểu đồ kịch bản không có bảng nào; các biểu đồ
 * còn lại mượn bảng của biểu đồ trùng bên dưới bị gỡ.
 */
function scenarioTableRows(fmt: ReturnType<typeof useNumberFmt>) {
  const observed = new Map(TEMP_VS_PI_SERIES);
  const s126 = new Map(scenarioPath("ssp126"));
  const s585 = new Map(scenarioPath("ssp585"));
  const years = [...new Set([...observed.keys(), ...s126.keys(), ...s585.keys()])].sort(
    (a, b) => a - b,
  );
  const cell = (m: Map<number, number>, y: number) =>
    m.has(y) ? fmt.signedExplicit(m.get(y) as number, 2) : DASH;
  return years.map((y) => [y, cell(observed, y), cell(s126, y), cell(s585, y)]);
}

export function StagePanel({
  chapter,
  year,
  scenario,
  birthYear,
}: {
  chapter: number;
  year: number;
  scenario: ScenarioKey | null;
  /** Năm sinh của người xem (Chương 2) — dấu mốc trên biểu đồ CO₂ của panel. */
  birthYear?: number | null;
}) {
  const t = useTranslations("earthClimate");
  const tc = useTranslations("earthClimate.chapters");
  const tData = useTranslations("earthClimate.dataTable");
  const fmt = useNumberFmt();
  const stats = HEADLINE_STATS;

  let cards: StatCard[] = [];
  let note: string | null = null;
  let chartTitle = "";
  let chartSource: ReactNode = null;
  let chart: ReactNode = null;
  let chartTable: ReactNode = null;

  if (chapter === 1) {
    /* ---------------- Ch.1: ảnh chụp theo năm đang chọn ---------------- */
    const snap = yearSnapshot(year, scenario);
    cards = [
      {
        value:
          snap.tempVsPI !== null
            ? `${fmt.signedExplicit(snap.tempVsPI, 2)} °C`
            : DASH,
        label: snap.tempFromScenario
          ? t("panel.ch1.tempScenarioLabel", {
              year,
              name: tc(`ch4.scenarios.${snap.tempFromScenario}.name`),
            })
          : snap.tempVsPI !== null
            ? t("panel.ch1.tempLabel", { year })
            : t("panel.ch1.tempMissing"),
        color: "text-red-400",
      },
      {
        value:
          snap.co2Ppm !== null ? `${fmt.num(snap.co2Ppm, 1)} ppm` : DASH,
        label:
          snap.co2Ppm !== null
            ? t("panel.ch1.co2Label", { year })
            : t("panel.ch1.co2Missing", {
                from: CO2_COVERAGE.from,
                to: CO2_COVERAGE.to,
              }),
        color: "text-purple-300",
      },
      {
        value:
          snap.seaLevelRiseMm !== null
            ? `${fmt.signedExplicit(snap.seaLevelRiseMm, 0)} mm`
            : DASH,
        label:
          snap.seaLevelRiseMm !== null
            ? t("panel.ch1.seaLabel", {
                from: SEA_LEVEL_COVERAGE.from,
                year,
              })
            : t("panel.ch1.seaMissing", {
                from: SEA_LEVEL_COVERAGE.from,
                to: SEA_LEVEL_COVERAGE.to,
              }),
        color: "text-sky-400",
      },
      {
        value:
          snap.iceSeptemberMkm2 !== null
            ? fmt.num(snap.iceSeptemberMkm2, 2)
            : DASH,
        label:
          snap.iceSeptemberMkm2 !== null
            ? t("panel.ch1.iceLabel", { year })
            : t("panel.ch1.iceMissing", {
                from: ICE_COVERAGE.from,
                to: ICE_COVERAGE.to,
              }),
        color: "text-sky-300",
      },
    ];
    chartTitle = t("miniChart.title");
    chartSource = t("miniChart.source");
    chart = (
      <SeriesChart
        ariaLabel={t("miniChart.title")}
        series={[{ data: TEMP_SERIES, color: "#f87171", width: 2, area: true }]}
        xDomain={[1880, 2026]}
        yDomain={[-0.6, 1.5]}
        yTicks={[0, 1]}
        xTicks={[1900, 2000]}
        progressYear={Math.min(year, FORK_YEAR)}
        markerYear={year <= LAST_OBSERVED_YEAR ? year : null}
        zeroLine
        formatY={(v) => fmt.signed(v)}
        height={104}
      />
    );
    chartTable = (
      <ChartDataTable
        caption={t("miniChart.title")}
        columns={[tData("year"), tData("temp")]}
        rows={TEMP_SERIES.map(([y, v]) => [y, fmt.signedExplicit(v, 2)])}
      />
    );
  } else if (chapter === 2) {
    /* ---------------- Ch.2: ba nhân chứng ---------------- */
    cards = [
      {
        value: `${fmt.num(stats.co2Ppm, 1)} ppm`,
        label: t("stats.co2Label", { year: stats.co2Year }),
        color: "text-purple-300",
      },
      {
        value:
          co2GrowthPpmPerYear !== null
            ? `${fmt.signedExplicit(co2GrowthPpmPerYear, 1)} ppm`
            : DASH,
        label: t("panel.ch2.growthLabel", {
          from: CO2_GROWTH_WINDOW.from,
          to: CO2_GROWTH_WINDOW.to,
        }),
        color: "text-purple-300",
      },
      {
        value:
          stats.arcticSeptemberTrendPctPerDecade !== null
            ? `${fmt.signed(stats.arcticSeptemberTrendPctPerDecade, 1)} %`
            : DASH,
        label: t("stats.iceLabel"),
        color: "text-sky-300",
      },
      {
        value:
          stats.seaLevelRise !== null
            ? `+${fmt.num(stats.seaLevelRise, 0)} mm`
            : DASH,
        label: t("stats.seaLevelLabel", {
          from: stats.seaLevelFromYear,
          to: stats.seaLevelToYear,
        }),
        color: "text-sky-400",
      },
    ];
    note = t("panel.ch2.note");
    chartTitle = tc("ch2.co2.title");
    chartSource = tc("ch2.co2.source");
    chart = (
      <SeriesChart
        ariaLabel={tc("ch2.co2.title")}
        series={[{ data: CO2_ANNUAL_FULL, color: "#c084fc", width: 2.2 }]}
        xDomain={[1958, 2026]}
        yDomain={[310, 440]}
        yTicks={[320, 360, 400, 440]}
        xTicks={[1960, 1980, 2000, 2020]}
        progressYear={Math.min(year, FORK_YEAR)}
        markerYear={birthYear}
        formatY={(v) => fmt.num(v)}
        height={150}
      />
    );
    chartTable = (
      <ChartDataTable
        caption={tc("ch2.co2.title")}
        columns={[tData("year"), tData("co2")]}
        rows={CO2_ANNUAL_FULL.map(([y, v]) => [y, fmt.num(v, 2)])}
      />
    );
  } else if (chapter === 3) {
    /* ---------------- Ch.3: nhiệt độ ---------------- */
    cards = [
      {
        value:
          stats.warming !== null
            ? `${fmt.signedExplicit(stats.warming, 1)} °C`
            : DASH,
        label: t("stats.warmingLabel", {
          from: stats.warmingFromYear,
          to: stats.warmingToYear,
        }),
        color: "text-red-400",
      },
      {
        value:
          warmingRatePerDecade !== null
            ? `${fmt.signedExplicit(warmingRatePerDecade, 2)} °C`
            : DASH,
        label: t("panel.ch3.rateLabel", {
          from: WARMING_RATE_WINDOW.from,
          to: WARMING_RATE_WINDOW.to,
        }),
        color: "text-red-400",
      },
      {
        value:
          warmestYear.vsPreIndustrial !== null
            ? `${fmt.signedExplicit(warmestYear.vsPreIndustrial, 2)} °C`
            : DASH,
        label: t("panel.ch3.warmestLabel", { year: warmestYear.year }),
        color: "text-red-300",
      },
      {
        value:
          latestObservedTempVsPI !== null
            ? `${fmt.signedExplicit(latestObservedTempVsPI, 2)} °C`
            : DASH,
        label: t("panel.ch3.latestLabel", { year: LAST_OBSERVED_YEAR }),
        color: "text-red-300",
      },
    ];
    chartTitle = t("panel.ch3.chartTitle");
    chartSource = t("miniChart.source");
    chart = (
      <SeriesChart
        ariaLabel={t("panel.ch3.chartTitle")}
        series={[
          {
            data: TEMP_SERIES.filter(([y]) => y >= 1970),
            color: "#f87171",
            width: 2.2,
            area: true,
          },
        ]}
        xDomain={[1970, 2026]}
        yDomain={[-0.4, 1.4]}
        yTicks={[0, 0.5, 1]}
        xTicks={[1970, 1990, 2010, 2025]}
        progressYear={Math.min(year, FORK_YEAR)}
        zeroLine
        formatY={(v) => fmt.signed(v, 1)}
        height={150}
      />
    );
    chartTable = (
      <ChartDataTable
        caption={t("panel.ch3.chartTitle")}
        columns={[tData("year"), tData("temp")]}
        rows={TEMP_SERIES.filter(([y]) => y >= 1970).map(([y, v]) => [
          y,
          fmt.signedExplicit(v, 2),
        ])}
      />
    );
  } else if (chapter === 4) {
    /* ---------------- Ch.4: hai kịch bản (chỉ nhiệt độ — dữ liệu đóng
       gói không có mực biển/CO₂ theo kịch bản) ---------------- */
    const cardFor = (key: ScenarioKey, at: 2050 | 2100): StatCard => ({
      value: `${fmt.signedExplicit(SCENARIO_PANEL[key][at === 2100 ? "at2100" : "at2050"], 1)} °C`,
      label: t("panel.ch4.cardLabel", {
        name: tc(`ch4.scenarios.${key}.name`),
        year: at,
      }),
      color: key === "ssp585" ? "text-red-400" : "text-green-400",
    });
    cards = [
      cardFor("ssp585", 2100),
      cardFor("ssp126", 2100),
      cardFor("ssp585", 2050),
      cardFor("ssp126", 2050),
    ];
    note = t("panel.scenarioNote");
    chartTitle = tc("ch4.chartTitle");
    chartSource = tc("ch4.source");
    chart = (
      <SeriesChart
        ariaLabel={tc("ch4.chartTitle")}
        series={[
          { data: TEMP_VS_PI_SERIES, color: "#fca5a5", width: 2 },
          {
            data: scenarioPath("ssp126"),
            color: "#4ade80",
            width: scenario === "ssp126" ? 2.6 : 1.8,
            ghostOpacity: scenario === "ssp585" ? 0.35 : 1,
          },
          {
            data: scenarioPath("ssp585"),
            color: "#f87171",
            width: scenario === "ssp585" ? 2.6 : 1.8,
            ghostOpacity: scenario === "ssp126" ? 0.35 : 1,
          },
        ]}
        xDomain={[1880, 2100]}
        yDomain={[-0.5, 5]}
        yTicks={[0, 1, 2, 3, 4]}
        xTicks={[1900, 1950, 2000, 2050, 2100]}
        progressYear={Math.min(year, FORK_YEAR)}
        zeroLine
        formatY={(v) => fmt.signed(v)}
        height={150}
      />
    );
    chartTable = (
      <ChartDataTable
        caption={tc("ch4.chartTitle")}
        columns={[tData("year"), tData("observed"), tData("ssp126"), tData("ssp585")]}
        rows={scenarioTableRows(fmt)}
      />
    );
  } else {
    /* ---------------- Ch.5: khoảng cách hai tương lai ---------------- */
    cards = [
      {
        value: `${fmt.num(SCENARIO_PANEL.gap2100, 1)} °C`,
        label: t("panel.ch5.gap2100Label"),
        color: "text-amber-300",
      },
      {
        value: `${fmt.num(SCENARIO_PANEL.gap2050, 1)} °C`,
        label: t("panel.ch5.gap2050Label"),
        color: "text-amber-300",
      },
      {
        value: `${fmt.signedExplicit(SCENARIO_PANEL.ssp126.at2100, 1)} °C`,
        label: t("panel.ch4.cardLabel", {
          name: tc("ch4.scenarios.ssp126.name"),
          year: 2100,
        }),
        color: "text-green-400",
      },
      {
        value: `${fmt.signedExplicit(SCENARIO_PANEL.ssp585.at2100, 1)} °C`,
        label: t("panel.ch4.cardLabel", {
          name: tc("ch4.scenarios.ssp585.name"),
          year: 2100,
        }),
        color: "text-red-400",
      },
    ];
    note = t("panel.scenarioNote");
    chartTitle = t("panel.ch5.chartTitle");
    chartSource = (
      <>
        {t("panel.ch5.bandNote")} {tc("ch4.source")}
      </>
    );
    chart = (
      <SeriesChart
        ariaLabel={t("panel.ch5.chartTitle")}
        series={[
          { data: TEMP_VS_PI_SERIES, color: "#fca5a5", width: 2 },
          { data: scenarioPath("ssp126"), color: "#4ade80", width: 2.2 },
          { data: scenarioPath("ssp585"), color: "#f87171", width: 2.2 },
        ]}
        band={{
          upper: scenarioPath("ssp585"),
          lower: scenarioPath("ssp126"),
          color: "#fbbf24",
          opacity: 0.18,
        }}
        xDomain={[1880, 2100]}
        yDomain={[-0.5, 5]}
        yTicks={[0, 1, 2, 3, 4]}
        xTicks={[1900, 1950, 2000, 2050, 2100]}
        progressYear={Math.min(year, FORK_YEAR)}
        zeroLine
        formatY={(v) => fmt.signed(v)}
        height={150}
      />
    );
    chartTable = (
      <ChartDataTable
        caption={t("panel.ch5.chartTitle")}
        columns={[tData("year"), tData("observed"), tData("ssp126"), tData("ssp585")]}
        rows={scenarioTableRows(fmt)}
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {cards.map((card, i) => (
          <div
            key={i}
            className={cn(
              "rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3",
              card.wide && "col-span-2",
            )}
          >
            <p
              className={cn(
                "text-[22px] font-extrabold tabular-nums",
                card.color,
              )}
            >
              {card.value}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-snug text-white/70">
              {card.label}
            </p>
          </div>
        ))}
      </div>

      {/* Dòng ghi chú riêng của chương (phương pháp tính, tính chất kịch
          bản) — chỉ chương nào có lưu ý riêng mới hiện. Mốc so sánh KHÔNG
          nằm ở đây nữa: từ H3 (2026-12-08) mọi số liệu dùng chung mốc
          1880–1900, còn biểu đồ nhiệt độ giữ mốc gốc 1951–1980 của
          GISTEMP và tự khai mốc ngay ở tiêu đề trục; ngăn Nguồn dữ liệu
          có mục "Vì sao có hai mốc?" giải thích chênh lệch. */}
      {note && (
        <p className="px-1 text-[11px] leading-snug text-white/70">{note}</p>
      )}

      <div className={panelDark("p-4")}>
        <p className="text-[13px] font-semibold text-white">{chartTitle}</p>
        {chart}
        {chartTable}
        <p className="text-[11px] text-white/70">{chartSource}</p>
      </div>
    </>
  );
}
