# AlphaEarth Foundations — Vietnam sample pipeline

Real processed sample of the **AlphaEarth Foundations Satellite Embedding
V1 Annual** dataset for five representative Vietnam regions, built entirely
from the official Cloud Optimized GeoTIFFs (COGs) in
`gs://alphaearth_foundations`. Nothing here is simulated, and no land-cover
classification or other semantic claim is made: the outputs are neutral
visualisations and descriptive statistics of embedding geometry.

**Attribution (CC BY 4.0, required):** "The AlphaEarth Foundations
Satellite Embedding dataset is produced by Google and Google DeepMind."

Dataset docs:
<https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL>

## Outputs

Written to `public/data/earth-intelligence/`:

| File | Contents |
| --- | --- |
| `manifest.json` | UI contract: version, generatedAt, attribution, license, source, method, and per-region years/comparisons with image paths (`/data/earth-intelligence/...`), valid fractions, source object names, and cosine/angular statistics. |
| `provenance.json` | Full audit trail: index checksum, per-source-object size/MD5/CRC32C, exact byte ranges fetched with SHA-256, NoData-invariant checks, de-quantized norm check, PCA basis, and per-asset SHA-256/sizes. |
| `<region>-<year>-embedding.webp` | Pooled-PCA RGB visualisation of the 64-D embedding (see below). Not a satellite photograph. |
| `<region>-<from>-<to>-change.webp` | Per-pixel angular embedding change on a fixed 0–60° intensity scale. |

The typed TypeScript contract for the manifest lives in
`src/lib/earth-intelligence-data.ts`.

### Sample design

- **Regions** (25.6 × 25.6 km square windows, centre snapped to the
  overview grid): Hanoi, Ho Chi Minh City, Mekong Delta (Can Tho),
  Central Highlands (Da Lat), Cat Tien forest.
- **Years:** 2017, 2021, 2025; comparisons 2017→2021, 2021→2025,
  2017→2025.
- **Grid:** the COGs' 512×512 overview level — a 16× overview of the 10 m
  embeddings, i.e. **160 m pixels**, 160×160 pixels per window. Display
  PNGs are nearest-neighbour upscaled 3× to 480×480; every image of a
  region shares the same extent and dimensions, north up, transparent
  where NoData.

## Methodology

### Finding the right COG tiles

File names do not encode geography, so tile selection uses the official
index `satellite_embedding/v1/annual/aef_index.parquet` (69,600,467 bytes,
302,466 rows), downloaded once into a local cache
(`~/.cache/sciencepedia-alphaearth/` by default). The ~798 MB CSV index is
never downloaded. Rows are filtered by year, UTM zone (48N, or 49N for
Da Lat), and UTM-bounds intersection with the region window. Windows that
straddle COG boundaries (Hanoi, Can Tho, Da Lat) are mosaicked from every
intersecting tile; the pipeline asserts the mosaic covers the window
exactly once.

### Range-reading COGs (no whole-file downloads)

Each COG is an ~8192×8192×64 int8 BigTIFF of roughly 3.3–3.8 GB. The
pipeline fetches only:

1. a 256 KiB header range (grown automatically if tag arrays overflow it),
   parsed by a small built-in BigTIFF reader — no GDAL/rasterio needed; and
2. the single contiguous byte range holding the 512×512 overview level's
   64 ZSTD-compressed band tiles (~12.4–13.2 MB per COG).

Header facts verified per COG before use: 8192×8192, 64 samples
(A00–A63), ZSTD compression (TIFF code 50000), planar-separate layout,
NoData tag `-128`, and a ModelTransformation whose origin equals the
index row's UTM west/south with a +10 m step in both axes. Note the
consequence: **raster row 0 is the southernmost row** (south-up storage);
images are flipped to north-up for display. Statistics are unaffected.

Access is anonymous HTTPS against the GCS JSON API. (The bucket README
still describes the bucket as "requester pays"; in practice anonymous
list, metadata, and range GETs succeeded for this build, consistent with
the provider-pays change announced by Google Earth in July 2026. No
credentials or billing account were used.)

