import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { blendCoast, SEA_MASK_BOUNDS, SEA_MASK_URL, seaMaskWindow } from "./coast";
import { CESIUM_VERSION, type CesiumApi } from "./cesium-loader";
import { findCountry, parseQuakes, parseVolcanoes, type CountryShape } from "./datasets";
import { GIBS_MATRIX, gibsGrid, gibsTilesAround, gibsUrl, latestSettledDay, parseLatestDate } from "./gibs";
import { JOURNEYS, journeysAt, journeyThumb } from "./journeys";
import { anomalyColor, BASE_SOURCES, getLayer, LAYERS, type LayerId } from "./layers";
import { foldText, PLACES } from "./places";
import { REEF_BOUNDS, REEF_LEVELS, REEF_TILES, reefTileKey } from "./reefs";
import {
  clampDate,
  COMPARES,
  DEFAULT_SCENES,
  filterQuakes,
  filterVolcanoes,
  inRegion,
  MODE_LAYERS,
  MODES,
  plateMotion,
  shiftDate,
} from "./scene";
import { createTerrainProvider, decodeTerrarium, ElevationSource, mercatorPixel, terrainUrls } from "./terrain";
import { volcanoType } from "./volcano-names";

const ROOT = process.cwd();
const read = (file: string): unknown => JSON.parse(readFileSync(path.join(ROOT, file), "utf8"));
const data = (name: string) => read(`public/data/earth-explorer/${name}.json`);

const { countries } = data("countries") as { countries: CountryShape[] };
const quakes = parseQuakes(data("quakes"));
const volcanoes = parseVolcanoes(data("volcanoes"));

test("phiên bản Cesium khớp package.json", () => {
  const { dependencies } = read("package.json") as { dependencies: Record<string, string> };
  assert.equal(dependencies.cesium, CESIUM_VERSION);
});

test("không nơi nào import giá trị từ cesium — engine 6 MB sẽ lọt vào bundle", () => {
  for (const file of ["cesium-loader.ts", "gibs.ts", "terrain.ts"]) {
    const source = readFileSync(path.join(ROOT, "src/lib/earth-explorer", file), "utf8");
    assert.doesNotMatch(source, /import (?!type)[^;]*from "cesium"/, file);
  }
  const engine = readFileSync(path.join(ROOT, "src/components/earth-explorer/earth-engine.ts"), "utf8");
  assert.doesNotMatch(engine, /import (?!type)[^;]*from "cesium"/);
});

test("lưới GIBS: 288° ở cấp 0, số ô đúng bản kê của NASA", () => {
  assert.deepEqual(gibsGrid(0), { size: 288, x: 2, y: 1 });
  assert.deepEqual(gibsGrid(3), { size: 36, x: 10, y: 5 });
  assert.deepEqual(gibsGrid(8), { size: 1.125, x: 320, y: 160 });
  assert.match(gibsUrl("A", "500m", "png", "2020-01-01"), /\/A\/default\/2020-01-01\/500m\/\{z\}\/\{y\}\/\{x\}\.png$/);
});

test("ô tải trước là đúng ô chứa điểm đến, không tràn mép lưới", () => {
  assert.deepEqual(gibsTilesAround("{z}/{y}/{x}", 11, 107.12, 20.82, 0), ["11/491/2041"]);
  assert.equal(gibsTilesAround("{z}/{y}/{x}", 11, 107.12, 20.82, 0.14).length, 9);
  for (const url of gibsTilesAround("{z}/{y}/{x}", 3, 180, -90, 5)) {
    const [, y, x] = url.split("/").map(Number);
    assert.ok(x < gibsGrid(3).x && y < gibsGrid(3).y, url);
  }
});

test("ngày mới nhất lấy từ GIBS, dữ liệu lạ thì trả null chứ không đoán", () => {
  const xml = (domain: string) => `<x><Domain>${domain}</Domain></x>`;
  assert.equal(parseLatestDate(xml("2002-06-01/2024-01-02/P1D,2024-02-01/2024-03-05/P1D")), "2024-03-05");
  assert.equal(parseLatestDate(xml("2024-02-01")), "2024-02-01");
  assert.equal(parseLatestDate(xml("")), null);
  assert.equal(parseLatestDate("<html>"), null);
});

