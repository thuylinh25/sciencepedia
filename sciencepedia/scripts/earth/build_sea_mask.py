"""Mặt nạ làm mờ Landsat ở Biển Đông và vịnh Thái Lan cho /earth-explorer.

Chạy:  python scripts/earth/build_sea_mask.py --cache <thư mục tạm>   (cần numpy, scipy, pillow)

Vì sao cần: bản ghép Landsat của NASA gồm từng cảnh chụp rời; ra khơi hết cảnh là
đứt, để lại cạnh thẳng và viền trắng giữa biển. Khoét bằng khung chữ nhật chỉ dời
đường cắt đi chỗ khác. Mặt nạ này cho Landsat mờ dần theo khoảng cách tới bờ, nhường
chỗ cho Blue Marble. Độ đục của ảnh = phần Landsat bị ẨN; về 0 ở mép khung để ngoài
vùng này Landsat giữ nguyên.
"""

from __future__ import annotations

import argparse
import json
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
DATA = ROOT / "public/data/earth-explorer"
# Tây, nam, đông, bắc; khớp SEA_MASK_BOUNDS trong src/lib/earth-explorer/reefs.ts.
BOUNDS = (99.0, 3.0, 121.0, 20.0)
STEP = 0.0125
# Hẹp thôi: ngoài dải nước ven bờ, Landsat sẫm hơn hẳn Blue Marble và hay dính mây, để rộng là
# thành viền đen dọc bờ và mảng xám quanh Lý Sơn.
SOLID_KM, GONE_KM = 1, 7
EDGE_DEGREES = 1.5
# Đảo nhỏ của Hoàng Sa, Trường Sa đã có ảnh Sentinel-2: đừng kéo mảng Landsat về quanh chúng.
REEFS = (111.0, 7.2, 116.86, 17.2)
REEF_ISLAND_KM2 = 5
# Côn Đảo, Lý Sơn cũng vậy (ISLANDS ở build_reefs.py): bỏ hẳn Landsat ở đó.
SENTINEL_BOXES = [(106.4, 8.5, 106.9, 8.9), (109.0, 15.3, 109.25, 15.5)]
# Đảo xa bờ không có trong Natural Earth 1:10 triệu (kinh độ, vĩ độ).
EXTRA_ISLANDS = {"Thổ Chu": (103.47, 9.3), "Cồn Cỏ": (107.34, 17.16), "Long Châu": (107.16, 20.62), "Hòn Trứng Lớn": (106.13, 8.6), "Hòn Hải": (109.13, 9.98)}


def area_km2(ring: np.ndarray) -> float:
    x = ring[:, 0] * 111.32 * np.cos(np.radians(ring[:, 1].mean()))
    y = ring[:, 1] * 110.57
    return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2


def smoothstep(value: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    west, south, east, north = BOUNDS
    margin = 0.5  # đất ngay ngoài khung vẫn che chở phần biển trong khung
    width, height = round((east - west + 2 * margin) / STEP), round((north - south + 2 * margin) / STEP)
    land = Image.new("1", (width, height))
    draw = ImageDraw.Draw(land)
    for ring in rings(args.cache):
        x, y = ring.mean(0)
        if REEFS[0] < x < REEFS[2] and REEFS[1] < y < REEFS[3] and area_km2(ring) < REEF_ISLAND_KM2:
            continue
        if any(w < x < e and s < y < n for w, s, e, n in SENTINEL_BOXES):
            continue
        points = [((lon - west + margin) / STEP, (north + margin - lat) / STEP) for lon, lat in ring]
        draw.polygon(points, fill=1, outline=1)
    for lon, lat in EXTRA_ISLANDS.values():
        x, y = (lon - west + margin) / STEP, (north + margin - lat) / STEP
        draw.ellipse([x - 1, y - 1, x + 1, y + 1], fill=1)
    away = nd.distance_transform_edt(~np.array(land), sampling=STEP * 110)
    cut = round(margin / STEP)
    away = away[cut:-cut, cut:-cut]
    rows, cols = np.mgrid[: away.shape[0], : away.shape[1]]
    edge = np.minimum.reduce([rows, cols, away.shape[0] - 1 - rows, away.shape[1] - 1 - cols]) * STEP
    hidden = smoothstep(away, SOLID_KM, GONE_KM) * smoothstep(edge, 0, EDGE_DEGREES)
    alpha = np.round(hidden * 255).astype(np.uint8)
    image = np.zeros((*alpha.shape, 2), np.uint8)
    image[..., 1] = alpha
    path = DATA / "sea-mask.webp"
    Image.fromarray(image, "LA").convert("RGBA").save(path, lossless=True, method=6)
    print(alpha.shape, round(path.stat().st_size / 1024), "KB →", path)


def rings(cache: Path):
    """Đường bờ gốc 1:10 triệu; `countries.json` đã rút gọn, mất nhiều đảo nhỏ."""
    for name in ("ne_10m_land", "ne_10m_minor_islands"):
        path = cache / f"{name}.geojson"
        if not path.exists():
            path.write_bytes(urllib.request.urlopen(f"{NE}{name}.geojson", timeout=60).read())
        for feature in json.loads(path.read_text(encoding="utf8"))["features"]:
            shape = feature["geometry"]
            for polygon in shape["coordinates"] if shape["type"] == "MultiPolygon" else [shape["coordinates"]]:
                yield np.array(polygon[0], float)[:, :2]


if __name__ == "__main__":
    main()
