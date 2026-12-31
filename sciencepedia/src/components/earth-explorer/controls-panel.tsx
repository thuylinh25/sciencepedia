"use client";

import { useTranslations } from "next-intl";
import { Clock, Earth, Mountain, Satellite, Thermometer, Waves } from "lucide-react";

import { FEED_FLOOR, type FeedWindow } from "@/lib/earth-explorer/datasets";
import { getLayer } from "@/lib/earth-explorer/layers";
import { CATEGORY_NAMES, CATEGORY_TONES, type PlaceCategory } from "@/lib/earth-explorer/places";
import {
  COMPARES,
  EXAGGERATIONS,
  MODE_LAYERS,
  MODES,
  REGIONS,
  type CompareId,
  type ModeId,
  type QuakeFilter,
  type RegionId,
  type Scene,
  type VolcanoFilter,
} from "@/lib/earth-explorer/scene";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useEarthFormat } from "./format";
import { Group, OptionButton, ToggleRow } from "./ui";

export const MODE_ICONS = {
  explore: Earth,
  dynamic: Mountain,
  climate: Thermometer,
  ocean: Waves,
  satellite: Satellite,
  time: Clock,
} as const;

export function ModePicker({
  mode,
  onChange,
  className,
  buttonClassName,
}: {
  mode: ModeId;
  onChange: (mode: ModeId) => void;
  className?: string;
  buttonClassName?: string;
}) {
  const t = useTranslations("earthExplorer.modes");
  return (
    <div role="group" aria-label={t("label")} className={className}>
      {MODES.map((id) => {
        const Icon = MODE_ICONS[id];
        return (
          <OptionButton
            key={id}
            selected={mode === id}
            onClick={() => onChange(id)}
            className={cn("shrink-0", buttonClassName)}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {t(`${id}.name`)}
          </OptionButton>
        );
      })}
    </div>
  );
}

const EXPLORE_CATEGORIES: PlaceCategory[] = ["continent", "ocean", "mountain", "desert", "island", "landmark"];
const WINDOWS: FeedWindow[] = ["day", "week", "month"];
const VOLCANO_FILTERS: VolcanoFilter[] = ["since1964", "since1900", "all"];

export function ControlsPanel({
  mode,
  scene,
  onScene,
  onCompare,
  onRegion,
  shownQuakes,
  shownVolcanoes,
  near,
}: {
  mode: ModeId;
  scene: Scene;
  onScene: (patch: Partial<Scene>) => void;
  onCompare: (id: CompareId | null) => void;
  onRegion: (region: RegionId) => void;
  shownQuakes: number;
  shownVolcanoes: number;
  /** Camera đang ở tầm gần: ngày đêm không được vẽ. */
  near: boolean;
}) {
  const t = useTranslations("earthExplorer");
  const { locale, num } = useEarthFormat();
  const layers = MODE_LAYERS[mode];

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-white/75">{t(`modes.${mode}.intro`)}</p>

      {mode === "explore" && (
        <>
          <Group title={t("controls.places")}>
            <div className="flex flex-wrap gap-1.5">
              {EXPLORE_CATEGORIES.map((id) => {
                const on = scene.categories.includes(id);
                return (
                  <OptionButton
                    key={id}
                    selected={on}
                    onClick={() =>
                      onScene({
                        categories: on ? scene.categories.filter((c) => c !== id) : [...scene.categories, id],
                      })
                    }
                  >
                    <span aria-hidden className="size-2 rounded-full" style={{ background: CATEGORY_TONES[id] }} />
                    {CATEGORY_NAMES[id][locale]}
                  </OptionButton>
                );
              })}
            </div>
          </Group>
          <div>
            <ToggleRow
              checked={scene.lighting}
              onChange={(lighting) => onScene({ lighting })}
              unavailable={near ? t("controls.dayNightFar") : undefined}
            >
              {t("controls.dayNight")}
            </ToggleRow>
          </div>
        </>
      )}

      {layers && (
        <Group title={t("controls.layers")}>
          <div className="grid gap-1.5">
            {mode === "ocean" && (
              <OptionButton selected={scene.seafloor} onClick={() => onScene({ seafloor: true, layer: null })}>
                {t("controls.seafloor")}
              </OptionButton>
            )}
            {layers.map((id) => {
              const { dates } = getLayer(id);
              return (
                <OptionButton
                  key={id}
                  selected={scene.layer === id && !scene.compare}
                  onClick={() =>
                    onScene({
                      layer: id,
                      seafloor: false,
                      compare: null,
                      date: null,
                      year: dates.type === "years" ? dates.to : null,
                    })
                  }
                >
                  {getLayer(id).name[locale]}
                </OptionButton>
              );
            })}
          </div>
        </Group>
      )}

      {mode === "satellite" && (
        <Group title={t("controls.compare")}>
          <div className="grid gap-1.5">
            {(Object.keys(COMPARES) as CompareId[]).map((id) => (
              <OptionButton
                key={id}
                selected={scene.compare === id}
                onClick={() => onCompare(scene.compare === id ? null : id)}
              >
                {COMPARES[id].name[locale]}
              </OptionButton>
            ))}
          </div>
        </Group>
      )}

      {mode === "ocean" && scene.seafloor && (
        <Group title={t("controls.exaggeration")}>
          <div className="flex gap-1.5">
            {EXAGGERATIONS.map((value) => (
              <OptionButton
                key={value}
                selected={scene.exaggeration === value}
                onClick={() => onScene({ exaggeration: value })}
                className="flex-1 justify-center tabular-nums"
              >
                ×{value}
              </OptionButton>
            ))}
          </div>
          <p className="text-meta leading-relaxed text-white/70">{t("controls.exaggerationNote")}</p>
        </Group>
      )}

      {mode === "dynamic" && (
        <>
          <Group title={t("controls.quakes")}>
            <div className="grid grid-cols-3 gap-1.5">
              <OptionButton
                selected={!scene.quakes}
                onClick={() => onScene({ quakes: null })}
                className="justify-center text-center"
              >
                {t("controls.hidden")}
              </OptionButton>
              <OptionButton
                selected={scene.quakes?.source === "live"}
                onClick={() =>
                  onScene({ quakes: { source: "live", window: "week", minMag: 2.5, from: 1960, to: 2025 } })
                }
                className="justify-center text-center"
              >
                {t("controls.recent")}
              </OptionButton>
              <OptionButton
                selected={scene.quakes?.source === "history"}
                onClick={() =>
                  onScene({ quakes: { source: "history", window: "week", minMag: 7, from: 1960, to: 2025 } })
                }
                className="justify-center text-center"
              >
                {t("controls.historic")}
              </OptionButton>
            </div>
            {scene.quakes && (
              <QuakeFilters filter={scene.quakes} onChange={(quakes) => onScene({ quakes })} shown={shownQuakes} />
            )}
          </Group>

          <Group title={t("controls.volcanoes")}>
            <div className="grid grid-cols-2 gap-1.5">
              <OptionButton selected={scene.volcanoes === "off"} onClick={() => onScene({ volcanoes: "off" })}>
                {t("controls.hidden")}
              </OptionButton>
              {VOLCANO_FILTERS.map((id) => (
                <OptionButton key={id} selected={scene.volcanoes === id} onClick={() => onScene({ volcanoes: id })}>
                  {t(`controls.volcanoFilter.${id}`)}
                </OptionButton>
              ))}
            </div>
            {scene.volcanoes !== "off" && (
              <p className="text-meta text-white/70" aria-live="polite">
                {t("controls.shownVolcanoes", { count: num(shownVolcanoes) })}
              </p>
            )}
          </Group>

          <ToggleRow checked={scene.plates} onChange={(plates) => onScene({ plates })}>
            {t("controls.plates")}
          </ToggleRow>

          <Group title={t("controls.region")}>
            <select
              aria-label={t("controls.region")}
              value={scene.region}
              onChange={(event) => onRegion(event.target.value as RegionId)}
              className="h-11 w-full rounded-xl border border-white/15 bg-stage-bar px-3 text-base text-white focus-visible:outline-2 focus-visible:outline-white/70 lg:h-9 lg:text-xs"
            >
              {(Object.keys(REGIONS) as RegionId[]).map((id) => (
                <option key={id} value={id}>
                  {REGIONS[id].name[locale]}
                </option>
              ))}
            </select>
          </Group>
        </>
      )}

      <ToggleRow checked={scene.borders} onChange={(borders) => onScene({ borders })}>
        {t("controls.borders")}
      </ToggleRow>
    </div>
  );
}

