"use client";

import { useTranslations } from "next-intl";
import { motion } from "framer-motion";

import {
  CO2_ANNUAL_FULL,
  FORK_YEAR,
  ICE_ANTARCTIC_ANNUAL,
  ICE_ARCTIC_ANNUAL,
  ICE_ARCTIC_SEPTEMBER,
  SEA_LEVEL_SERIES,
  TEMP_SERIES,
  TEMP_VS_PI_SERIES,
  co2At,
  scenarioAnchor,
  scenarioPath,
  scenarioTempAt,
  seaLevelAt,
  tempAnomalyAt,
  type ScenarioKey,
} from "@/lib/climate";
import { cn } from "@/lib/utils";
import { ChartDataTable, SeriesChart } from "./charts";
import { useNumberFmt } from "./format";

/**
 * Năm chương của hành trình khí hậu, xếp dưới bảng điều khiển. Mọi biểu
 * đồ trong chương đều nghe cùng một đồng hồ (năm + kịch bản) với quả địa
 * cầu ở trên — kéo thanh thời gian là cả trang chuyển động cùng nhau.
 */

export type ClimateCtx = {
  year: number;
  scenario: ScenarioKey | null;
  onSelectScenario: (s: ScenarioKey) => void;
  birthYear: number | null;
  onBirthYearChange: (y: number | null) => void;
};

const PANEL =
  "rounded-3xl border border-white/10 bg-[#0f172a]/70 p-5 backdrop-blur-md sm:p-6";

function Section({
  n,
  children,
}: {
  n: number;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      id={`climate-ch${n}`}
      data-chapter={n}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.55, ease: "easeOut" }}
      className="scroll-mt-24"
    >
      {children}
    </motion.section>
  );
}

function ChapterHead({ n }: { n: number }) {
  const t = useTranslations("earthClimate.chapters");
  return (
    <div className="mb-5 max-w-3xl">
      <p className="text-[11.5px] font-extrabold tracking-[0.16em] text-sky-400">
        {t(`ch${n}.kicker`)}
      </p>
      <h2 className="mt-2 font-display text-3xl font-bold leading-tight text-white">
        {t(`ch${n}.title`)}
      </h2>
      <p className="mt-2.5 leading-relaxed text-white/70">{t(`ch${n}.lead`)}</p>
    </div>
  );
}

function SourceLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-2.5 text-[11.5px] leading-relaxed text-white/70">{children}</p>
  );
}

