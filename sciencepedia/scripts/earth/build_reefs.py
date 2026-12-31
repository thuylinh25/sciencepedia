"""Ảnh rạn san hô và đảo nhỏ ngoài khơi Việt Nam cho /earth-explorer.

Chạy:  python -m venv venv && venv/bin/pip install numpy scipy pillow rasterio
       python scripts/earth/build_reefs.py --cache <thư mục tạm> [--region <tên>] [--write]

Vì sao cần: bản ghép Landsat 30 m của NASA gần như trống ở hai quần đảo này, nên
phóng gần chỉ thấy bóng đáy biển của Blue Marble. Script lấy ảnh màu thật
Sentinel-2 L2A (Copernicus, dữ liệu mở) từ kho công khai trên AWS, chồng nhiều
ngày chụp để bỏ mây, rồi CHỈ giữ rạn và đảo; biển sâu để trong suốt cho nền cũ
hiện ra. Không vẽ thêm gì: mọi điểm ảnh đều là điểm ảnh vệ tinh, chỉ có độ trong
suốt là do script tính.

Côn Đảo và Lý Sơn cũng lấy từ đây (ISLANDS): Landsat đứt cảnh ngang Côn Đảo và phủ
mây mỏng quanh Lý Sơn. Đảo núi không có vành rạn để nhận, nên giữ đất rồi mờ dần ra khơi.

Ô ảnh theo đúng lưới GIBS (xem src/lib/earth-explorer/gibs.ts).
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="40", GDAL_HTTP_CONNECTTIMEOUT="10")

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import Window, from_bounds
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/data/earth-explorer/reefs"
INDEX = ROOT / "src/lib/earth-explorer/reef-tiles.generated.json"
STAC = "https://earth-search.aws.element84.com/v1/search"
REGIONS = {
    "hoang-sa": ([111.0, 15.6, 113.0, 17.2], 0.0015),
    "truong-sa": ([111.4, 7.2, 116.8, 11.9], 0.002),
}
ISLANDS = {
    "con-dao": [106.48, 8.58, 106.80, 8.82],
    "ly-son": [109.06, 15.33, 109.17, 15.46],
}
PIXELS = 512
DEEPEST, SHALLOWEST = 11, 7


def post(body: dict) -> dict:
    headers = {"Content-Type": "application/json", "User-Agent": "reef-tiles"}
    for attempt in range(5):
        try:
            request = urllib.request.Request(STAC, json.dumps(body).encode(), headers)
            return json.load(urllib.request.urlopen(request, timeout=40))
        except Exception as error:  # noqa: BLE001 - máy chủ STAC hay trả 502
            last = error
            time.sleep(1 + attempt)
    raise last


def find_scenes(box: list[float], per_cell: int, pool: ThreadPoolExecutor) -> list[dict]:
    """Các cảnh ít mây nhất của từng ô lưới MGRS.

    Hỏi theo ô 0,8° một, không hỏi cả vùng: sắp theo mây thì `next` của STAC
    không trả trang sau, và vài ô trời quang chiếm hết 100 kết quả.
    """

    def ask(corner: tuple[float, float]) -> list[dict]:
        x, y = corner
        return post({
            "collections": ["sentinel-2-l2a"],
            "bbox": [x, y, min(box[2], x + 0.8), min(box[3], y + 0.8)],
            "query": {"eo:cloud_cover": {"lt": 40}, "s2:nodata_pixel_percentage": {"lt": 70}},
            "sortby": [{"field": "properties.eo:cloud_cover", "direction": "asc"}],
            "limit": 100,
            "fields": {
                "include": ["id", "bbox", "properties.eo:cloud_cover", "properties.grid:code", "properties.datetime", "assets.visual.href"],
                "exclude": ["links", "geometry"],
            },
        })["features"]

    corners = [(x, y) for x in np.arange(box[0], box[2], 0.8) for y in np.arange(box[1], box[3], 0.8)]
    found = {item["id"]: item for page in pool.map(ask, corners) for item in page}
    cells: dict[str, list[dict]] = {}
    for item in sorted(found.values(), key=lambda f: (f["properties"]["eo:cloud_cover"], f["id"])):
        cells.setdefault(item["properties"]["grid:code"], []).append(
            {"bbox": item["bbox"], "href": item["assets"]["visual"]["href"], "cell": item["properties"]["grid:code"],
             "year": item["properties"]["datetime"][:4]}
        )
    return [scene for group in cells.values() for scene in group[:per_cell]]


def read(href: str, box: list[float], step: float) -> np.ndarray | None:
    width, height = round((box[2] - box[0]) / step), round((box[3] - box[1]) / step)
    for attempt in range(4):
        try:
            with rasterio.open("/vsicurl/" + href) as src:
                area = from_bounds(*transform_bounds("EPSG:4326", src.crs, *box, densify_pts=21), src.transform)
                x0, y0 = max(0, int(area.col_off) - 4), max(0, int(area.row_off) - 4)
                x1 = min(src.width, int(area.col_off + area.width) + 5)
                y1 = min(src.height, int(area.row_off + area.height) + 5)
                if x1 <= x0 or y1 <= y0:
                    return None
                window = Window(x0, y0, x1 - x0, y1 - y0)
                # Đọc ở cỡ gần cỡ đích: GDAL tự lấy bản thu nhỏ có sẵn trong tệp.
                shrink = max(1, step * 111_320 / 10)
                shape = (3, max(1, int(window.height / shrink)), max(1, int(window.width / shrink)))
                pixels = src.read(window=window, out_shape=shape, resampling=Resampling.average)
                scale = src.transform.scale(window.width / shape[2], window.height / shape[1])
                out = np.zeros((3, height, width), np.uint8)
                reproject(
                    pixels, out,
                    src_transform=src.window_transform(window) * scale, src_crs=src.crs,
                    dst_transform=from_origin(box[0], box[3], step, step), dst_crs="EPSG:4326",
                    src_nodata=0, dst_nodata=0, resampling=Resampling.bilinear,
                )
                return out
        except Exception as error:  # noqa: BLE001
            last = error
            time.sleep(attempt)
    raise RuntimeError(f"không đọc được {href}: {last}")


def covers(outer: list[float], inner: list[float]) -> bool:
    return outer[0] <= inner[0] and outer[1] <= inner[1] and outer[2] >= inner[2] and outer[3] >= inner[3]


def composite(box: list[float], step: float, scenes: list[dict], pool: ThreadPoolExecutor) -> np.ndarray | None:
    cells: dict[str, list[dict]] = {}
    for s in scenes:
        if not (s["bbox"][2] < box[0] or s["bbox"][0] > box[2] or s["bbox"][3] < box[1] or s["bbox"][1] > box[3]):
            cells.setdefault(s["cell"], []).append(s)
    # Đọc trước ô MGRS phủ trọn khung; còn chỗ nào dưới ba lần chụp thì mới đọc
    # các ô kề. Không cắt cứng số cảnh: cảnh xếp theo ô, cắt là mất trắng cả ô.
    groups = sorted(cells.values(), key=lambda g: -max(covers(s["bbox"], box) for s in g))
    first = groups[:1] if groups and any(covers(s["bbox"], box) for s in groups[0]) else groups
    stack: list[np.ndarray] = []
    for batch in (first, groups[len(first):]):
        hrefs = [s["href"] for group in batch for s in group]
        stack += [a for a in pool.map(lambda href: read(href, box, step), hrefs) if a is not None and a.any()]
        if stack and sum((a.max(0) > 0).astype(np.uint8) for a in stack).min() >= 3:
            break
    if not stack:
        return None
    pixels = np.stack(stack)
    seen = pixels.max(1) > 0
    count = seen.sum(0)
    pixels = np.where(seen[:, None], np.minimum(pixels, 254), 255).astype(np.uint8)
    pixels.sort(0)
    # Phân vị 40, không phải trung vị: mây luôn sáng hơn cảnh quang.
    rank = np.maximum(0, (count - 1) * 0.4).astype(int)
    out = np.take_along_axis(pixels, np.broadcast_to(rank, (1, 3) + rank.shape), 0)[0]
    out[:, count == 0] = 0
    return out


def survey(
    box: list[float], step: float, scenes: list[dict], reads: ThreadPoolExecutor, cuts: ThreadPoolExecutor
) -> np.ndarray:
    """Bản thô của cả vùng, ghép theo khối 400 px để khỏi giữ mọi cảnh trong RAM."""
    side = 400
    width, height = round((box[2] - box[0]) / step), round((box[3] - box[1]) / step)
    out = np.zeros((3, height, width), np.uint8)

    def fill(at: tuple[int, int]) -> None:
        col, row = at
        w, h = min(side, width - col), min(side, height - row)
        north, west = box[3] - row * step, box[0] + col * step
        block = composite([west, north - h * step, west + w * step, north], step, scenes, reads)
        if block is not None:
            out[:, row:row + h, col:col + w] = block

    list(cuts.map(fill, [(c, r) for r in range(0, height, side) for c in range(0, width, side)]))
    return out


def tile_box(level: int, x: int, y: int) -> list[float]:
    size = 288 / 2**level
    return [-180 + x * size, 90 - (y + 1) * size, -180 + (x + 1) * size, 90 - y * size]


def smoothstep(value: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def reef_alpha(pixels: np.ndarray, metres: float) -> np.ndarray:
    """Độ đục: 1 ở rạn và đảo, 0 ở biển sâu.

    Dựa vào HIỆU kênh màu, không dựa vào độ sáng: nắng loá và mây mỏng cộng đều
    cả ba kênh nên hiệu không đổi, còn nước nông trên cát thì lục trội hẳn đỏ.
    """
    red, green, blue = (nd.gaussian_filter(c.astype(np.float32), 0.7) for c in pixels)
    shallow = smoothstep(green - red, 18, 48)
    bank = 0.85 * smoothstep(blue - red, 62, 105)
    alpha = np.maximum(shallow, bank)
    # Vệt lẻ (bọt sóng, mây sót) không phải rạn: mỗi mảng phải đủ rộng và có lõi rõ.
    labels, count = nd.label(alpha > 0.15, np.ones((3, 3)))
    if count:
        ids = np.arange(1, count + 1)
        area = nd.sum_labels(np.ones_like(alpha), labels, ids) * metres**2
        core = nd.maximum(alpha, labels, ids)
        keep = np.concatenate([[False], (area > 25_000) & (core > 0.6)])
        near = nd.binary_dilation(keep[labels], iterations=2)
        alpha = np.where(near, alpha, 0)
    # Cát, cây và đường băng trên đảo không "lục trội đỏ". Cát và cây ấm màu hơn
    # nước (đỏ hoặc lục vượt lam); mây sót thì xám nên không lọt. Chỉ nhận ở sát rạn.
    if (alpha >= 0.5).any():
        beside = nd.distance_transform_edt(alpha < 0.5) * metres < 1_200
        warm = (np.maximum(red, green) - blue > 8) & (np.maximum(red, green) > 45) & beside
        solid = nd.binary_closing(np.pad((alpha > 0.5) | warm, 4), iterations=3)[4:-4, 4:-4]
        # Lỗ nhỏ còn lại (đường băng, vụng kín) lấp luôn; vụng lớn để nền biển hiện ra.
        holes, count = nd.label(~solid)
        if count:
            area = nd.sum_labels(np.ones_like(alpha), holes, np.arange(1, count + 1)) * metres**2
            solid |= np.concatenate([[False], area < 3_000_000])[holes]
        alpha = np.maximum(alpha, nd.gaussian_filter(solid.astype(np.float32), 0.8))
    return alpha


def cut_tile(level: int, x: int, y: int, scenes: list[dict], pool: ThreadPoolExecutor) -> np.ndarray | None:
    """Một ô RGBA, tính trên khung rộng hơn để mép hai ô kề nhau khớp nhau."""
    west, south, east, north = tile_box(level, x, y)
    step = (east - west) / PIXELS
    pad = 24
    pixels = composite([west - pad * step, south - pad * step, east + pad * step, north + pad * step], step, scenes, pool)
    if pixels is None:
        return None
    alpha = reef_alpha(pixels, step * 111_320)
    tile = np.dstack([pixels.transpose(1, 2, 0), np.round(alpha * 255).astype(np.uint8)])[pad:-pad, pad:-pad]
    return tile if (tile[..., 3] > 40).sum() > 20 else None


def island_alpha(pixels: np.ndarray, metres: float) -> np.ndarray:
    """Đảo núi: đục trên đất và nước nông sát đảo, nước sâu trong suốt."""
    red, green, blue = (nd.gaussian_filter(c.astype(np.float32), 0.7) for c in pixels)
    land = np.maximum(red, green) - blue > 8
    labels, count = nd.label(land)
    area = nd.sum_labels(land, labels, np.arange(1, count + 1)) * metres**2
    land = np.concatenate([[False], area > 40_000])[labels]
    away = nd.distance_transform_edt(~land) * metres
    # Nước sâu của Sentinel sẫm hơn nền Blue Marble: để đục là thành quầng đen quanh đảo.
    shallow = smoothstep(green - red, 10, 32) * (1 - smoothstep(away, 1_500, 2_500))
    return np.maximum(1 - smoothstep(away, 60, 350), nd.gaussian_filter(shallow, 1.5))


def cut_island(
    box: list[float], cache: Path, name: str, reads: ThreadPoolExecutor, cuts: ThreadPoolExecutor
) -> dict[tuple[int, int, int], np.ndarray]:
    """Đảo nhỏ nên ghép trọn một tấm đúng lưới ô rồi mới cắt, khỏi lo mép ô lệch nhau."""
    size = 288 / 2**DEEPEST
    x0, x1 = math.floor((box[0] + 180) / size), math.ceil((box[2] + 180) / size)
    y0, y1 = math.floor((90 - box[3]) / size), math.ceil((90 - box[1]) / size)
    whole = [-180 + x0 * size, 90 - y1 * size, -180 + x1 * size, 90 - y0 * size]
    step = size / PIXELS
    pixels = survey(whole, step, find_scenes(whole, 7, reads), reads, cuts)
    save_preview(pixels, cache / f"{name}.png")
    # Đất liền lọt vào góc khung thì bỏ: chỉ lấy trong khung đã khai.
    rows, cols = np.mgrid[: pixels.shape[1], : pixels.shape[2]]
    lon, lat = whole[0] + cols * step, whole[3] - rows * step
    inside = (lon > box[0]) & (lon < box[2]) & (lat > box[1]) & (lat < box[3])
    alpha = island_alpha(np.where(inside, pixels, 0), step * 111_320)
    sheet = np.dstack([pixels.transpose(1, 2, 0), np.round(alpha * 255).astype(np.uint8)])
    found = {}
    for y in range(y0, y1):
        for x in range(x0, x1):
            top, left = (y - y0) * PIXELS, (x - x0) * PIXELS
            tile = sheet[top:top + PIXELS, left:left + PIXELS].copy()
            if (tile[..., 3] > 0).any():
                found[DEEPEST, x, y] = tile
    return found


def shrink(children: dict[tuple[int, int], np.ndarray]) -> np.ndarray:
    """Gộp bốn ô con thành ô cha, trung bình có trọng số theo độ đục."""
    canvas = np.zeros((PIXELS * 2, PIXELS * 2, 4), np.float32)
    for (dx, dy), tile in children.items():
        canvas[dy * PIXELS:(dy + 1) * PIXELS, dx * PIXELS:(dx + 1) * PIXELS] = tile
    weight = canvas[..., 3:]
    canvas[..., :3] *= weight
    small = canvas.reshape(PIXELS, 2, PIXELS, 2, 4).mean((1, 3))
    small[..., :3] /= np.maximum(small[..., 3:], 1e-3)
    return np.round(small.clip(0, 255)).astype(np.uint8)


def save_preview(pixels: np.ndarray, path: Path) -> None:
    Image.fromarray(pixels.transpose(1, 2, 0)).save(path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--region", choices=[*REGIONS, *ISLANDS])
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    tiles: dict[tuple[int, int, int], np.ndarray] = {}
    size = 288 / 2**DEEPEST
    with ThreadPoolExecutor(32) as reads, ThreadPoolExecutor(5) as cuts:
        for name, (box, step) in REGIONS.items():
            if args.region and name != args.region:
                continue
            started = time.time()
            scenes = find_scenes(box, 7, reads)
            overview = survey(box, step, scenes, reads, cuts)
            save_preview(overview, args.cache / f"{name}.png")
            # Bản thô chỉ để biết ô nào có rạn; ảnh thật cắt lại ở độ phân giải đầy đủ.
            rows, cols = np.nonzero(reef_alpha(overview, step * 111_320) > 0.3)
            wanted = sorted({
                (math.floor((box[0] + (c + 0.5) * step + 180) / size), math.floor((90 - box[3] + (r + 0.5) * step) / size))
                for r, c in zip(rows, cols)
            })
            print(name, len(scenes), "cảnh,", len(wanted), "ô,", round(time.time() - started), "s",
                  "năm", min(s["year"] for s in scenes), "-", max(s["year"] for s in scenes), flush=True)
            for done, ((x, y), tile) in enumerate(zip(wanted, cuts.map(lambda at: cut_tile(DEEPEST, *at, scenes, reads), wanted))):
                if done % 20 == 0:
                    print(name, done, round(time.time() - started), "s", flush=True)
                if tile is not None:
                    tiles[DEEPEST, x, y] = tile
            print(name, "xong", round(time.time() - started), "s", flush=True)
        for name, box in ISLANDS.items():
            if not args.region or name == args.region:
                tiles |= cut_island(box, args.cache, name, reads, cuts)
                print(name, "xong", flush=True)
    for level in range(DEEPEST - 1, SHALLOWEST - 1, -1):
        parents: dict[tuple[int, int], dict] = {}
        for (z, x, y), tile in list(tiles.items()):
            if z == level + 1:
                parents.setdefault((x // 2, y // 2), {})[x % 2, y % 2] = tile
        for (x, y), children in parents.items():
            tiles[level, x, y] = shrink(children)

    target = OUT if args.write else args.cache / "reefs"
    kept: set[str] = set()
    if args.region and args.write:
        # Dựng lại một vùng: giữ ô của vùng khác. Các vùng không chung ô nào ở SHALLOWEST.
        roots = {(x, y) for z, x, y in tiles if z == SHALLOWEST}
        for key in json.loads(INDEX.read_text(encoding="utf8")):
            z, y, x = map(int, key.split("/"))
            if (x >> (z - SHALLOWEST), y >> (z - SHALLOWEST)) in roots:
                (target / f"{key}.webp").unlink(missing_ok=True)
            else:
                kept.add(key)
    elif target.exists():
        shutil.rmtree(target)

    def save(entry: tuple[tuple[int, int, int], np.ndarray]) -> int:
        (z, x, y), tile = entry
        path = target / f"{z}/{y}/{x}.webp"
        path.parent.mkdir(parents=True, exist_ok=True)
        # Chỗ trong suốt vẫn mang màu của rạn gần nhất, kẻo lọc ảnh kéo viền đen vào.
        clear = tile[..., 3] == 0
        nearest = nd.distance_transform_edt(clear, return_distances=False, return_indices=True)
        tile[..., :3] = tile[..., :3][tuple(nearest)]
        Image.fromarray(tile).save(path, quality=82, method=4, exact=True)
        return path.stat().st_size

    with ThreadPoolExecutor(6) as writers:
        total = sum(writers.map(save, tiles.items()))
    index = sorted(kept | {f"{z}/{y}/{x}" for z, x, y in tiles})
    (INDEX if args.write else args.cache / INDEX.name).write_text(json.dumps(index, indent=0) + "\n", encoding="utf8")
    print(len(index), "ô,", round(total / 1024), "KB →", target)


if __name__ == "__main__":
    main()