test("ảnh vệ tinh hằng ngày chỉ mở ngày đã chụp đủ vòng", () => {
  const { dates } = getLayer("trueColor");
  assert.ok(dates.type === "latest" && dates.settleHours);
  const day = (iso: string) => latestSettledDay(new Date(iso), dates.settleHours);
  assert.equal(day("2026-12-31T07:43:00Z"), "2026-12-30");
  // Sáng sớm UTC: dải cuối của hôm qua chưa lên, phải lùi thêm một ngày.
  assert.equal(day("2026-12-31T03:00:00Z"), "2026-12-29");
  assert.equal(latestSettledDay(new Date("2026-12-31T03:00:00Z")), "2026-12-31");
});

test("giải mã terrarium và phép chiếu Mercator", () => {
  assert.equal(decodeTerrarium(128, 0, 0), 0);
  assert.equal(decodeTerrarium(162, 144, 0), 8848);
  assert.equal(decodeTerrarium(85, 73, 0), -10935);
  assert.deepEqual(mercatorPixel(0, 0, 0).map(Math.round), [128, 128]);
  assert.ok(mercatorPixel(0, 90, 0)[1] >= 0);
});

test("địa hình báo có dữ liệu ở mọi ô, để Cesium không tải nối đuôi từng cấp", () => {
  class FakeProvider {
    errorEvent = { addEventListener() {} };
    getTileDataAvailable() {
      return undefined;
    }
  }
  const C = { GeographicTilingScheme: class {}, CustomHeightmapTerrainProvider: FakeProvider };
  const provider = createTerrainProvider(C as unknown as CesiumApi, new ElevationSource(), {
    seafloor: false,
    samples: 33,
  });
  assert.equal(provider.getTileDataAvailable(0, 0, 5), true);
});

test("ô địa hình đã chép thì lấy từ R2 trước, ngoài vùng chép thì thẳng S3", () => {
  const rects = [[8, 200, 205, 110, 115]];
  const inside = terrainUrls(8, 203, 112, rects);
  assert.match(inside[0], /terrain\/terrarium-v1\/8\/203\/112\.png$/);
  assert.match(inside[1], /amazonaws\.com/);
  assert.equal(inside.length, 2);
  for (const [z, x, y] of [[8, 206, 112], [9, 203, 112]]) {
    const urls = terrainUrls(z, x, y, rects);
    assert.equal(urls.length, 1);
    assert.match(urls[0], /amazonaws\.com/);
  }
});

test("mỗi lớp dữ liệu có đủ nhãn, giới hạn, nguồn và giấy phép ở hai ngôn ngữ", () => {
  for (const id of Object.keys(LAYERS) as LayerId[]) {
    const layer = getLayer(id);
    for (const text of [layer.name, layer.summary, layer.resolution, layer.limits, layer.source.licence]) {
      assert.ok(text.vi.trim() && text.en.trim(), id);
    }
    assert.match(layer.source.url, /^https:/, id);
    if (layer.gibs) assert.ok(layer.gibs.matrix in GIBS_MATRIX, id);
  }
  for (const source of BASE_SOURCES) assert.ok(source.licence.vi && source.licence.en, source.name);
});

test("mỗi chế độ có cảnh mặc định và lớp hợp lệ", () => {
  for (const mode of MODES) {
    const { layer } = DEFAULT_SCENES[mode];
    if (layer) assert.ok(MODE_LAYERS[mode]?.includes(layer), mode);
  }
});

test("thang dị thường: âm xanh, dương đỏ, bão hoà ở hai đầu", () => {
  const [r1, , b1] = anomalyColor(-3);
  const [r2, , b2] = anomalyColor(3);
  assert.ok(b1 > r1 && r2 > b2);
  assert.deepEqual(anomalyColor(99), anomalyColor(4));
});

test("địa điểm: mã duy nhất, toạ độ hợp lệ, có nguồn", () => {
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  for (const p of PLACES) {
    assert.ok(Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180, p.id);
    assert.ok(p.name.vi && p.name.en, p.id);
    assert.match(p.source.url, /^https:/, p.id);
  }
  assert.equal(foldText("Đỉnh Phan Xi Păng"), "dinh phan xi pang");
});

