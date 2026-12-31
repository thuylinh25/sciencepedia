"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Route } from "lucide-react";

import {
  gistempAt,
  type CountryShape,
  type Gistemp,
  type Quake,
  type Volcano,
} from "@/lib/earth-explorer/datasets";
import { BASE_SOURCES, getLayer, type DataKind, type LayerSource } from "@/lib/earth-explorer/layers";
import { journeysAt, type JourneyId } from "@/lib/earth-explorer/journeys";
import { CATEGORY_NAMES, type Place } from "@/lib/earth-explorer/places";
import { COMPARES, type Scene } from "@/lib/earth-explorer/scene";
import { volcanoCountry, volcanoType } from "@/lib/earth-explorer/volcano-names";
import { cn } from "@/lib/utils";
import type { EarthEngine } from "./earth-engine";
import { useEarthFormat } from "./format";
import { EventLegend, LayerLegend, SeafloorLegend } from "./legend";
import { SourceLink } from "./ui";
import type { LayerView, SceneData } from "./use-earth-scene";

const KIND_TONES: Record<DataKind, string> = {
  observed: "border-emerald-300/50 text-emerald-200",
  historical: "border-sky-300/50 text-sky-200",
  analysis: "border-violet-300/50 text-violet-200",
  model: "border-amber-300/50 text-amber-200",
  illustration: "border-white/40 text-white/80",
};

export function KindBadge({ kind }: { kind: DataKind }) {
  const t = useTranslations("earthExplorer.kinds");
  return (
    <span
      title={t(`${kind}.hint`)}
      className={cn("inline-block rounded-full border px-2 py-0.5 text-xs font-semibold", KIND_TONES[kind])}
    >
      {t(`${kind}.name`)}
    </span>
  );
}

function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-white/70">{label}</dt>
          <dd className="text-right font-medium text-white tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ------------------------------------------------- lớp đang hiện */

/** Mọi thứ người xem cần để đọc đúng cảnh: là gì, ngày nào, từ đâu, hở chỗ nào. */
export function SceneInfo({ scene, data }: { scene: Scene; data: SceneData }) {
  const t = useTranslations("earthExplorer");
  const { locale, moment } = useEarthFormat();
  const compare = scene.compare ? COMPARES[scene.compare] : null;
  const layerId = compare ? compare.layer : data.layer?.id;
  const events = scene.quakes || scene.volcanoes !== "off" || scene.plates;
  const [quakeSource, volcanoSource, plateSource] = [2, 3, 4].map((i) => BASE_SOURCES[i]);

  return (
    <div className="space-y-5">
      {compare && (
        <section className="space-y-2">
          <h2 className="font-display text-lg leading-snug font-bold">{compare.name[locale]}</h2>
          <p className="text-sm leading-relaxed text-white/85">{compare.text[locale]}</p>
          <SourceLink {...compare.source} />
        </section>
      )}
      {layerId && <LayerCard id={layerId} view={compare ? null : data.layer} heading={!compare} />}
      {scene.seafloor && (
        <section className="space-y-3">
          <h2 className="font-display text-lg leading-snug font-bold">{t("seafloor.title")}</h2>
          <KindBadge kind="analysis" />
          <p className="text-sm leading-relaxed text-white/85">{t("seafloor.body")}</p>
          <SeafloorLegend />
          {scene.exaggeration > 1 && (
            <p className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
              {t("seafloor.exaggerated", { factor: scene.exaggeration })}
            </p>
          )}
          <p className="text-xs leading-relaxed text-white/70">{t("seafloor.limits")}</p>
          <SourceLink name={BASE_SOURCES[1].name} url={BASE_SOURCES[1].url} />
        </section>
      )}
      {events && (
        <section className="space-y-3">
          <h2 className="font-display text-lg leading-snug font-bold">{t("events.title")}</h2>
          {scene.quakes &&
            (scene.quakes.source === "live" ? (
              <p className="text-xs leading-relaxed text-white/80">
                {data.quakeFeed.data
                  ? t("events.live", { time: moment(data.quakeFeed.data.generated) })
                  : t("events.waiting")}
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-white/80">{t("events.history")}</p>
            ))}
          {scene.volcanoes !== "off" && <p className="text-xs leading-relaxed text-white/80">{t("events.volcanoes")}</p>}
          <EventLegend scene={scene} />
          <div className="flex flex-col items-start gap-1">
            {scene.quakes && <SourceLink name={quakeSource.name} url={quakeSource.url} />}
            {scene.volcanoes !== "off" && <SourceLink name={volcanoSource.name} url={volcanoSource.url} />}
            {scene.plates && <SourceLink name={plateSource.name} url={plateSource.url} />}
          </div>
        </section>
      )}
    </div>
  );
}