function QuakeFilters({
  filter,
  onChange,
  shown,
}: {
  filter: QuakeFilter;
  onChange: (filter: QuakeFilter) => void;
  shown: number;
}) {
  const t = useTranslations("earthExplorer.controls");
  const { num } = useEarthFormat();
  const live = filter.source === "live";
  const floor = live ? (FEED_FLOOR[filter.window] ?? 0) : 6;
  const top = live ? 7 : 9;
  return (
    <div className="space-y-2">
      {live ? (
        <div className="grid grid-cols-3 gap-1.5">
          {WINDOWS.map((id) => (
            <OptionButton
              key={id}
              selected={filter.window === id}
              onClick={() =>
                onChange({ ...filter, window: id, minMag: Math.max(FEED_FLOOR[id] ?? 0, id === "day" ? 0 : filter.minMag) })
              }
              className="justify-center text-center"
            >
              {t(`window.${id}`)}
            </OptionButton>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {(["from", "to"] as const).map((edge) => (
            <label key={edge} className="block text-meta text-white/70">
              {t(edge === "from" ? "fromYear" : "toYear")}
              <select
                value={filter[edge]}
                onChange={(event) => {
                  const year = Number(event.target.value);
                  onChange(
                    edge === "from"
                      ? { ...filter, from: year, to: Math.max(year, filter.to) }
                      : { ...filter, to: year, from: Math.min(year, filter.from) },
                  );
                }}
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-stage-bar px-2 text-base text-white tabular-nums focus-visible:outline-2 focus-visible:outline-white/70 lg:h-9 lg:text-xs"
              >
                {Array.from({ length: 126 }, (_, i) => 1900 + i).map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <label className="block text-xs text-white/85">
        <span className="flex justify-between">
          {t("minMagnitude")} <span className="tabular-nums">{num(filter.minMag, 1)}</span>
        </span>
        <Slider
          min={floor}
          max={top}
          step={0.5}
          value={filter.minMag}
          onChange={(event) => onChange({ ...filter, minMag: Number(event.target.value) })}
          className="w-full accent-stage-accent"
        />
      </label>
      <p className="text-meta leading-relaxed text-white/70" aria-live="polite">
        {t("shownQuakes", { count: num(shown) })}{" "}
        {live ? (floor > 0 ? t("feedFloor", { mag: num(floor, 1) }) : t("feedAll")) : t("historyFloor")}
      </p>
    </div>
  );
}