test("Hoàng Sa và Trường Sa thuộc Việt Nam trong dữ liệu ranh giới", () => {
  const owners = (west: number, east: number, south: number, north: number) => {
    const found: string[] = [];
    for (const country of countries) {
      for (const [lon, lat] of country.r) {
        if (lon > west && lon < east && lat > south && lat < north) found.push(country.id);
      }
    }
    return found;
  };
  const paracels = owners(111, 113, 15.5, 17.3);
  const spratlys = owners(111.5, 116, 7.5, 11.8);
  assert.ok(paracels.length >= 4 && spratlys.length >= 8, `${paracels.length}/${spratlys.length}`);
  assert.deepEqual([...new Set([...paracels, ...spratlys])], ["VNM"]);
  assert.equal(findCountry(countries, 105.85, 21.03)?.id, "VNM");
  assert.equal(findCountry(countries, -30, 0), null);
});

test("lọc động đất theo độ lớn, năm và vùng", () => {
  const filter = { source: "history", window: "week", minMag: 9, from: 2000, to: 2025 } as const;
  const big = filterQuakes(quakes, filter, "world");
  assert.ok(big.length > 0 && big.every((q) => q.mag >= 9 && q.time >= Date.UTC(2000, 0, 1)));
  const japan = filterQuakes(quakes, filter, "japan");
  assert.ok(japan.some((q) => new Date(q.time).getUTCFullYear() === 2011));
  assert.ok(japan.every((q) => inRegion("japan", q.lon, q.lat)));
});

test("lọc núi lửa: tập hẹp dần theo mốc phun", () => {
  const count = (f: "all" | "since1900" | "since1964") => filterVolcanoes(volcanoes, f, "world").length;
  assert.equal(count("all"), volcanoes.length);
  assert.ok(count("all") > count("since1900") && count("since1900") > count("since1964"));
  assert.ok(count("since1964") > 100);
});

test("mọi kiểu núi lửa trong danh mục NOAA có tên tiếng Việt", () => {
  const missing = [...new Set(volcanoes.map((v) => v.type))].filter((type) => !volcanoType(type, "vi"));
  assert.deepEqual(missing, []);
});

test("chiều chuyển động của mảng theo mã PB2002", () => {
  assert.equal(plateMotion("SUB"), "together");
  assert.equal(plateMotion("OSR"), "apart");
  assert.equal(plateMotion("OTF"), "slide");
});

test("phép tính ngày không trôi múi giờ", () => {
  assert.equal(shiftDate("2024-03-01", "day", -1), "2024-02-29");
  assert.equal(clampDate("2030-01-01", "2000-01-01", "2024-05-05"), "2024-05-05");
});

/* ------------------------------------------------- hành trình: lời khớp số */

const step = (journey: string, index: number) => {
  const found = JOURNEYS.find((j) => j.id === journey)?.steps[index];
  assert.ok(found, `${journey}/${index}`);
  return found;
};

test("hành trình: đủ lời hai ngôn ngữ, nguồn, địa điểm và đáp án hợp lệ", () => {
  const ids = new Set(PLACES.map((p) => p.id));
  assert.equal(new Set(JOURNEYS.map((j) => j.id)).size, JOURNEYS.length);
  for (const journey of JOURNEYS) {
    assert.ok(journey.steps.some((s) => s.check), journey.id);
    for (const s of journey.steps) {
      assert.ok(s.title.vi && s.title.en && s.body.vi && s.body.en, journey.id);
      assert.ok(s.sources.length > 0, s.title.en);
      assert.ok(Math.abs(s.view.lat) <= 90 && Math.abs(s.view.lon) <= 180, s.title.en);
      if (s.scene.compare) assert.ok(COMPARES[s.scene.compare], s.title.en);
      for (const id of s.scene.places ?? []) assert.ok(ids.has(id), id);
      if (s.scene.layer) assert.ok(getLayer(s.scene.layer), s.title.en);
      if (s.check) assert.ok(s.check.options[s.check.answer], s.title.en);
    }
  }
});

/** Tỉ lệ điểm cách một đới hút chìm (PB2002, mã SUB) dưới 400 km. */
function nearSubduction(points: { lon: number; lat: number }[]): number {
  const { lines } = data("plates") as { lines: { c: string; p: number[] }[] };
  const vec = (lon: number, lat: number) => {
    const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
    return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  };
  const trench: number[][] = [];
  for (const { c, p } of lines) {
    if (c !== "SUB") continue;
    for (let i = 2; i < p.length; i += 2) {
      const dx = ((p[i] - p[i - 2] + 540) % 360) - 180;
      const dy = p[i + 1] - p[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.25));
      for (let k = 0; k <= n; k++) trench.push(vec(p[i - 2] + (dx * k) / n, p[i - 1] + (dy * k) / n));
    }
  }
  const limit = Math.cos(400 / 6371);
  const near = points.filter(({ lon, lat }) => {
    const [x, y, z] = vec(lon, lat);
    return trench.some((t) => t[0] * x + t[1] * y + t[2] * z >= limit);
  });
  return near.length / points.length;
}

