/**
 * Typed contract for the AlphaEarth Foundations Vietnam sample served from
 * `public/data/earth-intelligence/manifest.json`.
 *
 * The data is produced by `scripts/alphaearth/build_sample.py` from the
 * official `gs://alphaearth_foundations` annual Satellite Embedding COGs.
 * Embedding images are pooled-PCA visualisations of the 64-dimensional
 * embeddings (not satellite photographs, not classifications); change
 * images are per-pixel angular embedding change on a fixed 0-60 degree
 * scale. See `scripts/alphaearth/README.md` for the full methodology.
 *
 * License: CC BY 4.0. Required attribution (also in the manifest):
 * "The AlphaEarth Foundations Satellite Embedding dataset is produced by
 * Google and Google DeepMind."
 */

export const EARTH_INTELLIGENCE_MANIFEST_PATH =
  "/data/earth-intelligence/manifest.json";

export interface EarthIntelligenceSource {
  dataset: string;
  bucket: string;
  docs: string;
  indexObject: string;
}

export interface EarthIntelligenceMethod {
  overviewPixels: number;
  overviewFactor: number;
  pixelSizeMeters: number;
  windowMeters: number;
  gridWidth: number;
  gridHeight: number;
  imageWidth: number;
  imageHeight: number;
  imageUpscaleLanczos: number;
  imageFormat: string;
  bands: number;
  bandNames: string;
  nodata: number;
  dequantization: string;
  overviewNote: string;
  aggregation2x2: string;
  changeMetric: string;
  embeddingImage: string;
  pcaPalette: string;
  pcaExplainedVarianceRatio: number[];
  pcaPooledValidPixels: number;
  pcaStretchPercentiles: number[];
  changeImageScaleDegrees: [number, number];
  changeImage: string;
  tileSelection: string;
  limitations: string[];
}

export interface EarthIntelligenceYear {
  year: number;
  /** Path relative to the site root, e.g. /data/earth-intelligence/hanoi-2025-embedding.webp */
  embeddingImage: string;
  validFraction: number;
  validPixels: number;
  totalPixels: number;
  /** Full gs:// source COG object names mosaicked for this window/year. */
  sourceObjects: string[];
}

export interface EarthIntelligenceQuantiles {
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p99: number;
}

export interface EarthIntelligenceAggregatedStats {
  pixelSizeMeters: number;
  validPixels: number;
  meanCosine: number;
  medianCosine: number;
  meanAngularDegrees: number;
  medianAngularDegrees: number;
  p90AngularDegrees: number;
  cosineQuantiles: EarthIntelligenceQuantiles;
  angularQuantilesDegrees: EarthIntelligenceQuantiles;
  fractionAngularAbove15Degrees: number;
  fractionAngularAbove30Degrees: number;
  validFraction: number;
}

export interface EarthIntelligenceComparison {
  fromYear: number;
  toYear: number;
  /** Path relative to the site root, e.g. /data/earth-intelligence/hanoi-2017-2025-change.webp */
  changeImage: string;
  meanCosine: number;
  medianCosine: number;
  meanAngularDegrees: number;
  medianAngularDegrees: number;
  p90AngularDegrees: number;
  validPixels: number;
  validFraction: number;
  cosineQuantiles: EarthIntelligenceQuantiles;
  angularQuantilesDegrees: EarthIntelligenceQuantiles;
  fractionAngularAbove15Degrees: number;
  fractionAngularAbove30Degrees: number;
  /** Same comparison after correct 2x2 sum-and-renormalize aggregation. */
  aggregated2x2: EarthIntelligenceAggregatedStats;
}

export interface EarthIntelligenceRegion {
  id: string;
  nameVi: string;
  nameEn: string;
  /** [lon, lat] window centre. */
  center: [number, number];
  /** [west, south, east, north] in WGS84 degrees. */
  boundsWgs84: [number, number, number, number];
  /** [west, south, east, north] in metres, in `crs`. */
  boundsUtm: [number, number, number, number];
  crs: string;
  descriptionVi: string;
  descriptionEn: string;
  years: EarthIntelligenceYear[];
  comparisons: EarthIntelligenceComparison[];
}

export interface EarthIntelligenceManifest {
  version: number;
  generatedAt: string;
  attribution: string;
  license: string;
  source: EarthIntelligenceSource;
  method: EarthIntelligenceMethod;
  regions: EarthIntelligenceRegion[];
}
