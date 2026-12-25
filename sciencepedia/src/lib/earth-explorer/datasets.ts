/**
 * Tải và giải nén các tệp đóng gói ở `public/data/earth-explorer/` (sinh bởi
 * `scripts/earth/build_data.py`) và nguồn động đất trực tiếp của USGS.
 */
const BASE = "/data/earth-explorer";

export type PlateLine = { b: string; c: string; p: number[] };
export type CountryShape = {
  id: string;
  vi: string;
  en: string;
  cont: string;
  sub: string;
  pop: number | null;
  popYear: number | null;
  x: number;
  y: number;
  r: number[][];
};
export type Volcano = {
  id: string;
  name: string;
  country: string;
  lon: number;
  lat: number;
  elevation: number | null;
  type: string;
  status: string;
  timeErupt: string;
};
export type Quake = {
  id: string;
  lon: number;
  lat: number;
  depth: number | null;
  mag: number;
  /** ms từ 1970. Trận lịch sử chỉ giữ tới ngày. */
  time: number;
  place: string;
  /** Mã sự kiện USGS, có thì dẫn được tới trang gốc. */
  usgs?: string;
};

const cache = new Map<string, Promise<unknown>>();

function load<T>(name: string, parse: (raw: unknown) => T): Promise<T> {
  let hit = cache.get(name) as Promise<T> | undefined;
  if (!hit) {
    hit = fetch(`${BASE}/${name}`)
      .then((r) => {
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        return r.json();
      })
      .then(parse);
    hit.catch(() => cache.delete(name));
    cache.set(name, hit);
  }
  return hit;
}

export const loadPlates = () =>
  load("plates.json", (raw) => (raw as { lines: PlateLine[] }).lines);

/** Xích kinh, xích vĩ (độ, J2000), cấp sao — nối đuôi nhau. */
export const loadStars = () => load("stars.json", (raw) => raw as number[]);

export const loadCountries = () =>
  load("countries.json", (raw) => (raw as { countries: CountryShape[] }).countries);

type VolcanoRow = [string, string, number, number, number | null, string, string, string];
export const parseVolcanoes = (raw: unknown): Volcano[] =>
  (raw as { rows: VolcanoRow[] }).rows.map((r, i) => ({
    id: `v:${i}`,
    name: r[0],
    country: r[1],
    lon: r[2],
    lat: r[3],
    elevation: r[4],
    type: r[5],
    status: r[6],
    timeErupt: r[7],
  }));
export const loadVolcanoes = () => load("volcanoes.json", parseVolcanoes);

type QuakeRow = [number, number, number | null, number, number, string?, string?];
export const parseQuakes = (raw: unknown): Quake[] =>
  (raw as { rows: QuakeRow[] }).rows.map((r, i) => ({
    id: `q:${i}`,
    lon: r[0],
    lat: r[1],
    depth: r[2],
    mag: r[3],
    time: r[4] * 86_400_000,
    place: r[5] ?? "",
    usgs: r[6],
  }));
export const loadHistoricQuakes = () => load("quakes.json", parseQuakes);

/* ------------------------------------------------- USGS trực tiếp */

export type FeedWindow = "day" | "week" | "month";
const FEEDS: Record<FeedWindow, string> = {
  day: "all_day",
  week: "2.5_week",
  month: "4.5_month",
};
/** Độ lớn nhỏ nhất mà mỗi luồng của USGS chứa — phải nói ra ở giao diện. */
export const FEED_FLOOR: Record<FeedWindow, number | null> = {
  day: null,
  week: 2.5,
  month: 4.5,
};

type UsgsFeed = {
  metadata: { generated: number };
  features: {
    id: string;
    geometry: { coordinates: [number, number, number | null] } | null;
    properties: { mag: number | null; time: number; place: string | null; type?: string };
  }[];
};

export function parseFeed(raw: UsgsFeed): { generated: number; quakes: Quake[] } {
  return {
    generated: raw.metadata.generated,
    quakes: raw.features.flatMap((f) => {
      const { mag, time, place, type } = f.properties;
      // Luồng có cả nổ mìn mỏ đá, băng nứt: không phải động đất thì bỏ.
      if (!f.geometry || mag === null || (type && type !== "earthquake")) return [];
      const [lon, lat, depth] = f.geometry.coordinates;
      return [{ id: `l:${f.id}`, lon, lat, depth, mag, time, place: place ?? "", usgs: f.id }];
    }),
  };
}

export async function fetchLiveQuakes(window: FeedWindow, signal?: AbortSignal) {
  const response = await fetch(
    `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${FEEDS[window]}.geojson`,
    { signal },
  );
  if (!response.ok) throw new Error(`USGS ${response.status}`);
  return parseFeed((await response.json()) as UsgsFeed);
}

/* ------------------------------------------------- GISTEMP */

export type GistempMeta = {
  first: number;
  last: number;
  cols: number;
  gridWidth: number;
  gridHeight: number;
  step: number;
  zero: number;
  missing: number;
  coverage: number[];
  globalMean: number[];
  decade: { from: number; to: number; global: number; arctic: number; tropics: number };
};
export type Gistemp = { meta: GistempMeta; pixels: Uint8Array; width: number };

let gistemp: Promise<Gistemp> | null = null;

export function loadGistemp(): Promise<Gistemp> {
  gistemp ??= (async () => {
    const [meta, blob] = await Promise.all([
      load("gistemp-meta.json", (raw) => raw as GistempMeta),
      fetch(`${BASE}/gistemp-annual.png`).then((r) => {
        if (!r.ok) throw new Error(`gistemp ${r.status}`);
        return r.blob();
      }),
    ]);
    const bitmap = await createImageBitmap(blob, {
      colorSpaceConversion: "none",
      premultiplyAlpha: "none",
    });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("2d context");
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < pixels.length; i++) pixels[i] = data[i * 4];
    return { meta, pixels, width: canvas.width };
  })().catch((error: unknown) => {
    gistemp = null;
    throw error;
  });
  return gistemp;
}

/** °C so với 1951–1980 tại một ô; null = không có số liệu. */
export function gistempValue(g: Gistemp, year: number, column: number, row: number): number | null {
  const { meta } = g;
  const index = year - meta.first;
  const x = (index % meta.cols) * meta.gridWidth + column;
  const y = Math.floor(index / meta.cols) * meta.gridHeight + row;
  const code = g.pixels[y * g.width + x];
  return code === meta.missing ? null : (code - meta.zero) * meta.step;
}

export function gistempAt(g: Gistemp, year: number, lon: number, lat: number): number | null {
  const { gridWidth: w, gridHeight: h } = g.meta;
  const column = Math.min(w - 1, Math.max(0, Math.floor(((lon + 180) / 360) * w)));
  const row = Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h)));
  return gistempValue(g, year, column, row);
}

/* ------------------------------------------------- hình học */

/** Tia chẵn–lẻ trên các vòng phẳng [lon, lat, lon, lat…]. */
export function findCountry(countries: CountryShape[], lon: number, lat: number): CountryShape | null {
  const inside = (ring: number[]) => {
    let odd = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      if (
        ring[i + 1] > lat !== ring[j + 1] > lat &&
        lon < ((ring[j] - ring[i]) * (lat - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]
      ) {
        odd = !odd;
      }
    }
    return odd;
  };
  // Nước nhỏ nằm trọn trong nước lớn (Lesotho, Vatican): vòng ít điểm hơn thắng.
  return (
    countries
      .filter((c) => c.r.some(inside))
      .sort((a, b) => a.r.reduce((n, r) => n + r.length, 0) - b.r.reduce((n, r) => n + r.length, 0))[0] ?? null
  );
}