function LayerCard({ id, view, heading }: { id: LayerView["id"]; view: LayerView | null; heading: boolean }) {
  const t = useTranslations("earthExplorer.layer");
  const { locale, day, month } = useEarthFormat();
  const layer = getLayer(id);
  const { dates } = layer;
  const date = view?.date ?? null;
  const shown =
    !view || !date ? null : dates.type === "years" && !dates.day ? date : dates.type === "latest" && dates.step === "month" ? month(date) : id === "landsat" ? "12/1999 – 11/2000" : id === "nightLights" ? "2016" : id === "landCover" ? date.slice(0, 4) : day(date);
  return (
    <section className="space-y-3">
      {heading && <h2 className="font-display text-lg leading-snug font-bold">{layer.name[locale]}</h2>}
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={layer.kind} />
        {shown && <span className="text-xs font-semibold tabular-nums">{shown}</span>}
      </div>
      {heading && <p className="text-sm leading-relaxed text-white/85">{layer.summary[locale]}</p>}
      {layer.legend && <LayerLegend legend={layer.legend} />}
      <Facts rows={[[t("resolution"), layer.resolution[locale]]]} />
      <p className="text-xs leading-relaxed text-white/70">
        <strong className="font-semibold text-white/90">{t("limits")}</strong> {layer.limits[locale]}
      </p>
      <LayerSourceLine source={layer.source} />
    </section>
  );
}

function LayerSourceLine({ source }: { source: LayerSource }) {
  return (
    <p className="text-meta text-white/70">
      <SourceLink name={source.name} url={source.url} />
      <br />
      {source.publisher}
    </p>
  );
}

/* ------------------------------------------------- thứ đang chọn */

export type Selection =
  | { kind: "place"; place: Place }
  | { kind: "country"; country: CountryShape; lon: number; lat: number }
  | { kind: "quake"; quake: Quake }
  | { kind: "volcano"; volcano: Volcano }
  | { kind: "point"; lon: number; lat: number };

const CONTINENTS: Record<string, string> = {
  Asia: "Châu Á",
  Africa: "Châu Phi",
  Europe: "Châu Âu",
  "North America": "Bắc Mỹ",
  "South America": "Nam Mỹ",
  Oceania: "Châu Đại Dương",
  Antarctica: "Châu Nam Cực",
  "Seven seas (open ocean)": "Đại dương",
};

export function useSelectionTitle() {
  const t = useTranslations("earthExplorer.selection");
  const { locale, num, coords } = useEarthFormat();
  return (s: Selection): { title: string; fact: string } => {
    switch (s.kind) {
      case "place":
        return { title: s.place.name[locale], fact: s.place.stat?.value[locale] ?? CATEGORY_NAMES[s.place.category][locale] };
      case "country":
        return { title: s.country[locale], fact: locale === "vi" ? (CONTINENTS[s.country.cont] ?? s.country.cont) : s.country.cont };
      case "quake":
        return { title: t("quakeTitle", { mag: num(s.quake.mag, 1) }), fact: s.quake.place || coords(s.quake.lon, s.quake.lat) };
      case "volcano":
        return { title: s.volcano.name, fact: s.volcano.country };
      case "point":
        return { title: coords(s.lon, s.lat), fact: t("point") };
    }
  };
}

