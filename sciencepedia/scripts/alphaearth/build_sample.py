#!/usr/bin/env python3
"""Build a small, real AlphaEarth Foundations sample for Vietnam.

Reads the official ``gs://alphaearth_foundations`` annual Satellite Embedding
COGs anonymously over HTTPS range requests:

* the GeoParquet index (``aef_index.parquet``, ~69.6 MB) is downloaded once
  into a local cache and used to find the COG tiles intersecting each region
  window (the ~798 MB CSV index is never touched);
* for each intersecting COG only the header (256 KiB, grown if needed) and
  the byte range holding one overview level are fetched -- never the whole
  multi-GB COG;
* the overview pixels are de-quantized with the documented mapping
  ``sign(v) * (v / 127.5) ** 2`` (NoData = -128), mosaicked across COG tile
  boundaries when a window straddles them, and compared between years with
  cosine similarity / angular difference of the 64-dimensional embeddings.

Outputs (under ``--output-dir``, default ``public/data/earth-intelligence``
relative to the sciencepedia app root):

* ``manifest.json``     -- UI contract (regions, years, comparisons, method)
* ``provenance.json``   -- source objects, byte ranges, checksums, PCA basis
* ``<region>-<year>-embedding.webp``       -- pooled-PCA palette (not a photo)
* ``<region>-<from>-<to>-change.webp``     -- angular-change intensity

No land-cover classification or other semantic claim is made anywhere: the
images are neutral visualisations of embedding geometry only.

License: CC BY 4.0. Required attribution:
"The AlphaEarth Foundations Satellite Embedding dataset is produced by
Google and Google DeepMind."
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import struct
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

import numpy as np
import requests
from PIL import Image

BUCKET = "alphaearth_foundations"
INDEX_OBJECT = "satellite_embedding/v1/annual/aef_index.parquet"
ATTRIBUTION = (
    "The AlphaEarth Foundations Satellite Embedding dataset is produced "
    "by Google and Google DeepMind."
)
NODATA = -128
BANDS = 64
FULL_RES_PIXEL_M = 10.0
COG_PIXELS = 8192

# --------------------------------------------------------------------------
# Regions: fixed square windows in the region's UTM zone, centred on the
# given lon/lat (centre snapped to the overview pixel grid).
# --------------------------------------------------------------------------
REGIONS = [
    {
        "id": "hanoi",
        "nameVi": "Hà Nội",
        "nameEn": "Hanoi",
        "center": [105.8542, 21.0285],
        "utmZone": 48,
        "descriptionVi": "Cửa sổ 25,6 × 25,6 km quanh trung tâm Hà Nội, gồm khu đô thị và vùng ven sông Hồng.",
        "descriptionEn": "A 25.6 x 25.6 km window around central Hanoi, covering the urban area and the Red River surroundings.",
    },
    {
        "id": "ho-chi-minh-city",
        "nameVi": "Thành phố Hồ Chí Minh",
        "nameEn": "Ho Chi Minh City",
        "center": [106.6297, 10.8231],
        "utmZone": 48,
        "descriptionVi": "Cửa sổ 25,6 × 25,6 km quanh trung tâm Thành phố Hồ Chí Minh và sông Sài Gòn.",
        "descriptionEn": "A 25.6 x 25.6 km window around central Ho Chi Minh City and the Saigon River.",
    },
    {
        "id": "mekong-delta-can-tho",
        "nameVi": "Đồng bằng sông Cửu Long (Cần Thơ)",
        "nameEn": "Mekong Delta (Can Tho)",
        "center": [105.7469, 10.0452],
        "utmZone": 48,
        "descriptionVi": "Cửa sổ 25,6 × 25,6 km quanh Cần Thơ ở Đồng bằng sông Cửu Long, nơi sông Hậu và mạng lưới kênh rạch chiếm phần lớn cảnh quan.",
        "descriptionEn": "A 25.6 x 25.6 km window around Can Tho in the Mekong Delta, where the Hau River and canal network shape much of the landscape.",
    },
    {
        "id": "central-highlands-da-lat",
        "nameVi": "Tây Nguyên (Đà Lạt)",
        "nameEn": "Central Highlands (Da Lat)",
        "center": [108.4583, 11.9404],
        "utmZone": 49,
        "descriptionVi": "Cửa sổ 25,6 × 25,6 km quanh Đà Lạt trên cao nguyên Lâm Viên, Tây Nguyên.",
        "descriptionEn": "A 25.6 x 25.6 km window around Da Lat on the Lam Vien plateau in the Central Highlands.",
    },
    {
        "id": "cat-tien-forest",
        "nameVi": "Rừng Cát Tiên",
        "nameEn": "Cat Tien forest",
        "center": [107.4333, 11.4333],
        "utmZone": 48,
        "descriptionVi": "Cửa sổ 25,6 × 25,6 km quanh Vườn quốc gia Cát Tiên, một vùng rừng nhiệt đới ở lưu vực sông Đồng Nai.",
        "descriptionEn": "A 25.6 x 25.6 km window around Cat Tien National Park, a tropical forest area in the Dong Nai River basin.",
    },
]

DEFAULT_YEARS = [2017, 2021, 2025]
WINDOW_M = 25_600  # square window side, metres
OVERVIEW_PIXELS = 512  # COG overview level: 8192/512 = 16x -> 160 m pixels
UPSCALE = 6  # Lanczos display upscale (160 -> 960 px); data grid stays 160x160
CHANGE_SCALE_MAX_DEG = 60.0  # fixed angular-change colour scale, degrees


# --------------------------------------------------------------------------
# WGS84 <-> UTM (standard transverse-Mercator series; no pyproj dependency)
# --------------------------------------------------------------------------
_A = 6378137.0
_F = 1.0 / 298.257223563
_K0 = 0.9996
_E2 = _F * (2.0 - _F)
_EP2 = _E2 / (1.0 - _E2)


def lonlat_to_utm(lon: float, lat: float, zone: int) -> tuple[float, float]:
    """Forward transverse Mercator (northern hemisphere)."""
    lat_r = math.radians(lat)
    lon_r = math.radians(lon)
    lon0_r = math.radians(zone * 6 - 183)
    sin_lat, cos_lat, tan_lat = math.sin(lat_r), math.cos(lat_r), math.tan(lat_r)
    n = _A / math.sqrt(1.0 - _E2 * sin_lat**2)
    t = tan_lat**2
    c = _EP2 * cos_lat**2
    a_ = cos_lat * (lon_r - lon0_r)
    m = _A * (
        (1 - _E2 / 4 - 3 * _E2**2 / 64 - 5 * _E2**3 / 256) * lat_r
        - (3 * _E2 / 8 + 3 * _E2**2 / 32 + 45 * _E2**3 / 1024) * math.sin(2 * lat_r)
        + (15 * _E2**2 / 256 + 45 * _E2**3 / 1024) * math.sin(4 * lat_r)
        - (35 * _E2**3 / 3072) * math.sin(6 * lat_r)
    )
    x = _K0 * n * (
        a_
        + (1 - t + c) * a_**3 / 6
        + (5 - 18 * t + t**2 + 72 * c - 58 * _EP2) * a_**5 / 120
    ) + 500_000.0
    y = _K0 * (
        m
        + n
        * tan_lat
        * (
            a_**2 / 2
            + (5 - t + 9 * c + 4 * c**2) * a_**4 / 24
            + (61 - 58 * t + t**2 + 600 * c - 330 * _EP2) * a_**6 / 720
        )
    )
    return x, y


def utm_to_lonlat(x: float, y: float, zone: int) -> tuple[float, float]:
    """Inverse transverse Mercator (northern hemisphere)."""
    m = y / _K0
    mu = m / (_A * (1 - _E2 / 4 - 3 * _E2**2 / 64 - 5 * _E2**3 / 256))
    e1 = (1 - math.sqrt(1 - _E2)) / (1 + math.sqrt(1 - _E2))
    fp = (
        mu
        + (3 * e1 / 2 - 27 * e1**3 / 32) * math.sin(2 * mu)
        + (21 * e1**2 / 16 - 55 * e1**4 / 32) * math.sin(4 * mu)
        + (151 * e1**3 / 96) * math.sin(6 * mu)
        + (1097 * e1**4 / 512) * math.sin(8 * mu)
    )
    sin_fp, cos_fp, tan_fp = math.sin(fp), math.cos(fp), math.tan(fp)
    c1 = _EP2 * cos_fp**2
    t1 = tan_fp**2
    n1 = _A / math.sqrt(1 - _E2 * sin_fp**2)
    r1 = _A * (1 - _E2) / (1 - _E2 * sin_fp**2) ** 1.5
    d = (x - 500_000.0) / (n1 * _K0)
    lat = fp - (n1 * tan_fp / r1) * (
        d**2 / 2
        - (5 + 3 * t1 + 10 * c1 - 4 * c1**2 - 9 * _EP2) * d**4 / 24
        + (61 + 90 * t1 + 298 * c1 + 45 * t1**2 - 252 * _EP2 - 3 * c1**2)
        * d**6
        / 720
    )
    lon = math.radians(zone * 6 - 183) + (
        d
        - (1 + 2 * t1 + c1) * d**3 / 6
        + (5 - 2 * c1 + 28 * t1 - 8 * c1**2 + 8 * _EP2 + 24 * t1**2) * d**5 / 120
    ) / cos_fp
    return math.degrees(lon), math.degrees(lat)


# --------------------------------------------------------------------------
# Embedding math
# --------------------------------------------------------------------------
def dequantize(raw: np.ndarray) -> np.ndarray:
    """int8 -> float32 via sign(v) * (v/127.5)^2. NoData (-128) maps to 0
    here and must be masked out by the caller via :func:`valid_mask`."""
    v = raw.astype(np.float32)
    out = np.sign(v) * (v / 127.5) ** 2
    out[raw == NODATA] = 0.0
    return out


def valid_mask(raw: np.ndarray) -> np.ndarray:
    """A pixel is valid only if no band carries the NoData value.

    Per the dataset README, -128 in one channel implies -128 in all; the
    pipeline counts violations of that invariant instead of assuming it.
    """
    return np.all(raw != NODATA, axis=-1)


def nodata_violations(raw: np.ndarray) -> int:
    """Pixels where some but not all bands are NoData (expected: 0)."""
    any_nd = np.any(raw == NODATA, axis=-1)
    all_nd = np.all(raw == NODATA, axis=-1)
    return int(np.count_nonzero(any_nd & ~all_nd))


def unit_normalize(vectors: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(vectors, axis=-1, keepdims=True)
    return vectors / np.where(norms == 0, 1.0, norms)


def cosine_and_angle(a: np.ndarray, b: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Per-pixel cosine similarity and angular difference in degrees.

    Inputs are (..., 64) de-quantized embeddings; norms are divided out
    explicitly so the result is a true cosine even after int8 quantization.
    """
    na = np.linalg.norm(a, axis=-1)
    nb = np.linalg.norm(b, axis=-1)
    denom = np.where((na == 0) | (nb == 0), 1.0, na * nb)
    cos = np.clip(np.sum(a * b, axis=-1) / denom, -1.0, 1.0)
    return cos, np.degrees(np.arccos(cos))