function Readout({ children }: { children: React.ReactNode }) {
  return (
    <p aria-live="polite" className="mt-1 text-sm font-semibold text-white/90">
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ Ch.1 */

const KOPPEN_GROUPS: { id: string; color: string }[] = [
  { id: "A", color: "#3b6cff" },
  { id: "B", color: "#ff5040" },
  { id: "C", color: "#64ff50" },
  { id: "D", color: "#37c8ff" },
  { id: "E", color: "#b2b2b2" },
];

function Chapter1() {
  const t = useTranslations("earthClimate.chapters.ch1");
  return (
    <Section n={1}>
      <ChapterHead n={1} />
      <div className={cn(PANEL)}>
        <h3 className="font-semibold text-white">{t("legendTitle")}</h3>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-white/65">
          {t("legendIntro")}
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {KOPPEN_GROUPS.map((g) => (
            <li
              key={g.id}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5"
            >
              <span
                aria-hidden
                className="inline-block size-4 rounded-md border border-white/25"
                style={{ background: g.color }}
              />
              <p className="mt-2 text-sm font-bold text-white">
                {g.id} · {t(`groups.${g.id}.name`)}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/70">
                {t(`groups.${g.id}.desc`)}
              </p>
            </li>
          ))}
        </ul>
        <SourceLine>{t("legendSource")}</SourceLine>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ Ch.2 */

function Chapter2({ ctx }: { ctx: ClimateCtx }) {
  const t = useTranslations("earthClimate.chapters.ch2");
  const tData = useTranslations("earthClimate.dataTable");
  const fmt = useNumberFmt();
  const { year, birthYear, onBirthYearChange } = ctx;

  const co2Now = co2At(Math.min(year, FORK_YEAR));
  const sepMap = new Map(ICE_ARCTIC_SEPTEMBER);
  const sepNow = year >= ICE_ARCTIC_SEPTEMBER[0][0] ? sepMap.get(Math.min(year, ICE_ARCTIC_SEPTEMBER[ICE_ARCTIC_SEPTEMBER.length - 1][0])) : undefined;
  const birthValue = birthYear !== null ? co2At(birthYear) : null;

  return (
    <Section n={2}>
      <ChapterHead n={2} />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className={PANEL}>
          <h3 className="font-semibold text-white">{t("co2.title")}</h3>
          <Readout>
            {co2Now !== null && co2Now !== undefined
              ? t("co2.readout", { year: Math.min(year, FORK_YEAR), value: fmt.num(co2Now, 1) })
              : t("co2.readoutEarly")}
          </Readout>
          <SeriesChart
            ariaLabel={t("co2.title")}
            series={[
              {
                data: CO2_ANNUAL_FULL,
                color: "#c084fc",
                width: 2.2,
              },
            ]}
            xDomain={[1958, 2026]}
            yDomain={[310, 440]}
            yTicks={[320, 360, 400, 440]}
            xTicks={[1960, 1980, 2000, 2020]}
            progressYear={Math.min(year, FORK_YEAR)}
            markerYear={birthYear}
            formatY={(v) => fmt.num(v)}
          />
          <ChartDataTable
            caption={t("co2.title")}
            columns={[tData("year"), tData("co2")]}
            rows={CO2_ANNUAL_FULL.map(([y, v]) => [y, fmt.num(v, 2)])}
          />
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm text-white/70">
              {t("co2.birthLabel")}
              <input
                type="number"
                inputMode="numeric"
                min={1959}
                max={2026}
                placeholder="1995"
                value={birthYear ?? ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? null : Number(e.target.value);
                  onBirthYearChange(v !== null && Number.isFinite(v) ? v : null);
                }}
                className="ml-2.5 w-24 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5 text-sm text-white outline-none focus:border-purple-300/60"
              />
            </label>
            {birthYear !== null &&
              (birthValue !== null && birthValue !== undefined ? (
                <p className="text-sm font-semibold text-purple-200">
                  {t("co2.birthResult", { year: birthYear, value: fmt.num(birthValue, 1) })}
                </p>
              ) : (
                <p className="text-sm text-white/70">{t("co2.birthOutOfRange")}</p>
              ))}
          </div>
          <SourceLine>{t("co2.source")}</SourceLine>
        </div>

        <div className={PANEL}>
          <h3 className="font-semibold text-white">{t("ice.title")}</h3>
          <Readout>
            {sepNow !== undefined
              ? t("ice.readout", {
                  year: Math.min(year, ICE_ARCTIC_SEPTEMBER[ICE_ARCTIC_SEPTEMBER.length - 1][0]),
                  value: fmt.num(sepNow, 2),
                })
              : t("ice.readoutEarly")}
          </Readout>
          <SeriesChart
            ariaLabel={t("ice.title")}
            series={[
              { data: ICE_ARCTIC_SEPTEMBER, color: "#7dd3fc", width: 2.4 },
              { data: ICE_ARCTIC_ANNUAL, color: "#38bdf8", width: 1.4, ghostOpacity: 0.55 },
              { data: ICE_ANTARCTIC_ANNUAL, color: "#c084fc", width: 1.4, ghostOpacity: 0.8 },
            ]}
            xDomain={[1979, 2026]}
            yDomain={[0, 20]}
            yTicks={[0, 5, 10, 15, 20]}
            xTicks={[1980, 1995, 2010, 2025]}
            progressYear={year}
            formatY={(v) => fmt.num(v)}
          />
          <ChartDataTable
            caption={t("ice.title")}
            columns={[tData("year"), tData("iceSep"), tData("iceAnnualN"), tData("iceAnnualS")]}
            rows={(() => {
              const sep = new Map(ICE_ARCTIC_SEPTEMBER);
              const annN = new Map(ICE_ARCTIC_ANNUAL);
              const annS = new Map(ICE_ANTARCTIC_ANNUAL);
              const years = [...new Set([...sep.keys(), ...annN.keys(), ...annS.keys()])].sort((a, b) => a - b);
              const cell = (m: Map<number, number>, y: number) =>
                m.has(y) ? fmt.num(m.get(y) as number, 2) : "—";
              return years.map((y) => [y, cell(sep, y), cell(annN, y), cell(annS, y)]);
            })()}
          />
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/60">
            <li><span className="mr-1.5 inline-block h-[3px] w-4 rounded bg-[#7dd3fc] align-middle" />{t("ice.seriesSep")}</li>
            <li><span className="mr-1.5 inline-block h-[3px] w-4 rounded bg-[#38bdf8] align-middle" />{t("ice.seriesAnnualN")}</li>
            <li><span className="mr-1.5 inline-block h-[3px] w-4 rounded bg-[#c084fc] align-middle" />{t("ice.seriesAnnualS")}</li>
          </ul>
          <SourceLine>{t("ice.source")}</SourceLine>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ Ch.3 */

function Chapter3({ ctx }: { ctx: ClimateCtx }) {
  const t = useTranslations("earthClimate.chapters.ch3");
  const tData = useTranslations("earthClimate.dataTable");
  const fmt = useNumberFmt();
  const { year } = ctx;
  const observedYear = Math.min(year, FORK_YEAR);

  const tempNow = tempAnomalyAt(observedYear);
  const seaFirst = SEA_LEVEL_SERIES[0];
  const seaLastYear = SEA_LEVEL_SERIES[SEA_LEVEL_SERIES.length - 1][0];
  const seaYear = Math.min(observedYear, seaLastYear);
  const seaNow = seaLevelAt(seaYear);
  const seaSeries: [number, number][] = SEA_LEVEL_SERIES.map(([y, v]) => [
    y,
    Math.round((v - seaFirst[1]) * 10) / 10,
  ]);

  return (
    <Section n={3}>
      <ChapterHead n={3} />
      <div className="grid gap-4">
        <div className={PANEL}>
          <h3 className="font-semibold text-white">{t("temp.title")}</h3>
          <Readout>
            {tempNow !== null
              ? t("temp.readout", {
                  year: observedYear,
                  value: fmt.signedExplicit(tempNow, 2),
                })
              : null}
          </Readout>
          <SeriesChart
            ariaLabel={t("temp.title")}
            series={[{ data: TEMP_SERIES, color: "#f87171", width: 2.2, area: true }]}
            xDomain={[1880, 2026]}
            yDomain={[-0.6, 1.5]}
            yTicks={[-0.5, 0, 0.5, 1, 1.5]}
            xTicks={[1880, 1920, 1960, 2000, 2025]}
            progressYear={observedYear}
            zeroLine
            formatY={(v) => fmt.signed(v, 1)}
            height={250}
          />
          <ChartDataTable
            caption={t("temp.title")}
            columns={[tData("year"), tData("temp")]}
            rows={TEMP_SERIES.map(([y, v]) => [y, fmt.signedExplicit(v, 2)])}
          />
          <SourceLine>{t("temp.source")}</SourceLine>
        </div>

        <div className={PANEL}>
          <h3 className="font-semibold text-white">{t("sea.title")}</h3>
          <Readout>
            {observedYear >= seaFirst[0] && seaNow !== null
              ? t("sea.readout", {
                  year: seaYear,
                  value: fmt.num(seaNow - seaFirst[1], 1),
                })
              : t("sea.readoutEarly")}
          </Readout>
          <SeriesChart
            ariaLabel={t("sea.title")}
            series={[{ data: seaSeries, color: "#38bdf8", width: 2.2, area: true }]}
            xDomain={[1993, 2025]}
            yDomain={[0, 110]}
            yTicks={[0, 25, 50, 75, 100]}
            xTicks={[1995, 2005, 2015, 2025]}
            progressYear={observedYear}
            formatY={(v) => fmt.num(v)}
          />
          <ChartDataTable
            caption={t("sea.title")}
            columns={[tData("year"), tData("sea")]}
            rows={seaSeries.map(([y, v]) => [y, fmt.num(v, 1)])}
          />
          <SourceLine>{t("sea.source")}</SourceLine>
        </div>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ Ch.4 */

const SCENARIO_STYLE: Record<ScenarioKey, { color: string; ring: string }> = {
  ssp126: { color: "#4ade80", ring: "border-green-400/70 bg-green-400/[0.08]" },
  ssp585: { color: "#f87171", ring: "border-red-400/70 bg-red-400/[0.08]" },
};

function Chapter4({ ctx }: { ctx: ClimateCtx }) {
  const t = useTranslations("earthClimate.chapters.ch4");
  const fmt = useNumberFmt();
  const { year, scenario, onSelectScenario } = ctx;

  return (
    <Section n={4}>
      <ChapterHead n={4} />
      <div className={PANEL}>
        <div className="grid gap-3 md:grid-cols-2">
          {(["ssp126", "ssp585"] as ScenarioKey[]).map((key) => {
            const selected = scenario === key;
            const atYear = year > FORK_YEAR ? scenarioTempAt(key, year) : null;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectScenario(key)}
                aria-pressed={selected}
                className={cn(
                  "rounded-2xl border p-4 text-left transition focus-visible:ring-[3px] focus-visible:ring-white/40 focus-visible:outline-none",
                  selected
                    ? SCENARIO_STYLE[key].ring
                    : "border-white/12 bg-white/[0.03] hover:border-white/30",
                )}
              >
                <span
                  className="text-sm font-extrabold tracking-wide"
                  style={{ color: SCENARIO_STYLE[key].color }}
                >
                  {t(`scenarios.${key}.name`)}
                  {selected && (
                    <span className="ml-2 rounded-full bg-white/12 px-2 py-0.5 text-[10.5px] font-bold text-white">
                      {t("selected")}
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-white/65">
                  {t(`scenarios.${key}.story`)}
                </span>
                <span className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <span className="rounded-xl bg-black/25 px-3 py-2">
                    <span className="block text-[11px] text-white/70">{t("at2050")}</span>
                    <span className="font-bold text-white">
                      {fmt.signedExplicit(scenarioAnchor(key, 2050), 1)} °C
                    </span>
                  </span>
                  <span className="rounded-xl bg-black/25 px-3 py-2">
                    <span className="block text-[11px] text-white/70">{t("at2100")}</span>
                    <span className="font-bold text-white">
                      {fmt.signedExplicit(scenarioAnchor(key, 2100), 1)} °C
                    </span>
                  </span>
                </span>
                {atYear !== null && (
                  <span className="mt-2 block text-xs font-semibold text-white/80">
                    {t("atYear", { year, value: fmt.signedExplicit(atYear, 2) })}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!scenario && (
          <p className="mt-3 text-sm font-medium text-amber-300/90">{t("choosePrompt")}</p>
        )}

        <div className="mt-5">
          <SeriesChart
            ariaLabel={t("chartTitle")}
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
            height={250}
          />
        </div>
        <p className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-300/[0.07] px-4 py-3 text-sm leading-relaxed text-amber-100/90">
          {t("disclaimer")}
        </p>
        <SourceLine>{t("source")}</SourceLine>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ Ch.5 */

function Chapter5() {
  const t = useTranslations("earthClimate.chapters.ch5");
  const fmt = useNumberFmt();

  const gap = scenarioAnchor("ssp585", 2100) - scenarioAnchor("ssp126", 2100);

  return (
    <Section n={5}>
      <ChapterHead n={5} />
      <div className="grid gap-4 lg:grid-cols-3">
        {(
          [
            { key: "budget", value: t("facts.budget.value") },
            { key: "emissions", value: t("facts.emissions.value") },
            {
              key: "fork",
              value: t("facts.fork.value", { gap: fmt.num(gap, 1) }),
            },
          ] as const
        ).map((f) => (
          <div key={f.key} className={PANEL}>
            <p className="text-3xl font-extrabold text-white">{f.value}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/65">
              {t(`facts.${f.key}.label`)}
            </p>
            <SourceLine>{t(`facts.${f.key}.source`)}</SourceLine>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ all */

export function ClimateChapters({ ctx }: { ctx: ClimateCtx }) {
  return (
    <div className="mt-12 space-y-14">
      <Chapter1 />
      <Chapter2 ctx={ctx} />
      <Chapter3 ctx={ctx} />
      <Chapter4 ctx={ctx} />
      <Chapter5 />
    </div>
  );
}
