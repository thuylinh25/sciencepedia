import type { EarthIntelligenceManifest } from "./earth-intelligence-data";

export type {
  EarthIntelligenceComparison,
  EarthIntelligenceManifest,
  EarthIntelligenceRegion,
  EarthIntelligenceYear,
} from "./earth-intelligence-data";
export { EARTH_INTELLIGENCE_MANIFEST_PATH as EARTH_INTELLIGENCE_MANIFEST_URL } from "./earth-intelligence-data";

export function isEarthIntelligenceManifest(
  value: unknown,
): value is EarthIntelligenceManifest {
  if (!value || typeof value !== "object") return false;
  const manifest = value as Partial<EarthIntelligenceManifest>;
  return (
    typeof manifest.attribution === "string" &&
    Array.isArray(manifest.regions) &&
    manifest.regions.length > 0 &&
    manifest.regions.every(
      (region) =>
        typeof region.id === "string" &&
        Array.isArray(region.years) &&
        region.years.length > 0 &&
        Array.isArray(region.comparisons) &&
        region.comparisons.length > 0,
    )
  );
}
