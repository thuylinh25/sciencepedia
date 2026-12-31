import type { GibsMatrix } from "./gibs";
import legendsJson from "./legends.generated.json";

/**
 * Sổ lớp dữ liệu của /earth-explorer — MỘT nguồn cho sáu chế độ. Mỗi lớp bắt
 * buộc khai nguồn, đơn vị, loại dữ liệu và giới hạn: bảng thông tin dựng từ
 * đây, nên không thể bật một lớp mà quên nói nó là gì.
 */

export type Text = { vi: string; en: string };

/**
 * Bản chất của số liệu. MERRA-2 là TÁI PHÂN TÍCH (mô hình đồng hoá quan trắc),
 * GHRSST L4 là PHÂN TÍCH đã lấp khoảng mây — gọi chung là "quan trắc" thì sai.
 */
export type DataKind = "observed" | "historical" | "analysis" | "model" | "illustration";

export type Legend =
  | { unit: string; colors: string[]; ticks: number[] }
  | { unit: string; classes: [string, string][] };

const LEGENDS = legendsJson as unknown as Record<string, Legend>;

export type LayerDates =
  | { type: "static"; label: Text }
  /** Hỏi GIBS ngày mới nhất, cho lùi về `min`. */
  | {
      type: "latest";
      min: string;
      step: "day" | "month";
      /**
       * Số giờ kể từ 0 giờ UTC của một ngày tới khi ảnh ngày đó phủ kín Trái
       * Đất. Chỉ khai ở lớp mà GIBS đăng dần từng dải trong ngày.
       */
      settleHours?: number;
    }
  | { type: "fixed"; date: string }
  /** Kéo thanh thời gian theo năm; `day` ghép vào sau năm. */
  | { type: "years"; from: number; to: number; day: string };

export type LayerSource = {
  name: string;
  publisher: string;
  url: string;
  licence: Text;
};

export type EarthLayer = {
  id: string;
  name: Text;
  summary: Text;
  kind: DataKind;
  /** Lớp ô ảnh của GIBS; vắng ở lớp dựng từ tệp đóng gói. */
  gibs?: { layer: string; matrix: GibsMatrix; format: "png" | "jpeg" };
  dates: LayerDates;
  resolution: Text;
  limits: Text;
  legend?: Legend;
  source: LayerSource;
};

const NASA_OPEN: Text = {
  vi: "Dữ liệu mở của NASA — dùng tự do, đề nghị ghi công",
  en: "NASA open data — free to use, acknowledgement requested",
};

const gibs = (name: string, publisher: string, url: string): LayerSource => ({
  name,
  publisher,
  url,
  licence: NASA_OPEN,
});