/** Độ cao đọc từ lưới địa hình tại một điểm; null = đang đọc hoặc không có. */
function useElevation(engine: EarthEngine | null, lon: number, lat: number): number | null {
  const [value, setValue] = useState<{ key: string; metres: number } | null>(null);
  const key = `${lon},${lat}`;
  useEffect(() => {
    let stale = false;
    engine?.elevation.at(lon, lat).then(
      (metres) => !stale && Number.isFinite(metres) && setValue({ key, metres }),
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [engine, lon, lat, key]);
  return value?.key === key ? value.metres : null;
}

export function SelectionInfo({
  selection,
  engine,
  gistemp,
  gistempYear,
  onFly,
  onJourney,
}: {
  selection: Selection;
  engine: EarthEngine | null;
  gistemp: Gistemp | null;
  gistempYear: number | null;
  onFly: () => void;
  /** Mở hành trình ở đúng chặng; bỏ trống khi đang ở trong một hành trình. */
  onJourney?: (id: JourneyId, step: number) => void;
}) {
  const t = useTranslations("earthExplorer.selection");
  const { locale, num, signed, coords, moment, utcDay } = useEarthFormat();
  /* Địa điểm không có nút này: bấm tên, tìm kiếm hay mở liên kết đều đã tự
     bay tới. Quốc gia, động đất, núi lửa chọn bằng cú bấm thì máy quay đứng yên. */
  const fly = (
    <button
      type="button"
      onClick={onFly}
      className="min-h-11 rounded-full bg-stage-accent px-4 text-xs font-semibold text-stage-accent-ink hover:bg-stage-accent/90 focus-visible:outline-2 focus-visible:outline-white/70 lg:min-h-9"
    >
      {t("fly")}
    </button>
  );

  switch (selection.kind) {
    case "place": {
      const { place } = selection;
      return (
        <div className="space-y-3">
          <p className="text-meta font-semibold text-white/70">{CATEGORY_NAMES[place.category][locale]}</p>
          <p className="text-sm leading-relaxed text-white/90">{place.text[locale]}</p>
          <Facts
            rows={[
              ...(place.stat ? [[place.stat.label[locale], place.stat.value[locale]] as [string, string]] : []),
              [t("coords"), coords(place.lon, place.lat)],
            ]}
          />
          <SourceLink {...place.source} />
          {onJourney && <PlaceJourneys placeId={place.id} onOpen={onJourney} />}
        </div>
      );
    }
    case "country": {
      const { country, lon, lat } = selection;
      return (
        <div className="space-y-3">
          <Facts
            rows={[
              [t("continent"), locale === "vi" ? (CONTINENTS[country.cont] ?? country.cont) : country.cont],
              ...(country.pop
                ? [
                    [
                      t("population", { year: country.popYear ?? "" }),
                      country.pop >= 1e6
                        ? t("millions", { value: num(country.pop / 1e6, country.pop < 1e7 ? 1 : 0) })
                        : num(country.pop),
                    ] as [string, string],
                  ]
                : []),
            ]}
          />
          <PointFacts engine={engine} lon={lon} lat={lat} />
          <p className="text-meta leading-relaxed text-white/70">{t("borderNote")}</p>
          {fly}
        </div>
      );
    }
    case "quake": {
      const { quake } = selection;
      const live = quake.id.startsWith("l:");
      return (
        <div className="space-y-3">
          <KindBadge kind={live ? "observed" : "historical"} />
          {quake.place && <p className="text-sm leading-relaxed text-white/90">{quake.place}</p>}
          <Facts
            rows={[
              [t("time"), live ? moment(quake.time) : t("utc", { date: utcDay(quake.time) })],
              [t("depth"), quake.depth === null ? t("unknown") : `${num(quake.depth, quake.depth < 10 ? 1 : 0)} km`],
              [t("coords"), coords(quake.lon, quake.lat)],
            ]}
          />
          {live && <p className="text-meta leading-relaxed text-white/70">{t("preliminary")}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {fly}
            {quake.usgs && (
              <SourceLink name={t("usgsEvent")} url={`https://earthquake.usgs.gov/earthquakes/eventpage/${quake.usgs}`} />
            )}
          </div>
        </div>
      );
    }
    case "volcano": {
      const { volcano } = selection;
      const erupted = `eruptions.${volcano.timeErupt}`;
      return (
        <div className="space-y-3">
          <Facts
            rows={[
              [t("country"), volcanoCountry(volcano.country, locale)],
              [t("type"), volcanoType(volcano.type, locale) ?? volcano.type],
              [t("elevation"), volcano.elevation === null ? t("unknown") : `${num(volcano.elevation)} m`],
              [t("lastEruption"), t.has(erupted) ? t(erupted) : t("unknown")],
              [t("coords"), coords(volcano.lon, volcano.lat)],
            ]}
          />
          <p className="text-meta leading-relaxed text-white/70">{t("volcanoNote")}</p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {fly}
            <SourceLink name="NOAA NCEI" url={BASE_SOURCES[3].url} />
          </div>
        </div>
      );
    }
    case "point": {
      const { lon, lat } = selection;
      const anomaly = gistemp && gistempYear ? gistempAt(gistemp, gistempYear, lon, lat) : undefined;
      return (
        <div className="space-y-3">
          {anomaly !== undefined && gistempYear && (
            <Facts
              rows={[
                [
                  t("anomaly", { year: gistempYear }),
                  anomaly === null ? t("noData") : `${signed(anomaly)} °C`,
                ],
              ]}
            />
          )}
          <PointFacts engine={engine} lon={lon} lat={lat} />
        </div>
      );
    }
  }
}

function PlaceJourneys({ placeId, onOpen }: { placeId: string; onOpen: (id: JourneyId, step: number) => void }) {
  const t = useTranslations("earthExplorer.journey");
  const { locale } = useEarthFormat();
  const visits = journeysAt(placeId);
  if (visits.length === 0) return null;
  return (
    <div className="border-t border-white/10 pt-3">
      <p className="text-meta font-semibold text-white/70">{t("visits")}</p>
      <ul className="mt-1.5 space-y-1.5">
        {visits.map(({ journey, step }) => (
          <li key={journey.id}>
            <button
              type="button"
              onClick={() => onOpen(journey.id, step)}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/70"
            >
              <Route className="size-4 shrink-0 text-stage-accent" aria-hidden />
              <span className="min-w-0 flex-1 text-xs font-semibold">{journey.name[locale]}</span>
              <span className="shrink-0 text-meta text-white/70 tabular-nums">
                {t("progress", { step: step + 1, total: journey.steps.length })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PointFacts({ engine, lon, lat }: { engine: EarthEngine | null; lon: number; lat: number }) {
  const t = useTranslations("earthExplorer.selection");
  const { num, coords } = useEarthFormat();
  const metres = useElevation(engine, lon, lat);
  return (
    <>
      <Facts
        rows={[
          [t("coords"), coords(lon, lat)],
          [
            metres !== null && metres < 0 ? t("depthHere") : t("elevationHere"),
            metres === null ? "…" : `≈ ${num(Math.abs(Math.round(metres / 10) * 10))} m`,
          ],
        ]}
      />
      <p className="text-meta leading-relaxed text-white/70">{t("gridNote")}</p>
    </>
  );
}