test("Vành đai lửa: 521 trận, 78%, 1.612 núi lửa, 67% tính lại từ dữ liệu gốc", () => {
  const strong = quakes.filter((q) => q.mag >= 7.5);
  assert.equal(strong.length, 521);
  assert.equal(Math.round(nearSubduction(strong) * 100), 78);
  assert.equal(volcanoes.length, 1612);
  assert.equal(Math.round(nearSubduction(volcanoes) * 100), 67);
  const text = JSON.stringify(JOURNEYS.find((j) => j.id === "ringOfFire"));
  for (const quote of ["521", "78%", "1.612", "1,612", "67%"]) assert.ok(text.includes(quote), quote);
});

test("Khí hậu: +1,02 toàn cầu và +2,59 Bắc Cực tính lại từ GISTEMP đóng gói", async () => {
  const { default: sharp } = await import("sharp");
  const meta = data("gistemp-meta") as {
    first: number; cols: number; gridWidth: number; gridHeight: number; step: number; zero: number; missing: number;
  };
  const { data: px, info } = await sharp(path.join(ROOT, "public/data/earth-explorer/gistemp-annual.png"))
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = (minLat: number) => {
    let total = 0;
    for (let year = 2016; year <= 2025; year++) {
      const n = year - meta.first;
      const x0 = (n % meta.cols) * meta.gridWidth;
      const y0 = Math.floor(n / meta.cols) * meta.gridHeight;
      let sum = 0;
      let weight = 0;
      for (let row = 0; row < meta.gridHeight; row++) {
        const lat = 90 - ((row + 0.5) * 180) / meta.gridHeight;
        if (lat < minLat) continue;
        const w = Math.cos((lat * Math.PI) / 180);
        for (let column = 0; column < meta.gridWidth; column++) {
          const code = px[((y0 + row) * info.width + x0 + column) * info.channels];
          if (code === meta.missing) continue;
          sum += (code - meta.zero) * meta.step * w;
          weight += w;
        }
      }
      total += sum / weight;
    }
    return total / 10;
  };
  assert.ok(Math.abs(mean(-90) - 1.02) < 0.02, String(mean(-90)));
  assert.ok(Math.abs(mean(64) - 2.59) < 0.05, String(mean(64)));
  assert.ok(step("climate", 3).body.vi.includes("1,02 °C"));
  assert.ok(step("climate", 4).body.vi.includes("2,59 °C"));
});

test("ảnh thẻ và dữ liệu đóng gói có mặt", () => {
  assert.ok(existsSync(path.join(ROOT, "public/explore/earth-explorer-v1.jpg")));
  for (const file of ["plates.json", "volcanoes.json", "quakes.json", "countries.json", "stars.json", "gistemp-annual.png"]) {
    assert.ok(existsSync(path.join(ROOT, "public/data/earth-explorer", file)), file);
  }
});

test("mỗi ô rạn trong bản kê có tệp, và các đảo chính đều có ô ở cấp nét nhất", () => {
  for (const key of REEF_TILES) {
    assert.ok(existsSync(path.join(ROOT, `public/data/earth-explorer/reefs/${key}.webp`)), key);
  }
  const size = 288 / 2 ** REEF_LEVELS.max;
  const [west, south, east, north] = REEF_BOUNDS;
  const islands: [string, number, number][] = [
    ["Phú Lâm", 112.335, 16.835],
    ["Hoàng Sa", 111.607, 16.534],
    ["Tri Tôn", 111.2, 15.784],
    ["Linh Côn", 112.73, 16.667],
    ["Trường Sa", 111.92, 8.645],
    ["Song Tử Tây", 114.331, 11.429],
    ["Nam Yết", 114.367, 10.18],
    ["Sinh Tồn", 114.329, 9.885],
    ["Côn Đảo", 106.6, 8.69],
    ["Lý Sơn", 109.12, 15.38],
  ];
  for (const [name, lon, lat] of islands) {
    assert.ok(lon > west && lon < east && lat > south && lat < north, name);
    const key = reefTileKey(REEF_LEVELS.max, Math.floor((lon + 180) / size), Math.floor((90 - lat) / size));
    assert.ok(REEF_TILES.has(key), `${name}: thiếu ô ${key}`);
  }
});