export const LAYERS = {
  gistemp: {
    id: "gistemp",
    name: { vi: "Dị thường nhiệt độ bề mặt", en: "Surface temperature anomaly" },
    summary: {
      vi: "Mỗi năm ấm hơn hay lạnh hơn bao nhiêu so với trung bình 1951–1980 tại từng ô 2° × 2°.",
      en: "How much warmer or colder each year was than the 1951–1980 average, in 2° × 2° cells.",
    },
    kind: "historical",
    dates: { type: "years", from: 1880, to: 2025, day: "" },
    resolution: { vi: "Ô 2° × 2°, trung bình năm", en: "2° × 2° cells, annual mean" },
    limits: {
      vi: "Ước tính từ trạm đo và tàu, phao biển, làm trơn trong bán kính 1.200 km. Thế kỷ 19 có rất ít trạm; ô thiếu quá ba tháng số liệu được để trống, không lấp. Màu bão hoà ở ±4 °C.",
      en: "Estimated from stations, ships and buoys, smoothed over a 1,200 km radius. Nineteenth-century coverage is sparse; cells missing more than three months are left blank, never filled. Colours saturate at ±4 °C.",
    },
    legend: {
      unit: "°C",
      colors: ["#2b4fa2", "#5b8fd0", "#a9cdea", "#f4f4f2", "#f7c59a", "#e2703a", "#a3161f"],
      ticks: [-4, -2, 0, 2, 4],
    },
    source: {
      name: "GISTEMP v4 (GHCNv4 + ERSSTv5)",
      publisher: "NASA Goddard Institute for Space Studies",
      url: "https://data.giss.nasa.gov/gistemp/",
      licence: NASA_OPEN,
    },
  },
  airTemperature: {
    id: "airTemperature",
    name: { vi: "Nhiệt độ không khí (2 m)", en: "Air temperature (2 m)" },
    summary: {
      vi: "Nhiệt độ trung bình tháng ở độ cao 2 mét, trên cả đất liền lẫn biển.",
      en: "Monthly mean temperature two metres above the surface, over land and sea.",
    },
    kind: "model",
    gibs: { layer: "MERRA2_2m_Air_Temperature_Monthly", matrix: "2km", format: "png" },
    dates: { type: "latest", min: "1980-01-01", step: "month" },
    resolution: { vi: "≈ 50 km, trung bình tháng", en: "≈ 50 km, monthly mean" },
    limits: {
      vi: "Tái phân tích: mô hình khí quyển được hiệu chỉnh bằng quan trắc, không phải số đo trực tiếp tại từng điểm.",
      en: "Reanalysis: an atmospheric model constrained by observations, not a direct measurement at each point.",
    },
    legend: LEGENDS.airTemperature,
    source: gibs("MERRA-2", "NASA GMAO · GES DISC", "https://gmao.gsfc.nasa.gov/reanalysis/MERRA-2/"),
  },
  sst: {
    id: "sst",
    name: { vi: "Nhiệt độ mặt biển", en: "Sea surface temperature" },
    summary: {
      vi: "Nước mặt ấm nhất nằm quanh xích đạo; dòng Gulf Stream và Kuroshio hiện thành những dải ấm toả lên phía bắc.",
      en: "The warmest surface water rings the equator; the Gulf Stream and Kuroshio show up as warm tongues reaching north.",
    },
    kind: "analysis",
    gibs: { layer: "GHRSST_L4_MUR25_Sea_Surface_Temperature", matrix: "2km", format: "png" },
    dates: { type: "latest", min: "2002-09-01", step: "day" },
    resolution: { vi: "0,25°, hằng ngày", en: "0.25°, daily" },
    limits: {
      vi: "Phân tích ghép nhiều vệ tinh và phao; chỗ mây che được nội suy.",
      en: "An analysis blending several satellites and buoys; cloud-covered areas are interpolated.",
    },
    legend: LEGENDS.sst,
    source: gibs("GHRSST Level 4 MUR 0.25°", "NASA JPL · PO.DAAC", "https://podaac.jpl.nasa.gov/dataset/MUR25-JPL-L4-GLOB-v04.2"),
  },
  sstAnomaly: {
    id: "sstAnomaly",
    name: { vi: "Dị thường nhiệt độ mặt biển", en: "Sea surface temperature anomaly" },
    summary: {
      vi: "Mặt biển đang ấm hay lạnh hơn bình thường của đúng ngày đó. El Niño và La Niña hiện ra ở dải xích đạo Thái Bình Dương.",
      en: "Whether the sea is warmer or cooler than normal for that day. El Niño and La Niña appear along the equatorial Pacific.",
    },
    kind: "analysis",
    gibs: { layer: "GHRSST_L4_MUR25_Sea_Surface_Temperature_Anomalies", matrix: "2km", format: "png" },
    dates: { type: "latest", min: "2002-09-01", step: "day" },
    resolution: { vi: "0,25°, hằng ngày", en: "0.25°, daily" },
    limits: {
      vi: "So với khí hậu nền của chính bộ MUR, khác mốc 1951–1980 của GISTEMP — đừng cộng hay so trực tiếp hai lớp. Màu bão hoà ở ±3 °C.",
      en: "Relative to MUR's own climatology, not GISTEMP's 1951–1980 baseline — the two layers cannot be compared directly. Colours saturate at ±3 °C.",
    },
    legend: LEGENDS.sstAnomaly,
    source: gibs("GHRSST Level 4 MUR 0.25°", "NASA JPL · PO.DAAC", "https://podaac.jpl.nasa.gov/dataset/MUR25-JPL-L4-GLOB-v04.2"),
  },
  precipitation: {
    id: "precipitation",
    name: { vi: "Mưa và tuyết rơi", en: "Rain and snowfall" },
    summary: {
      vi: "Cường độ mưa ước tính từ chùm vệ tinh GPM. Dải mưa quanh xích đạo là đới hội tụ nhiệt đới.",
      en: "Precipitation rate estimated by the GPM satellite constellation. The band near the equator is the intertropical convergence zone.",
    },
    kind: "analysis",
    gibs: { layer: "IMERG_Precipitation_Rate", matrix: "2km", format: "png" },
    dates: { type: "latest", min: "2000-06-01", step: "day" },
    resolution: { vi: "0,1°, hằng ngày", en: "0.1°, daily" },
    limits: {
      vi: "Ước tính từ cảm biến vi sóng và hồng ngoại; những ngày gần nhất là bản sớm, có thể được hiệu chỉnh lại. Kém chính xác ở vùng núi và nơi có tuyết.",
      en: "Estimated from microwave and infrared sensors; the most recent days are early-run values that may be revised. Less accurate over mountains and snow.",
    },
    legend: LEGENDS.precipitation,
    source: gibs("IMERG · Global Precipitation Measurement", "NASA GSFC · JAXA", "https://gpm.nasa.gov/data/imerg"),
  },
  seaIce: {
    id: "seaIce",
    name: { vi: "Băng biển giữa tháng 9", en: "Mid-September sea ice" },
    summary: {
      vi: "Tháng 9 là lúc băng biển Bắc Cực co lại nhỏ nhất trong năm. Kéo qua từng năm để so cùng một ngày.",
      en: "September is when Arctic sea ice shrinks to its yearly minimum. Step through the years to compare the same day.",
    },
    kind: "analysis",
    gibs: { layer: "GHRSST_L4_MUR25_Sea_Ice_Concentration", matrix: "2km", format: "png" },
    dates: { type: "years", from: 2003, to: 2026, day: "-09-15" },
    resolution: { vi: "0,25°, ngày 15/9 mỗi năm", en: "0.25°, 15 September each year" },
    limits: {
      vi: "Mật độ băng (phần trăm mặt biển có băng), không phải độ dày. Một ngày trong năm chịu ảnh hưởng thời tiết; xu hướng phải đọc trên cả chuỗi.",
      en: "Ice concentration (share of sea surface covered), not thickness. A single day is affected by weather; read the trend over the whole series.",
    },
    legend: LEGENDS.seaIce,
    source: gibs("GHRSST Level 4 MUR 0.25°", "NASA JPL · PO.DAAC", "https://podaac.jpl.nasa.gov/dataset/MUR25-JPL-L4-GLOB-v04.2"),
  },
  landCover: {
    id: "landCover",
    name: { vi: "Lớp phủ mặt đất", en: "Land cover" },
    summary: {
      vi: "Rừng, đồng cỏ, đất trồng trọt, đô thị… phân loại lại mỗi năm từ ảnh MODIS.",
      en: "Forest, grassland, cropland, cities… reclassified every year from MODIS imagery.",
    },
    kind: "historical",
    gibs: { layer: "MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual", matrix: "500m", format: "png" },
    dates: { type: "years", from: 2001, to: 2024, day: "-01-01" },
    resolution: { vi: "500 m, hằng năm", en: "500 m, annual" },
    limits: {
      vi: "Phân loại tự động theo hệ IGBP 17 lớp. Một ô đổi lớp giữa hai năm liền nhau có thể do sai số phân loại chứ không phải đất đổi thật.",
      en: "Automatic classification into the 17 IGBP classes. A cell switching class between adjacent years may be classification noise rather than real change.",
    },
    legend: LEGENDS.landCover,
    source: gibs("MCD12Q1 · MODIS Land Cover", "NASA · LP DAAC", "https://lpdaac.usgs.gov/products/mcd12q1v061/"),
  },
  currents: {
    id: "currents",
    name: { vi: "Dòng chảy mặt (đông – tây)", en: "Surface currents (east–west)" },
    summary: {
      vi: "Đỏ là nước mặt chảy về phía đông, xanh là chảy về phía tây. Dải xanh dọc xích đạo là dòng chảy xích đạo.",
      en: "Red is surface water flowing east, blue is flowing west. The blue bands along the equator are the equatorial currents.",
    },
    kind: "historical",
    gibs: { layer: "OSCAR_Sea_Surface_Currents_Zonal", matrix: "2km", format: "png" },
    dates: { type: "fixed", date: "2024-07-07" },
    resolution: { vi: "≈ 1/3°, trung bình 5 ngày", en: "≈ 1/3°, 5-day mean" },
    limits: {
      vi: "Chỉ là thành phần đông – tây của vận tốc. Tính từ độ cao mặt biển, gió và nhiệt độ đo từ vệ tinh; chuỗi trên GIBS dừng ở tháng 7/2024 nên đây là ảnh lịch sử, không phải dòng chảy hôm nay.",
      en: "East–west velocity component only. Derived from satellite sea level, wind and temperature; the GIBS series stops in July 2024, so this is a historical snapshot, not today's currents.",
    },
    legend: LEGENDS.currents,
    source: gibs("OSCAR", "Earth & Space Research · PO.DAAC", "https://podaac.jpl.nasa.gov/dataset/OSCAR_L4_OC_third-deg"),
  },
  trueColor: {
    id: "trueColor",
    name: { vi: "Ảnh vệ tinh hằng ngày", en: "Daily satellite image" },
    summary: {
      vi: "Trái Đất đúng như vệ tinh NOAA-20 chụp trong ngày: mây, bão, khói cháy rừng, bụi sa mạc.",
      en: "Earth as the NOAA-20 satellite photographed it that day: clouds, storms, wildfire smoke, desert dust.",
    },
    kind: "observed",
    gibs: { layer: "VIIRS_NOAA20_CorrectedReflectance_TrueColor", matrix: "250m", format: "jpeg" },
    // Dải cuối (gần kinh tuyến 180°) chụp khoảng 1 giờ 30 UTC hôm sau, lên GIBS
    // chậm thêm 3–4 giờ; "hôm qua" vì thế vẫn khuyết vào buổi sáng Việt Nam.
    dates: { type: "latest", min: "2018-01-05", step: "day", settleHours: 30 },
    resolution: { vi: "250 m, mỗi ngày một ảnh", en: "250 m, one image per day" },
    limits: {
      vi: "Không phải hình trực tiếp: ghép từ nhiều lượt bay qua lúc khoảng 13 giờ 30 địa phương. Vùng cực đang mùa đêm thì tối đen. Ngày mới nhất ở đây là ngày gần nhất đã chụp đủ vòng, thường là hôm qua hoặc hôm kia.",
      en: "Not live video: stitched from passes at about 13:30 local time. The polar night is black. The latest day shown is the most recent one with full coverage, usually one or two days ago.",
    },
    source: gibs("VIIRS Corrected Reflectance (NOAA-20)", "NASA LANCE · NOAA", "https://www.earthdata.nasa.gov/data/instruments/viirs"),
  },
  modisTerra: {
    id: "modisTerra",
    name: { vi: "Ảnh vệ tinh Terra", en: "Terra satellite image" },
    summary: {
      vi: "Ảnh màu thật của cảm biến MODIS, chuỗi dài nhất có cùng một máy chụp: từ tháng 2/2000.",
      en: "True-colour images from MODIS, the longest series taken by a single instrument: from February 2000.",
    },
    kind: "observed",
    gibs: { layer: "MODIS_Terra_CorrectedReflectance_TrueColor", matrix: "250m", format: "jpeg" },
    dates: { type: "fixed", date: "2024-08-20" },
    resolution: { vi: "250 m", en: "250 m" },
    limits: {
      vi: "Hai ảnh chụp trong hai ngày riêng lẻ: mây, nắng và mùa nước có thể khác nhau.",
      en: "Two images from two single days: clouds, light and seasonal water levels can differ.",
    },
    source: gibs("MODIS Corrected Reflectance (Terra)", "NASA LANCE", "https://www.earthdata.nasa.gov/data/instruments/modis"),
  },
  nightLights: {
    id: "nightLights",
    name: { vi: "Ánh đèn ban đêm", en: "Night lights" },
    summary: {
      vi: "Bản ghép không mây của ánh sáng do con người tạo ra, nhìn từ quỹ đạo.",
      en: "A cloud-free composite of human-made light seen from orbit.",
    },
    kind: "historical",
    gibs: { layer: "VIIRS_Black_Marble", matrix: "500m", format: "png" },
    dates: { type: "fixed", date: "2016-01-01" },
    resolution: { vi: "500 m, bản ghép năm 2016", en: "500 m, 2016 composite" },
    limits: {
      vi: "Bản ghép cả năm, đã tô nền để dễ nhìn. Không phải độ sáng của đêm nay.",
      en: "A year-long composite with a tinted background for legibility. Not tonight's brightness.",
    },
    source: gibs("Black Marble 2016", "NASA Earth Observatory · Suomi NPP", "https://earthobservatory.nasa.gov/features/NightLights"),
  },
  landsat: {
    id: "landsat",
    name: { vi: "Đất liền chi tiết (Landsat 2000)", en: "Detailed land (Landsat 2000)" },
    summary: {
      vi: "Ảnh ghép không mây 30 mét của toàn bộ đất liền, từ 12/1999 đến 11/2000.",
      en: "A 30-metre cloud-reduced mosaic of all land, December 1999 to November 2000.",
    },
    kind: "historical",
    gibs: { layer: "Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual", matrix: "31.25m", format: "jpeg" },
    dates: { type: "fixed", date: "1999-12-01" },
    resolution: { vi: "30 m", en: "30 m" },
    limits: {
      vi: "Cảnh quan năm 2000, không phải hiện tại: thành phố và bờ biển đã đổi nhiều.",
      en: "The landscape of 2000, not today: cities and coastlines have changed a lot.",
    },
    source: gibs("Global WELD (Landsat 5/7)", "NASA · USGS", "https://www.earthdata.nasa.gov/about/competitive-programs/measures/global-web-enabled-landsat-data"),
  },
} as const satisfies Record<string, EarthLayer>;