### De-quantization, validity, normalization

Per the dataset README, int8 values are de-quantized as

```
value = sign(v) * (v / 127.5)^2        (-128 = NoData)
```

A pixel is valid only if no band is NoData; the README's invariant
(-128 in one band ⇒ -128 in all bands) is checked and violations counted
in `provenance.json` rather than assumed. De-quantized vectors are
unit-normalized before any comparison (their pre-normalization norms are
≈1, also recorded in provenance as a sanity check).

### Aggregation correctness

The 512×512 overview pixels are the dataset's own correctly aggregated
embeddings: each is the mean of the 16×16 full-resolution vectors under
it, re-normalized to unit length, then re-quantized to int8. No further
spatial aggregation is applied at the native 160 m grid.

The manifest also reports a 2×2 block-aggregated comparison (320 m) built
the documented way — **sum the de-quantized unit vectors in each block,
then re-normalize** — never by averaging raw int8 values. A block is used
only if all four pixels are valid in both years.

### Change metric

For each pixel valid in both years: cosine similarity between the two
64-dimensional annual embeddings, and angular difference
`arccos(cosine)` in degrees. Larger angle = the embedding changed more.
Reported per comparison: mean/median cosine, mean/median/p90 angle,
cosine and angular quantiles (p10–p99), the fraction of pixels above
15°/30°, valid pixel count and fraction, plus the 2×2 aggregated
equivalents. This is a neutral geometric measure — it does **not** say
what changed on the ground.

### Embedding RGB image

The first three principal components of the embedding are mapped through
one fixed indigo–teal–amber display palette matrix (recorded in
`provenance.json`), rather than assigning PC axes directly to saturated
RGB. The PCA basis (mean, components, sign convention) and the 2–98
percentile stretch are **pooled over every valid pixel of all five
regions and all three years**, so colours are comparable across images.
Explained-variance ratios are in the manifest method block. Colours have
no fixed physical meaning and must be labelled as a PCA visualisation,
never as a satellite photo or classification.

### Change image

Angular change mapped through a fixed sequential intensity ramp on a
**0–60° scale shared by every region and year pair** (values above 60°
saturate). Transparent = NoData in either year.

### Limitations

- 160 m overview pixels average 16×16 blocks of the 10 m embeddings;
  small features are averaged away.
- Embedding change alone is not evidence of any specific land-cover
  change; no classification was performed or should be inferred.
- Annual embeddings integrate a whole year; within-year timing cannot be
  read from these images.
- PCA colours are relative to this five-region sample.

## Reproducing

```bash
cd sciencepedia
python3 -m venv /tmp/alphaearth-venv
/tmp/alphaearth-venv/bin/pip install -r scripts/alphaearth/requirements.txt
/tmp/alphaearth-venv/bin/python scripts/alphaearth/build_sample.py
/tmp/alphaearth-venv/bin/python scripts/alphaearth/validate_outputs.py
/tmp/alphaearth-venv/bin/python -m unittest discover -s scripts/alphaearth -p 'test_*.py'
```

Options: `--output-dir`, `--cache-dir`, `--years`, `--overview-pixels`,
`--regions`. A full rebuild downloads the 69.6 MB index once (cached
afterwards) plus ~13 MB of overview ranges per intersecting COG
(24 COGs for the default sample, ≈310 MB total); it never downloads a
whole COG. Rebuilds are deterministic given the same source objects,
except `generatedAt` (and therefore manifest/provenance bytes).

`test_alphaearth.py` runs offline: de-quantization values, NoData
masking/invariant, cosine/angular identities, sum-and-renormalize
aggregation, UTM round-trips, synthetic BigTIFF header parsing, and the
manifest contract (exact attribution, image existence/dimensions,
statistic ranges). `validate_outputs.py` additionally checks asset
SHA-256/sizes against provenance and the <5 MB total asset budget.
