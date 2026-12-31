"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  fetchLiveQuakes,
  loadCountries,
  loadGistemp,
  loadHistoricQuakes,
  loadPlates,
  loadVolcanoes,
  type CountryShape,
  type Gistemp,
  type Quake,
  type Volcano,
} from "@/lib/earth-explorer/datasets";
import { fetchLatestDate } from "@/lib/earth-explorer/gibs";
import { anomalyColor, getLayer, type LayerId } from "@/lib/earth-explorer/layers";
import { gistempValue } from "@/lib/earth-explorer/datasets";
import {
  CATEGORY_TONES,
  getPlace,
  PLACES,
  type Place,
} from "@/lib/earth-explorer/places";
import {
  COMPARES,
  filterQuakes,
  filterVolcanoes,
  PALE_LAYERS,
  plateColor,
  quakeColor,
  quakeSize,
  SEAFLOOR_MAX_DEPTH,
  SEAFLOOR_RAMP,
  VOLCANO_COLOR,
  type Scene,
} from "@/lib/earth-explorer/scene";
import type { Locale } from "@/i18n/routing";
import type { EarthEngine, EngineMarker, OverlaySpec } from "./earth-engine";

export type Loaded<T> = { data: T | null; error: boolean; retry: () => void };

/** Chỉ tải khi cần; đổi `key` là huỷ lượt cũ và tải lượt mới. */
function useLoaded<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, refreshMs?: number): Loaded<T> {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: boolean }>({
    key: null,
    data: null,
    error: false,
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const run = () =>
      load(controller.signal).then(
        (data) => !controller.signal.aborted && setState({ key, data, error: false }),
        () =>
          !controller.signal.aborted &&
          // Lượt làm mới hỏng thì giữ số liệu đang có, đừng xoá màn hình.
          setState((prev) => ({ key, data: prev.key === key ? prev.data : null, error: true })),
      );
    void run();
    const timer = refreshMs
      ? window.setInterval(() => !document.hidden && void run(), refreshMs)
      : undefined;
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
    // `load` là hàm khai tại chỗ; `key` đã mang mọi tham số của nó.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, refreshMs]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const fresh = key !== null && state.key === key;
  return { data: fresh ? state.data : null, error: fresh && state.error, retry };
}

/** Lưới 180 × 90 của một năm thành ảnh; ô không có số liệu để trong suốt. */
function paintGistemp(g: Gistemp, year: number): HTMLCanvasElement {
  const { gridWidth: width, gridHeight: height } = g.meta;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;
  const image = context.createImageData(width, height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const value = gistempValue(g, year, column, row);
      if (value === null) continue;
      const [r, gg, b] = anomalyColor(value);
      image.data.set([r, gg, b, 255], (row * width + column) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export type LayerView = {
  id: LayerId;
  /** Ngày đang hiện; null khi còn chờ hoặc không hỏi được. */
  date: string | null;
  latest: string | null;
  /** Hỏi GIBS ngày mới nhất không được. */
  dateError: boolean;
  retryDate: () => void;
};

export type SceneData = {
  layer: LayerView | null;
  quakes: Quake[];
  quakesTotal: number;
  quakeFeed: Loaded<{ generated: number; quakes: Quake[] }>;
  volcanoes: Volcano[];
  gistemp: Loaded<Gistemp>;
  countries: Loaded<CountryShape[]>;
  failed: Loaded<unknown>[];
};

const LIVE_REFRESH_MS = 5 * 60_000;
const NO_QUAKES: Quake[] = [];

export function useSceneData(scene: Scene, needCountries: boolean): SceneData {
  const layer = scene.layer && !scene.compare ? getLayer(scene.layer) : null;

  const latest = useLoaded(
    layer?.dates.type === "latest" ? layer.id : null,
    async (signal) => {
      const { gibs, dates } = getLayer(layer!.id as LayerId);
      const settleHours = dates.type === "latest" ? dates.settleHours : undefined;
      const date = await fetchLatestDate(gibs!.layer, gibs!.matrix, settleHours, signal);
      if (!date) throw new Error("GIBS date");
      return date;
    },
  );
  const live = scene.quakes?.source === "live" ? scene.quakes.window : null;
  const quakeFeed = useLoaded(
    scene.quakes ? (live ? `live:${live}` : "history") : null,
    async (signal) =>
      live ? fetchLiveQuakes(live, signal) : { generated: 0, quakes: await loadHistoricQuakes() },
    live ? LIVE_REFRESH_MS : undefined,
  );
  const volcanoData = useLoaded(scene.volcanoes === "off" ? null : "volcanoes", loadVolcanoes);
  const gistemp = useLoaded(scene.layer === "gistemp" ? "gistemp" : null, loadGistemp);
  const countries = useLoaded(scene.borders || needCountries ? "countries" : null, loadCountries);

  const quakes = useMemo(
    () =>
      scene.quakes && quakeFeed.data
        ? filterQuakes(quakeFeed.data.quakes, scene.quakes, scene.region)
        : NO_QUAKES,
    [scene.quakes, scene.region, quakeFeed.data],
  );
  const volcanoes = useMemo(
    () => filterVolcanoes(volcanoData.data ?? [], scene.volcanoes, scene.region),
    [volcanoData.data, scene.volcanoes, scene.region],
  );

  let view: LayerView | null = null;
  if (layer) {
    const { dates } = layer;
    view = {
      id: layer.id as LayerId,
      latest: latest.data,
      dateError: latest.error,
      retryDate: latest.retry,
      date:
        dates.type === "latest"
          ? (scene.date ?? latest.data)
          : dates.type === "years"
            ? `${scene.year ?? dates.to}${dates.day}`
            : dates.type === "fixed"
              ? dates.date
              : null,
    };
  }

  return {
    layer: view,
    quakes,
    quakesTotal: quakeFeed.data?.quakes.length ?? 0,
    quakeFeed,
    volcanoes,
    gistemp,
    countries,
    failed: [quakeFeed, volcanoData, gistemp, countries].filter((x) => x.error),
  };
}

/** Khoảng cách camera xa nhất mà nhãn hạng này còn hiện, mét. */
const RANK_DISTANCE = [0, Infinity, 2.7e7, 1.5e7, 7.5e6, 4.5e6];

const toMarker = (place: Place, locale: Locale, always: boolean): EngineMarker => ({
  id: place.id,
  label: place.name[locale],
  lon: place.lon,
  lat: place.lat,
  height: place.height,
  rank: place.rank,
  tone: CATEGORY_TONES[place.category],
  maxDistance: always ? undefined : RANK_DISTANCE[place.rank],
});

/** Đẩy cảnh (dữ liệu thuần) sang engine — mỗi effect lo đúng một thứ. */
export function useApplyScene(
  engine: EarthEngine | null,
  scene: Scene,
  data: SceneData,
  locale: Locale,
  selectedPlace: string | null,
  selectedCountry: CountryShape | null,
  split: number,
) {
  const layerId = data.layer?.id ?? null;
  const layerDate = data.layer?.date ?? null;
  const grid = data.gistemp.data;
  const { compare } = scene;

  useEffect(() => {
    if (!engine) return;
    let specs: OverlaySpec[] = [];
    if (compare) {
      const { before, after } = COMPARES[compare];
      specs = [before, after].map((side) => ({ type: "gibs", key: `${side.layer}@${side.date}`, ...side }));
    } else if (layerId === "gistemp") {
      if (!grid || !layerDate) return;
      specs = [{ type: "image", key: `gistemp@${layerDate}`, canvas: paintGistemp(grid, Number(layerDate)) }];
    } else if (layerId && layerDate) {
      const { gibs } = getLayer(layerId);
      if (gibs) {
        specs = [
          { type: "gibs", key: `${gibs.layer}@${layerDate}`, ...gibs, date: layerDate, blackIsEmpty: layerId === "landsat" },
        ];
      }
    }
    engine.setOverlays(specs);
  }, [engine, compare, layerId, layerDate, grid]);

  const dataView = Boolean(scene.layer || compare || scene.seafloor);
  useEffect(() => {
    engine?.setDataView(dataView);
    engine?.setLighting(scene.lighting && !dataView);
  }, [engine, dataView, scene.lighting]);

  useEffect(() => engine?.setSplit(split), [engine, split, compare]);

  useEffect(() => {
    engine?.setSeafloor(scene.seafloor, SEAFLOOR_RAMP, SEAFLOOR_MAX_DEPTH);
    engine?.setExaggeration(scene.exaggeration);
  }, [engine, scene.seafloor, scene.exaggeration]);

  useEffect(() => {
    if (!engine) return;
    if (!scene.plates) {
      engine.setPlates([], plateColor);
      return;
    }
    let stale = false;
    loadPlates().then(
      (lines) => !stale && engine.setPlates(lines, plateColor),
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [engine, scene.plates]);

  useEffect(() => {
    if (!engine) return;
    engine.setPoints([
      ...data.volcanoes.map((v) => ({ id: v.id, lon: v.lon, lat: v.lat, size: 7, color: VOLCANO_COLOR })),
      // Trận lớn vẽ trước để không che các trận nhỏ quanh nó.
      ...[...data.quakes]
        .sort((a, b) => b.mag - a.mag)
        .map((q) => ({ id: q.id, lon: q.lon, lat: q.lat, size: quakeSize(q.mag), color: quakeColor(q.depth) })),
    ]);
  }, [engine, data.quakes, data.volcanoes]);

  const countries = data.countries.data;
  const darkLines = PALE_LAYERS.some((id) => id === scene.layer);
  useEffect(() => {
    if (engine && (countries || !scene.borders)) engine.setBorders(scene.borders ? countries : null, darkLines);
  }, [engine, scene.borders, countries, darkLines]);

  useEffect(() => engine?.highlight(selectedCountry), [engine, selectedCountry]);

  useEffect(() => {
    if (!engine) return;
    const only = scene.places;
    const shown = only
      ? PLACES.filter((p) => only.includes(p.id))
      : PLACES.filter((p) => scene.categories.includes(p.category));
    const picked = getPlace(selectedPlace);
    if (picked && !shown.includes(picked)) shown.push(picked);
    engine.setMarkers(
      shown.map((p) => toMarker(p, locale, Boolean(only) || p.id === selectedPlace)),
      selectedPlace,
    );
  }, [engine, scene.places, scene.categories, selectedPlace, locale]);
}