export type LayerId = keyof typeof LAYERS;
export const getLayer = (id: LayerId): EarthLayer => LAYERS[id];

/** Nguồn của những thứ không phải lớp ô ảnh: nền, địa hình, sự kiện, ranh giới. */
export const BASE_SOURCES: (LayerSource & { role: Text; kind: DataKind })[] = [
  {
    role: { vi: "Ảnh nền Trái Đất", en: "Earth base image" },
    name: "Blue Marble — shaded relief & bathymetry",
    publisher: "NASA Earth Observatory · GIBS",
    url: "https://visibleearth.nasa.gov/collection/1484/blue-marble",
    licence: NASA_OPEN,
    kind: "historical",
  },
  {
    role: { vi: "Địa hình và độ sâu", en: "Terrain and depth" },
    name: "Terrain Tiles (SRTM, GMTED2010, 3DEP, ETOPO1…)",
    publisher: "Mapzen · USGS · NOAA — Registry of Open Data on AWS",
    url: "https://registry.opendata.aws/terrain-tiles/",
    licence: {
      vi: "Dữ liệu mở, bắt buộc ghi công từng nguồn",
      en: "Open data, attribution of each source required",
    },
    kind: "analysis",
  },
  {
    role: { vi: "Động đất", en: "Earthquakes" },
    name: "ANSS Comprehensive Earthquake Catalog",
    publisher: "U.S. Geological Survey",
    url: "https://earthquake.usgs.gov/data/comcat/",
    licence: { vi: "Phạm vi công cộng (USGS)", en: "Public domain (USGS)" },
    kind: "observed",
  },
  {
    role: { vi: "Núi lửa", en: "Volcanoes" },
    name: "Global Volcano Locations Database",
    publisher: "NOAA National Centers for Environmental Information",
    url: "https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/loc-search",
    licence: { vi: "Phạm vi công cộng (NOAA)", en: "Public domain (NOAA)" },
    kind: "historical",
  },
  {
    role: { vi: "Ranh giới mảng kiến tạo", en: "Plate boundaries" },
    name: "PB2002 — Bird (2003), G-Cubed",
    publisher: "P. Bird · GeoJSON: H. Ahlenius (Nordpil)",
    url: "https://github.com/fraxen/tectonicplates",
    licence: { vi: "ODC-BY 1.0", en: "ODC-BY 1.0" },
    kind: "model",
  },
  {
    role: { vi: "Ranh giới quốc gia", en: "Country borders" },
    name: "Natural Earth 1:10m (VN point of view)",
    publisher: "Natural Earth",
    url: "https://www.naturalearthdata.com/",
    licence: { vi: "Phạm vi công cộng", en: "Public domain" },
    kind: "historical",
  },
  {
    role: { vi: "Các ngôi sao trên nền trời", en: "Background stars" },
    name: "Yale Bright Star Catalogue, 5th ed. — Hoffleit & Warren (1991)",
    publisher: "Harvard–Smithsonian TDC",
    url: "http://tdc-www.harvard.edu/catalogs/bsc5.html",
    licence: { vi: "Danh mục khoa học công khai", en: "Freely distributed scientific catalogue" },
    kind: "observed",
  },
  {
    role: { vi: "Rạn san hô và đảo Hoàng Sa, Trường Sa; Côn Đảo, Lý Sơn", en: "Reefs and islands of Hoàng Sa and Trường Sa; Côn Đảo, Lý Sơn" },
    name: "Sentinel-2 L2A",
    publisher: "Contains modified Copernicus Sentinel data 2017–2026 · ESA · Element 84 / AWS",
    url: "https://registry.opendata.aws/sentinel-2-l2a-cogs/",
    licence: {
      vi: "Dữ liệu mở của Copernicus, bắt buộc ghi công",
      en: "Copernicus open data, attribution required",
    },
    kind: "observed",
  },
];

/** Màu GISTEMP: nội suy giữa các mốc của chính chú giải. */
export function anomalyColor(value: number): [number, number, number] {
  const stops = LAYERS.gistemp.legend.colors;
  const t = ((Math.max(-4, Math.min(4, value)) + 4) / 8) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  const parse = (hex: string) =>
    [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const a = parse(stops[i]);
  const b = parse(stops[i + 1]);
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * (t - i))) as [
    number,
    number,
    number,
  ];
}