def aggregate_blocks(
    vectors: np.ndarray, valid: np.ndarray, factor: int = 2
) -> tuple[np.ndarray, np.ndarray]:
    """Correct embedding downsampling: sum de-quantized vectors over each
    factor x factor block, then re-normalize to unit length.

    A block is valid only if every pixel in it is valid (strict, so the
    aggregated comparison covers exactly the same ground in both years).
    Returns (aggregated unit vectors, block valid mask).
    """
    h, w, d = vectors.shape
    if h % factor or w % factor:
        raise ValueError("grid must be divisible by the aggregation factor")
    v = vectors.reshape(h // factor, factor, w // factor, factor, d)
    m = valid.reshape(h // factor, factor, w // factor, factor)
    summed = np.where(m[..., None], v, 0.0).sum(axis=(1, 3))
    block_valid = m.all(axis=(1, 3))
    return unit_normalize(summed), block_valid


def summary_stats(cos: np.ndarray, angle: np.ndarray) -> dict:
    """Neutral descriptive statistics for a set of valid pixels."""
    if cos.size == 0:
        raise ValueError("no valid pixels to summarise")
    q = [0.10, 0.25, 0.50, 0.75, 0.90, 0.99]
    cos_q = np.quantile(cos, q)
    ang_q = np.quantile(angle, q)
    return {
        "validPixels": int(cos.size),
        "meanCosine": float(cos.mean()),
        "medianCosine": float(cos_q[2]),
        "meanAngularDegrees": float(angle.mean()),
        "medianAngularDegrees": float(ang_q[2]),
        "p90AngularDegrees": float(ang_q[4]),
        "cosineQuantiles": {f"p{int(p*100)}": float(v) for p, v in zip(q, cos_q)},
        "angularQuantilesDegrees": {
            f"p{int(p*100)}": float(v) for p, v in zip(q, ang_q)
        },
        "fractionAngularAbove15Degrees": float(np.mean(angle > 15.0)),
        "fractionAngularAbove30Degrees": float(np.mean(angle > 30.0)),
    }


# --------------------------------------------------------------------------
# Minimal BigTIFF reader for the AlphaEarth COGs (range requests only)
# --------------------------------------------------------------------------
_TIFF_TYPES = {
    1: ("B", 1), 2: ("c", 1), 3: ("H", 2), 4: ("I", 4), 5: ("II", 8),
    6: ("b", 1), 7: ("B", 1), 8: ("h", 2), 9: ("i", 4), 10: ("ii", 8),
    11: ("f", 4), 12: ("d", 8), 16: ("Q", 8), 17: ("q", 8), 18: ("Q", 8),
}


class TruncatedHeader(Exception):
    pass


def parse_bigtiff_header(buf: bytes) -> list[dict]:
    """Parse all IFDs of a little-endian BigTIFF from a header byte range.

    Raises TruncatedHeader if a tag value array lies outside ``buf`` so the
    caller can re-fetch a larger range.
    """
    if len(buf) < 16 or buf[:2] != b"II" or struct.unpack("<H", buf[2:4])[0] != 43:
        raise ValueError("not a little-endian BigTIFF")
    off = struct.unpack("<Q", buf[8:16])[0]
    ifds: list[dict] = []
    while off:
        if off + 8 > len(buf):
            raise TruncatedHeader(f"IFD at {off} beyond header range")
        n = struct.unpack("<Q", buf[off : off + 8])[0]
        if off + 8 + n * 20 + 8 > len(buf):
            raise TruncatedHeader("IFD entries beyond header range")
        tags: dict = {}
        for i in range(n):
            e = off + 8 + i * 20
            tag, typ, cnt = struct.unpack("<HHQ", buf[e : e + 12])
            value_off = struct.unpack("<Q", buf[e + 12 : e + 20])[0]
            fmt, size = _TIFF_TYPES[typ]
            total = size * cnt
            if total <= 8:
                raw = buf[e + 12 : e + 12 + total]
            else:
                if value_off + total > len(buf):
                    raise TruncatedHeader(
                        f"tag {tag} values at {value_off}+{total} beyond header range"
                    )
                raw = buf[value_off : value_off + total]
            if typ == 2:
                value = raw.rstrip(b"\0").decode("utf-8", "replace")
            elif typ in (5, 10):
                value = [
                    struct.unpack("<" + fmt, raw[j : j + 8])
                    for j in range(0, len(raw), 8)
                ]
            else:
                value = np.frombuffer(raw, dtype=np.dtype("<" + fmt)).copy()
            tags[tag] = value
        ifds.append(tags)
        off = struct.unpack("<Q", buf[off + 8 + n * 20 : off + 16 + n * 20])[0]
    return ifds


@dataclass
class CogOverview:
    """One overview level of one COG, as an int8 array in raster order.

    Raster order note (verified against the index): the COG
    ModelTransformation origin is the south-west corner and the row step is
    +10 m, i.e. row 0 is the *southernmost* row. ``north_up()`` flips the
    array for display; all statistics are orientation-independent.
    """

    raw: np.ndarray  # (pixels, pixels, 64) int8, row 0 = south
    transform: list  # full-res ModelTransformationTag values
    fetched_ranges: list  # [{start, endExclusive, bytes, sha256}]
    overview_pixels: int


class GcsClient:
    """Anonymous HTTPS access to the public bucket (JSON API + range GET)."""

    def __init__(self, session: requests.Session | None = None):
        self.session = session or requests.Session()
        self.bytes_downloaded = 0

    def _media_url(self, object_name: str) -> str:
        return (
            f"https://storage.googleapis.com/storage/v1/b/{BUCKET}/o/"
            f"{quote(object_name, safe='')}?alt=media"
        )

    def object_metadata(self, object_name: str) -> dict:
        url = (
            f"https://storage.googleapis.com/storage/v1/b/{BUCKET}/o/"
            f"{quote(object_name, safe='')}"
        )
        r = self.session.get(url, timeout=60)
        r.raise_for_status()
        j = r.json()
        return {
            "size": int(j["size"]),
            "md5Hash": j.get("md5Hash"),
            "crc32c": j.get("crc32c"),
            "updated": j.get("updated"),
            "generation": j.get("generation"),
        }

    def fetch_range(self, object_name: str, start: int, end_inclusive: int) -> bytes:
        r = self.session.get(
            self._media_url(object_name),
            headers={"Range": f"bytes={start}-{end_inclusive}"},
            timeout=180,
        )
        r.raise_for_status()
        if r.status_code != 206:
            raise RuntimeError(
                f"expected 206 partial content for {object_name}, got {r.status_code}"
            )
        self.bytes_downloaded += len(r.content)
        return r.content

    def download_to_cache(self, object_name: str, dest: Path) -> dict:
        if dest.exists() and dest.stat().st_size > 0:
            data_hash = hashlib.sha256(dest.read_bytes()).hexdigest()
            return {"path": str(dest), "bytes": dest.stat().st_size,
                    "sha256": data_hash, "fromCache": True}
        dest.parent.mkdir(parents=True, exist_ok=True)
        h = hashlib.sha256()
        total = 0
        with self.session.get(self._media_url(object_name), stream=True, timeout=300) as r:
            r.raise_for_status()
            with open(dest, "wb") as fh:
                for chunk in r.iter_content(1 << 20):
                    fh.write(chunk)
                    h.update(chunk)
                    total += len(chunk)
        self.bytes_downloaded += total
        return {"path": str(dest), "bytes": total, "sha256": h.hexdigest(),
                "fromCache": False}


def read_cog_overview(
    client: GcsClient, object_name: str, overview_pixels: int
) -> CogOverview:
    """Fetch one overview level of one COG via two range requests."""
    import zstandard  # local import: only needed for the download path

    header_size = 256 * 1024
    while True:
        header = client.fetch_range(object_name, 0, header_size - 1)
        try:
            ifds = parse_bigtiff_header(header)
            break
        except TruncatedHeader:
            header_size *= 4
            if header_size > 16 * 1024 * 1024:
                raise
    fetched = [{
        "purpose": "bigtiff-header",
        "start": 0,
        "endExclusive": len(header),
        "bytes": len(header),
        "sha256": hashlib.sha256(header).hexdigest(),
    }]

    base = ifds[0]
    if int(base[256][0]) != COG_PIXELS or int(base[257][0]) != COG_PIXELS:
        raise ValueError(f"{object_name}: unexpected full-res size")
    if int(base[277][0]) != BANDS:
        raise ValueError(f"{object_name}: expected {BANDS} samples")
    if int(base[259][0]) != 50000:
        raise ValueError(f"{object_name}: expected ZSTD compression (50000)")
    if int(base[284][0]) != 2:
        raise ValueError(f"{object_name}: expected planar-separate layout")
    if str(base.get(42113, "")).strip() != str(NODATA):
        raise ValueError(f"{object_name}: unexpected NoData tag {base.get(42113)!r}")
    transform = [float(v) for v in base[34264]]

    level = None
    for tags in ifds:
        if int(tags[256][0]) == overview_pixels and int(tags[257][0]) == overview_pixels:
            level = tags
            break
    if level is None:
        raise ValueError(f"{object_name}: no {overview_pixels}px overview level")
    tile_w, tile_h = int(level[322][0]), int(level[323][0])
    tiles_across = math.ceil(overview_pixels / tile_w)
    tiles_down = math.ceil(overview_pixels / tile_h)
    offsets = level[324].astype(np.int64)
    counts = level[325].astype(np.int64)
    expected_tiles = BANDS * tiles_across * tiles_down
    if len(offsets) != expected_tiles:
        raise ValueError(
            f"{object_name}: expected {expected_tiles} overview tiles, "
            f"found {len(offsets)}"
        )

    block_start = int(offsets.min())
    block_end = int((offsets + counts).max())  # exclusive
    blob = client.fetch_range(object_name, block_start, block_end - 1)
    fetched.append({
        "purpose": f"overview-{overview_pixels}px-tiles",
        "start": block_start,
        "endExclusive": block_end,
        "bytes": len(blob),
        "sha256": hashlib.sha256(blob).hexdigest(),
    })

    raw = np.full((overview_pixels, overview_pixels, BANDS), NODATA, dtype=np.int8)
    dctx = zstandard.ZstdDecompressor()
    # Planar-separate: tiles are ordered band-major, then row-major within
    # the band plane. Verified empirically: NoData masks agree across bands
    # and de-quantized norms are ~1 (see README).
    for band in range(BANDS):
        for ty in range(tiles_down):
            for tx in range(tiles_across):
                idx = band * tiles_across * tiles_down + ty * tiles_across + tx
                start = int(offsets[idx] - block_start)
                tile_bytes = blob[start : start + int(counts[idx])]
                plane = dctx.decompress(
                    tile_bytes, max_output_size=tile_w * tile_h
                )
                tile = np.frombuffer(plane, dtype=np.int8).reshape(tile_h, tile_w)
                y0, x0 = ty * tile_h, tx * tile_w
                y1 = min(y0 + tile_h, overview_pixels)
                x1 = min(x0 + tile_w, overview_pixels)
                raw[y0:y1, x0:x1, band] = tile[: y1 - y0, : x1 - x0]
    return CogOverview(raw=raw, transform=transform, fetched_ranges=fetched,
                       overview_pixels=overview_pixels)


# --------------------------------------------------------------------------
# Index lookup
# --------------------------------------------------------------------------
def load_index_rows(cache_dir: Path, client: GcsClient) -> tuple[list[dict], dict]:
    """Download (once, cached) and read the GeoParquet index.

    Only the columns needed for tile selection are read; the geometry blob
    column is skipped. The full CSV index (~798 MB) is never downloaded.
    """
    import pyarrow.parquet as pq

    dest = cache_dir / "aef_index.parquet"
    info = client.download_to_cache(INDEX_OBJECT, dest)
    table = pq.read_table(
        dest,
        columns=[
            "crs", "path", "year", "utm_zone",
            "utm_west", "utm_south", "utm_east", "utm_north",
            "wgs84_west", "wgs84_south", "wgs84_east", "wgs84_north",
        ],
    )
    rows = table.to_pylist()
    info["rows"] = len(rows)
    info["object"] = f"gs://{BUCKET}/{INDEX_OBJECT}"
    return rows, info


def tiles_intersecting(
    rows: list[dict], year: int, zone: int,
    west: float, south: float, east: float, north: float,
) -> list[dict]:
    """Index rows for one year/UTM zone whose UTM bounds intersect a window."""
    zone_label = f"{zone}N"
    hits = [
        r for r in rows
        if r["year"] == year
        and r["utm_zone"] == zone_label
        and r["utm_west"] < east and r["utm_east"] > west
        and r["utm_south"] < north and r["utm_north"] > south
    ]
    hits.sort(key=lambda r: (r["utm_south"], r["utm_west"]))
    return hits


# --------------------------------------------------------------------------
# Visualisation (neutral; fixed scales shared by every region/year)
# --------------------------------------------------------------------------
# Sequential intensity ramp: deep slate -> teal -> pale amber. Used only for
# angular-change magnitude; it encodes no land-cover meaning.
_CHANGE_RAMP = np.array(
    [
        [13, 27, 46],
        [16, 68, 92],
        [18, 116, 120],
        [64, 160, 128],
        [168, 196, 110],
        [240, 214, 130],
        [252, 240, 200],
    ],
    dtype=np.float64,
)


# Fixed display palette for pooled PCA scores. Rows are PC1/PC2/PC3 after
# the pooled 2-98 percentile stretch; columns are output R/G/B. The matrix
# deliberately maps the sample geometry into deep indigo, teal and amber
# (water-like embedding neighbourhoods read sky blue in this sample) instead
# of assigning PC axes directly to saturated RGB. It is a display transform
# only: every region/year uses the same matrix and it has no physical or
# land-cover meaning.
_PCA_PALETTE_MATRIX = np.array(
    [
        [0.267, 0.014, 0.184],
        [0.617, 0.769, -0.008],
        [0.000, 0.313, 0.883],
    ],
    dtype=np.float64,
)
_PCA_PALETTE_OFFSET = np.array([-0.024, -0.030, -0.050], dtype=np.float64)


def pca_palette_rgb(t: np.ndarray) -> np.ndarray:
    """Normalized pooled PC1-PC3 scores in [0,1] -> indigo/teal/amber RGB."""
    rgb = np.clip(t, 0.0, 1.0) @ _PCA_PALETTE_MATRIX + _PCA_PALETTE_OFFSET
    return np.clip(np.round(np.clip(rgb, 0.0, 1.0) * 255), 0, 255).astype(
        np.uint8
    )


def _ramp_lookup(t: np.ndarray) -> np.ndarray:
    """t in [0,1] -> RGB via piecewise-linear ramp interpolation."""
    pos = np.clip(t, 0.0, 1.0) * (len(_CHANGE_RAMP) - 1)
    lo = np.floor(pos).astype(int)
    hi = np.minimum(lo + 1, len(_CHANGE_RAMP) - 1)
    frac = (pos - lo)[..., None]
    rgb = _CHANGE_RAMP[lo] * (1 - frac) + _CHANGE_RAMP[hi] * frac
    return np.clip(np.round(rgb), 0, 255).astype(np.uint8)


def save_image(rgba_north_up: np.ndarray, path: Path) -> dict:
    """Save a smooth 960px WebP display asset from the 160px data grid.

    Lanczos interpolation is display-only and does not create new data; the
    manifest/provenance keep the native overview grid and pixel size explicit.
    """
    img = Image.fromarray(rgba_north_up, mode="RGBA")
    if UPSCALE != 1:
        img = img.resize(
            (img.width * UPSCALE, img.height * UPSCALE), Image.LANCZOS
        )
    img.save(path, format="WEBP", quality=84, method=6)
    data = path.read_bytes()
    return {
        "file": path.name,
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "width": img.width,
        "height": img.height,
    }


# --------------------------------------------------------------------------
# Main build
# --------------------------------------------------------------------------
@dataclass
class RegionYear:
    region_id: str
    year: int
    raw: np.ndarray          # (H, W, 64) int8, row 0 = south
    valid: np.ndarray        # (H, W) bool
    vectors: np.ndarray      # (H, W, 64) float32 de-quantized, unit-normalized
    source_objects: list     # provenance dicts
    nodata_violations: int
    mean_norm_before_renorm: float


def window_for_region(region: dict, pixel_m: float) -> dict:
    """Snap the region centre to the overview grid; return UTM window."""
    zone = region["utmZone"]
    cx, cy = lonlat_to_utm(region["center"][0], region["center"][1], zone)
    half = WINDOW_M / 2
    west = round((cx - half) / pixel_m) * pixel_m
    south = round((cy - half) / pixel_m) * pixel_m
    east, north = west + WINDOW_M, south + WINDOW_M
    corners = [
        utm_to_lonlat(west, south, zone),
        utm_to_lonlat(east, south, zone),
        utm_to_lonlat(east, north, zone),
        utm_to_lonlat(west, north, zone),
    ]
    lons = [c[0] for c in corners]
    lats = [c[1] for c in corners]
    return {
        "west": west, "south": south, "east": east, "north": north,
        "boundsWgs84": [min(lons), min(lats), max(lons), max(lats)],
        "crs": f"EPSG:{32600 + zone}",
    }


def extract_region_year(
    client: GcsClient, rows: list[dict], region: dict, window: dict,
    year: int, overview_pixels: int, pixel_m: float,
) -> RegionYear:
    grid = int(WINDOW_M // pixel_m)
    hits = tiles_intersecting(
        rows, year, region["utmZone"],
        window["west"], window["south"], window["east"], window["north"],
    )
    if not hits:
        raise RuntimeError(f"{region['id']} {year}: no COG tiles intersect window")
    raw = np.full((grid, grid, BANDS), NODATA, dtype=np.int8)
    coverage = np.zeros((grid, grid), dtype=np.int32)
    sources = []
    for hit in hits:
        object_name = hit["path"].removeprefix(f"gs://{BUCKET}/")
        meta = client.object_metadata(object_name)
        cog = read_cog_overview(client, object_name, overview_pixels)
        # Cross-check header georeferencing against the index row: origin is
        # the south-west corner, full-res step +10 m in both axes.
        t = cog.transform
        if not (
            abs(t[0] - FULL_RES_PIXEL_M) < 1e-9
            and abs(t[5] - FULL_RES_PIXEL_M) < 1e-9
            and abs(t[3] - hit["utm_west"]) < 1e-6
            and abs(t[7] - hit["utm_south"]) < 1e-6
        ):
            raise ValueError(
                f"{object_name}: header transform {t} disagrees with index "
                f"bounds west={hit['utm_west']} south={hit['utm_south']}"
            )
        # Overlap of this COG with the window, in overview pixels.
        ox0 = int(round((max(window["west"], hit["utm_west"]) - hit["utm_west"]) / pixel_m))
        ox1 = int(round((min(window["east"], hit["utm_east"]) - hit["utm_west"]) / pixel_m))
        oy0 = int(round((max(window["south"], hit["utm_south"]) - hit["utm_south"]) / pixel_m))
        oy1 = int(round((min(window["north"], hit["utm_north"]) - hit["utm_south"]) / pixel_m))
        wx0 = int(round((max(window["west"], hit["utm_west"]) - window["west"]) / pixel_m))
        wy0 = int(round((max(window["south"], hit["utm_south"]) - window["south"]) / pixel_m))
        h, w = oy1 - oy0, ox1 - ox0
        raw[wy0 : wy0 + h, wx0 : wx0 + w] = cog.raw[oy0:oy1, ox0:ox1]
        coverage[wy0 : wy0 + h, wx0 : wx0 + w] += 1
        sources.append({
            "object": hit["path"],
            "year": year,
            "utmZone": hit["utm_zone"],
            "crs": hit["crs"],
            "utmBounds": [hit["utm_west"], hit["utm_south"],
                          hit["utm_east"], hit["utm_north"]],
            "wgs84Bounds": [hit["wgs84_west"], hit["wgs84_south"],
                            hit["wgs84_east"], hit["wgs84_north"]],
            "objectSizeBytes": meta["size"],
            "md5Hash": meta["md5Hash"],
            "crc32c": meta["crc32c"],
            "objectUpdated": meta["updated"],
            "overviewPixels": overview_pixels,
            "fetchedRanges": cog.fetched_ranges,
            "windowOverlapOverviewPixels": {
                "cogX0": ox0, "cogY0FromSouth": oy0, "width": w, "height": h,
            },
        })
        print(f"  {region['id']} {year}: {object_name} "
              f"({meta['size']/1e9:.2f} GB object, fetched "
              f"{sum(r['bytes'] for r in cog.fetched_ranges)/1e6:.1f} MB)",
              flush=True)
    if not np.all(coverage == 1):
        raise RuntimeError(
            f"{region['id']} {year}: window coverage is not exactly 1 everywhere "
            f"(min={coverage.min()}, max={coverage.max()})"
        )
    valid = valid_mask(raw)
    dq = dequantize(raw)
    norms = np.linalg.norm(dq[valid], axis=-1) if valid.any() else np.array([])
    vectors = unit_normalize(dq)
    return RegionYear(
        region_id=region["id"], year=year, raw=raw, valid=valid,
        vectors=vectors, source_objects=sources,
        nodata_violations=nodata_violations(raw),
        mean_norm_before_renorm=float(norms.mean()) if norms.size else 0.0,
    )


def pooled_pca(samples: list[RegionYear]) -> dict:
    """PCA basis pooled over every valid pixel of every region/year, so the
    RGB encoding is comparable across all embedding images."""
    blocks = [s.vectors[s.valid] for s in samples]
    data = np.concatenate(blocks, axis=0).astype(np.float64)
    mean = data.mean(axis=0)
    centered = data - mean
    cov = (centered.T @ centered) / (len(data) - 1)
    eigenvalues, eigenvectors = np.linalg.eigh(cov)
    order = np.argsort(eigenvalues)[::-1]
    eigenvalues = eigenvalues[order]
    components = eigenvectors[:, order].T  # rows = PC1..PC64
    # Deterministic sign convention: largest-|loading| entry positive.
    for i in range(components.shape[0]):
        pivot = np.argmax(np.abs(components[i]))
        if components[i, pivot] < 0:
            components[i] = -components[i]
    scores = centered @ components[:3].T
    stretch = np.quantile(scores, [0.02, 0.98], axis=0)  # (2, 3)
    total = eigenvalues.sum()
    return {
        "mean": mean,
        "components": components[:3],
        "explainedVarianceRatio": (eigenvalues[:3] / total).tolist(),
        "stretchPercentiles": [2, 98],
        "stretchLow": stretch[0],
        "stretchHigh": stretch[1],
        "pooledValidPixels": int(len(data)),
    }


def embedding_rgba(sample: RegionYear, pca: dict) -> np.ndarray:
    """North-up RGBA from pooled PC1-PC3 through the fixed display palette."""
    scores = (sample.vectors.astype(np.float64) - pca["mean"]) @ pca["components"].T
    t = (scores - pca["stretchLow"]) / (pca["stretchHigh"] - pca["stretchLow"])
    rgb = pca_palette_rgb(t)
    rgba = np.zeros((*sample.valid.shape, 4), dtype=np.uint8)
    rgba[..., :3] = rgb
    rgba[..., 3] = np.where(sample.valid, 255, 0)
    return rgba[::-1]  # raster row 0 is south; flip to north-up


def change_rgba(angle_deg: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """North-up RGBA angular-change intensity on the fixed 0..60 deg scale."""
    rgb = _ramp_lookup(angle_deg / CHANGE_SCALE_MAX_DEG)
    rgba = np.zeros((*valid.shape, 4), dtype=np.uint8)
    rgba[..., :3] = rgb
    rgba[..., 3] = np.where(valid, 255, 0)
    return rgba[::-1]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output-dir",
        default=str(Path(__file__).resolve().parents[2]
                    / "public" / "data" / "earth-intelligence"),
        help="where manifest.json, provenance.json and PNGs are written",
    )
    parser.add_argument(
        "--cache-dir",
        default=str(Path.home() / ".cache" / "sciencepedia-alphaearth"),
        help="cache for the downloaded index parquet",
    )
    parser.add_argument("--years", nargs="+", type=int, default=DEFAULT_YEARS)
    parser.add_argument("--overview-pixels", type=int, default=OVERVIEW_PIXELS)
    parser.add_argument(
        "--regions", nargs="+", default=None,
        help="subset of region ids (default: all)",
    )
    args = parser.parse_args(argv)

    started = time.time()
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    cache_dir = Path(args.cache_dir)
    pixel_m = FULL_RES_PIXEL_M * COG_PIXELS / args.overview_pixels
    grid = int(WINDOW_M // pixel_m)
    regions = [r for r in REGIONS if not args.regions or r["id"] in args.regions]
    if not regions:
        parser.error("no matching regions")

    client = GcsClient()
    print("Loading index (cached after first download)...", flush=True)
    rows, index_info = load_index_rows(cache_dir, client)
    print(f"Index: {index_info['rows']} rows, {index_info['bytes']} bytes, "
          f"sha256={index_info['sha256'][:16]}...", flush=True)

    windows = {r["id"]: window_for_region(r, pixel_m) for r in regions}
    samples: dict[tuple[str, int], RegionYear] = {}
    for region in regions:
        for year in args.years:
            samples[(region["id"], year)] = extract_region_year(
                client, rows, region, windows[region["id"]], year,
                args.overview_pixels, pixel_m,
            )

    pca = pooled_pca(list(samples.values()))
    print(f"PCA explained variance PC1-3: "
          f"{[round(v, 4) for v in pca['explainedVarianceRatio']]}", flush=True)

    asset_records = []
    manifest_regions = []
    provenance_regions = []
    for region in regions:
        window = windows[region["id"]]
        years_out = []
        prov_years = []
        for year in args.years:
            s = samples[(region["id"], year)]
            fname = f"{region['id']}-{year}-embedding.webp"
            rec = save_image(embedding_rgba(s, pca), output_dir / fname)
            rec["path"] = f"/data/earth-intelligence/{fname}"
            asset_records.append(rec)
            years_out.append({
                "year": year,
                "embeddingImage": rec["path"],
                "validFraction": float(s.valid.mean()),
                "validPixels": int(s.valid.sum()),
                "totalPixels": int(s.valid.size),
                "sourceObjects": [o["object"] for o in s.source_objects],
            })
            prov_years.append({
                "year": year,
                "embeddingImage": rec,
                "validPixels": int(s.valid.sum()),
                "totalPixels": int(s.valid.size),
                "validFraction": float(s.valid.mean()),
                "nodataInvariantViolations": s.nodata_violations,
                "meanDequantizedNormBeforeRenormalization":
                    s.mean_norm_before_renorm,
                "sourceObjects": s.source_objects,
            })

        comparisons_out = []
        prov_comparisons = []
        pairs = [(args.years[i], args.years[j])
                 for i in range(len(args.years))
                 for j in range(i + 1, len(args.years))]
        for from_year, to_year in pairs:
            a = samples[(region["id"], from_year)]
            b = samples[(region["id"], to_year)]
            both = a.valid & b.valid
            cos, angle = cosine_and_angle(a.vectors, b.vectors)
            stats = summary_stats(cos[both], angle[both])
            # 2x2 block aggregation (sum + re-normalize) at 2x pixel size.
            agg_a, agg_valid_a = aggregate_blocks(a.vectors, a.valid, 2)
            agg_b, agg_valid_b = aggregate_blocks(b.vectors, b.valid, 2)
            agg_both = agg_valid_a & agg_valid_b
            agg_cos, agg_angle = cosine_and_angle(agg_a, agg_b)
            agg_stats = summary_stats(agg_cos[agg_both], agg_angle[agg_both])
            fname = f"{region['id']}-{from_year}-{to_year}-change.webp"
            rec = save_image(change_rgba(angle, both), output_dir / fname)
            rec["path"] = f"/data/earth-intelligence/{fname}"
            asset_records.append(rec)
            comparisons_out.append({
                "fromYear": from_year,
                "toYear": to_year,
                "changeImage": rec["path"],
                "meanCosine": stats["meanCosine"],
                "medianCosine": stats["medianCosine"],
                "meanAngularDegrees": stats["meanAngularDegrees"],
                "medianAngularDegrees": stats["medianAngularDegrees"],
                "p90AngularDegrees": stats["p90AngularDegrees"],
                "validPixels": stats["validPixels"],
                "validFraction": float(both.mean()),
                "cosineQuantiles": stats["cosineQuantiles"],
                "angularQuantilesDegrees": stats["angularQuantilesDegrees"],
                "fractionAngularAbove15Degrees":
                    stats["fractionAngularAbove15Degrees"],
                "fractionAngularAbove30Degrees":
                    stats["fractionAngularAbove30Degrees"],
                "aggregated2x2": {
                    "pixelSizeMeters": pixel_m * 2,
                    **agg_stats,
                    "validFraction": float(agg_both.mean()),
                },
            })
            prov_comparisons.append({
                "fromYear": from_year, "toYear": to_year,
                "changeImage": rec, **stats,
                "validFraction": float(both.mean()),
                "aggregated2x2": agg_stats,
            })

        manifest_regions.append({
            "id": region["id"],
            "nameVi": region["nameVi"],
            "nameEn": region["nameEn"],
            "center": region["center"],
            "boundsWgs84": window["boundsWgs84"],
            "boundsUtm": [window["west"], window["south"],
                          window["east"], window["north"]],
            "crs": window["crs"],
            "descriptionVi": region["descriptionVi"],
            "descriptionEn": region["descriptionEn"],
            "years": years_out,
            "comparisons": comparisons_out,
        })
        provenance_regions.append({
            "id": region["id"],
            "center": region["center"],
            "boundsWgs84": window["boundsWgs84"],
            "boundsUtm": [window["west"], window["south"],
                          window["east"], window["north"]],
            "crs": window["crs"],
            "years": prov_years,
            "comparisons": prov_comparisons,
        })

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    method = {
        "overviewPixels": args.overview_pixels,
        "overviewFactor": COG_PIXELS // args.overview_pixels,
        "pixelSizeMeters": pixel_m,
        "windowMeters": WINDOW_M,
        "gridWidth": grid,
        "gridHeight": grid,
        "imageWidth": grid * UPSCALE,
        "imageHeight": grid * UPSCALE,
        "imageUpscaleLanczos": UPSCALE,
        "imageFormat": "WebP quality 84",
        "bands": BANDS,
        "bandNames": "A00..A63",
        "nodata": NODATA,
        "dequantization": "sign(v) * (v / 127.5)^2, then unit-normalized",
        "overviewNote": (
            "COG overview pixels are the dataset's own correctly aggregated "
            "embeddings (mean of full-resolution vectors, re-normalized to "
            "unit length, then re-quantized to int8); no additional spatial "
            "aggregation is applied at the native overview grid."
        ),
        "aggregation2x2": (
            "Block statistics sum the de-quantized unit vectors of each "
            "2x2 block and re-normalize before computing cosine similarity; "
            "a block is used only if all 4 pixels are valid in both years."
        ),
        "changeMetric": (
            "Per-pixel cosine similarity between the 64-dimensional annual "
            "embeddings; angular difference = arccos(cosine) in degrees. "
            "Larger angle = embedding changed more. This is a neutral "
            "geometric measure, not a land-cover classification."
        ),
        "embeddingImage": (
            "First three principal components of the embedding, with the "
            "PCA basis and 2-98 percentile stretch pooled over all regions "
            "and years in this sample, then mapped through one fixed "
            "indigo-teal-amber display palette matrix recorded in "
            "provenance. Colours are comparable between images, but are a "
            "visualisation of embedding geometry, not a satellite "
            "photograph and not a classification."
        ),
        "pcaPalette": "indigo-teal-amber fixed matrix v1",
        "pcaExplainedVarianceRatio": pca["explainedVarianceRatio"],
        "pcaPooledValidPixels": pca["pooledValidPixels"],
        "pcaStretchPercentiles": pca["stretchPercentiles"],
        "changeImageScaleDegrees": [0.0, CHANGE_SCALE_MAX_DEG],
        "changeImage": (
            "Angular-change intensity on a fixed 0-60 degree scale shared "
            "by every region and year pair; transparent = NoData in either "
            "year. North is up in every image."
        ),
        "tileSelection": (
            "COG tiles intersecting each window were identified from the "
            "official aef_index.parquet (UTM bounds), then only the COG "
            "header and the overview tile byte range were fetched over "
            "HTTPS range requests. Windows crossing COG boundaries are "
            "mosaicked from every intersecting tile."
        ),
        "limitations": [
            "160 m overview pixels summarise 16x16 blocks of the 10 m embeddings; small features are averaged away.",
            "Embedding change is not by itself evidence of any specific land-cover change; no classification was performed.",
            "Annual embeddings integrate a whole year of observations; within-year timing of change cannot be read from these images.",
            "PCA colours are relative to this five-region sample and have no fixed physical meaning.",
        ],
    }
    manifest = {
        "version": 1,
        "generatedAt": generated_at,
        "attribution": ATTRIBUTION,
        "license": "CC BY 4.0",
        "source": {
            "dataset": "AlphaEarth Foundations Satellite Embedding V1 Annual",
            "bucket": f"gs://{BUCKET}",
            "docs": "https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_SATELLITE_EMBEDDING_V1_ANNUAL",
            "indexObject": f"gs://{BUCKET}/{INDEX_OBJECT}",
        },
        "method": method,
        "regions": manifest_regions,
    }
    provenance = {
        "version": 1,
        "generatedAt": generated_at,
        "attribution": ATTRIBUTION,
        "license": "CC BY 4.0",
        "index": index_info,
        "method": method,
        "pca": {
            "mean": pca["mean"].tolist(),
            "components": pca["components"].tolist(),
            "explainedVarianceRatio": pca["explainedVarianceRatio"],
            "stretchPercentiles": pca["stretchPercentiles"],
            "stretchLow": pca["stretchLow"].tolist(),
            "stretchHigh": pca["stretchHigh"].tolist(),
            "pooledValidPixels": pca["pooledValidPixels"],
            "signConvention": "largest absolute loading of each component is positive",
            "paletteName": "indigo-teal-amber fixed matrix v1",
            "paletteMatrixRowsPc1Pc2Pc3": _PCA_PALETTE_MATRIX.tolist(),
            "paletteOffsetRgb": _PCA_PALETTE_OFFSET.tolist(),
        },
        "regions": provenance_regions,
        "assets": asset_records,
        "totalBytesDownloadedThisRun": client.bytes_downloaded,
        "elapsedSeconds": round(time.time() - started, 1),
    }
    (output_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (output_dir / "provenance.json").write_text(
        json.dumps(provenance, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    total_asset_bytes = sum(r["bytes"] for r in asset_records)
    print(f"Wrote {len(asset_records)} WebP images ({total_asset_bytes} bytes), "
          f"manifest.json and provenance.json to {output_dir}")
    print(f"Downloaded {client.bytes_downloaded/1e6:.1f} MB this run "
          f"(index served from cache: {index_info['fromCache']}); "
          f"elapsed {time.time()-started:.0f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