test("mặt nạ biển đặt đúng chỗ trong ô, bỏ qua ô ngoài Biển Đông", () => {
  const [maskFile, version] = SEA_MASK_URL.split("?v=");
  const digest = createHash("sha256").update(readFileSync(path.join(ROOT, `public${maskFile}`))).digest("hex");
  assert.equal(version, digest.slice(0, 8), "đổi sea-mask.webp thì đổi v trong SEA_MASK_URL");
  const [west, south, east, north] = SEA_MASK_BOUNDS;
  const script = readFileSync(path.join(ROOT, "scripts/earth/build_sea_mask.py"), "utf8");
  assert.deepEqual(/^BOUNDS = \((.+)\)$/m.exec(script)?.[1].split(",").map(Number), [west, south, east, north]);

  const mask = { width: (east - west) * 50, height: (north - south) * 50 };
  assert.equal(seaMaskWindow({ west: 0, east: 9, south: 0, north: 9 }, mask, 512), null);
  // Ô nằm trọn trong khung: phủ kín ô.
  assert.deepEqual(seaMaskWindow({ west: 110, east: 112, south: 10, north: 12 }, mask, 512), {
    from: [(110 - west) * 50, (north - 12) * 50, 100, 100],
    to: [0, 0, 512, 512],
  });
  // Ô vắt qua góc tây bắc: chỉ góc đông nam của ô bị phủ.
  assert.deepEqual(seaMaskWindow({ west: west - 1, east: west + 1, south: north - 1, north: north + 1 }, mask, 512), {
    from: [0, 0, 50, 50],
    to: [256, 256, 256, 256],
  });
});

test("ghép bờ biển: nước tối về màu nền, đất và bóng núi giữ nguyên", () => {
  // Màu đo từ ô Landsat thật: nước sâu, rừng, cát, nước phù sa, mảng thiếu ảnh ngoài khơi, bóng núi.
  const samples: [number, number, number, number][] = [
    [3, 18, 40, 0],
    [2, 25, 16, 0],
    [190, 170, 140, 0],
    [110, 125, 115, 0],
    [2, 2, 2, 60],
    [2, 2, 2, 0],
  ];
  const run = (tile: { west: number; south: number; east: number; north: number }) => {
    const pixels = new Uint8ClampedArray(36 * 4);
    const hidden = new Uint8ClampedArray(36 * 4);
    samples.forEach(([r, g, b, cover], i) => {
      pixels.set([r, g, b, 255], i * 4);
      hidden[i * 4 + 3] = cover;
    });
    blendCoast(pixels, hidden, 6, tile);
    return samples.map((_, i) => [...pixels.slice(i * 4, i * 4 + 4)]);
  };
  const [deep, forest, sand, silt, gap, shadow] = run({ west: 108, east: 109, south: 15, north: 16 });
  assert.deepEqual(deep, [26, 71, 128, 255]);
  assert.deepEqual(forest, [2, 25, 16, 255]);
  assert.deepEqual(sand, [190, 170, 140, 255]);
  assert.deepEqual(silt, [110, 125, 115, 255]);
  assert.deepEqual(gap, [26, 71, 128, 195]);
  assert.deepEqual(shadow, [2, 2, 2, 255]);
  // Ngoài khung thì không đổi màu, để ô kề ngoài khung không lệch.
  assert.deepEqual(run({ west: 97, east: 98, south: 15, north: 16 })[0], [3, 18, 40, 255]);
});

test("hành trình: thẻ nào cũng có ảnh, địa điểm dẫn tới đúng chặng nói về nó", () => {
  for (const { id } of JOURNEYS) assert.ok(existsSync(path.join(ROOT, `public${journeyThumb(id)}`)), id);
  const visits = journeysAt("hoang-sa").map(({ journey, step }) => [journey.id, journey.steps[step].title.vi]);
  assert.deepEqual(visits, [
    ["vietnam", "Hoàng Sa, Trường Sa giữa Biển Đông"],
    ["islands", "Hoàng Sa, vòng san hô giữa biển sâu"],
  ]);
  assert.deepEqual(journeysAt("khong-co"), []);
});
