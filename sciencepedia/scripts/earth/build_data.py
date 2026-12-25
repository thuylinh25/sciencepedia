"""Đóng gói dữ liệu cho /earth-explorer.

Chạy:  python -m venv venv && venv/bin/pip install numpy scipy pillow
       python scripts/earth/build_data.py --cache <thư mục tạm>

Mọi tệp trong public/data/earth-explorer/ sinh từ đây — không sửa tay. Script
tải thẳng từ nhà phát hành (USGS, NOAA NCEI, NASA GISS, PB2002, Natural Earth),
chỉ lược bớt trường và làm tròn toạ độ; KHÔNG nội suy, KHÔNG lấp ô trống.
"""

from __future__ import annotations

import argparse
import concurrent.futures as cf
import datetime as dt
import gzip
import json
import math
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.io import netcdf_file

OUT = Path(__file__).resolve().parents[2] / "public/data/earth-explorer"
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
URLS = {
    "plates.json": "https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_steps.json",
    "countries.json": NE + "ne_10m_admin_0_countries_vnm.geojson",
    "bsc5.dat.gz": "http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz",
    "gistemp.nc.gz": "https://data.giss.nasa.gov/pub/gistemp/gistemp1200_GHCNv4_ERSSTv5.nc.gz",
}
QUAKE_MIN_MAG = 6.0
QUAKE_START, QUAKE_END = 1900, 2025
GIS_FIRST, GIS_LAST = 1880, 2025


def get(url: str, path: Path) -> bytes:
    if not path.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "data-build/1.0"})
        path.write_bytes(urllib.request.urlopen(req, timeout=180).read())
    return path.read_bytes()


def dump(name: str, data) -> None:
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (OUT / name).write_text(text, encoding="utf-8", newline="\n")
    print(f"{name}: {len(text) / 1024:.0f} KB (gzip {len(gzip.compress(text.encode())) / 1024:.0f} KB)")


def simplify(points: list, tol: float) -> list:
    """Douglas–Peucker, không đệ quy."""
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = points[a][:2], points[b][:2]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy)
        best, index = 0.0, -1
        for i in range(a + 1, b):
            px, py = points[i][0] - ax, points[i][1] - ay
            d = abs(px * dy - py * dx) / norm if norm else math.hypot(px, py)
            if d > best:
                best, index = d, i
        if best > tol:
            keep[index] = True
            stack += [(a, index), (index, b)]
    return [p for p, k in zip(points, keep) if k]


def build_plates(cache: Path) -> None:
    """Nối các bước liền nhau cùng ranh giới + cùng loại thành một nét."""
    features = json.loads(get(URLS["plates.json"], cache / "plates.json"))["features"]
    lines: list[dict] = []
    for f in features:
        p = f["properties"]
        a, b = (p["STARTLONG"], p["STARTLAT"]), (p["FINALLONG"], p["FINALLAT"])
        # PLATEBOUND giữ ký tự / \ chỉ phía chìm; tên cặp mảng chỉ cần hai mã.
        pair, kind = p["PLATEBOUND"], p["STEPCLASS"]
        last = lines[-1] if lines else None
        jump = abs(a[0] - b[0]) > 180
        if last and last["b"] == pair and last["c"] == kind and last["p"][-1] == a and not jump:
            last["p"].append(b)
        elif not jump:
            lines.append({"b": pair, "c": kind, "p": [a, b]})
        else:
            # Cắt ở kinh tuyến 180 để không vẽ một nét ngang cả quả đất.
            side = 180 if a[0] > 0 else -180
            span = (side - a[0]) + (b[0] + side)
            t = (side - a[0]) / span if span else 0
            lat = a[1] + (b[1] - a[1]) * t
            lines.append({"b": pair, "c": kind, "p": [a, (side, lat)]})
            lines.append({"b": pair, "c": kind, "p": [(-side, lat), b]})
    out = [
        {"b": l["b"], "c": l["c"], "p": [round(v, 2) for pt in simplify(l["p"], 0.03) for v in pt]}
        for l in lines
    ]
    dump("plates.json", {"lines": out})


def build_volcanoes(cache: Path) -> None:
    base = "https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/volcanolocs?itemsPerPage=200&page="
    first = json.loads(get(base + "1", cache / "volc-1.json"))
    items = list(first["items"])
    for page in range(2, first["totalPages"] + 1):
        items += json.loads(get(f"{base}{page}", cache / f"volc-{page}.json"))["items"]
    assert len(items) == first["totalItems"]
    rows = [
        [i["name"], i.get("country") or "", round(i["longitude"], 3), round(i["latitude"], 3),
         i.get("elevation"), i.get("morphology") or "", i.get("status") or "", i.get("timeErupt") or ""]
        for i in items
    ]
    dump("volcanoes.json", {"fields": ["name", "country", "lon", "lat", "elevation", "type", "status", "timeErupt"], "rows": rows})


def build_quakes(cache: Path) -> None:
    spans = [(1900, 1949), (1950, 1974), (1975, 1989), (1990, 2004), (2005, 2015), (2016, QUAKE_END)]

    def load(span):
        a, b = span
        url = (
            "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventtype=earthquake"
            f"&minmagnitude={QUAKE_MIN_MAG}&starttime={a}-01-01&endtime={b + 1}-01-01&orderby=time-asc"
        )
        return json.loads(get(url, cache / f"quakes-{a}.json"))["features"]

    with cf.ThreadPoolExecutor(3) as pool:
        features = [f for chunk in pool.map(load, spans) for f in chunk]
    rows = []
    for f in features:
        lon, lat, depth = f["geometry"]["coordinates"]
        p = f["properties"]
        day = math.floor(p["time"] / 86_400_000)
        rows.append([round(lon, 2), round(lat, 2), None if depth is None else round(depth), round(p["mag"], 1), day, p["place"] or "", f["id"]])
    # Tên nơi + mã sự kiện chỉ giữ cho trận ≥ 7,5: đủ để đọc, nhẹ hơn nhiều.
    rows = [r if r[3] >= 7.5 else r[:5] for r in rows]
    dump("quakes.json", {"minMagnitude": QUAKE_MIN_MAG, "from": QUAKE_START, "to": QUAKE_END,
                         "fields": ["lon", "lat", "depthKm", "mag", "epochDay", "place", "id"], "rows": rows})


def build_countries(cache: Path) -> None:
    """Bản Natural Earth theo góc nhìn Việt Nam (…_vnm): Hoàng Sa, Trường Sa thuộc Việt Nam."""
    features = json.loads(get(URLS["countries.json"], cache / "countries.json"))["features"]
    out = []
    for f in features:
        p, g = f["properties"], f["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        vietnam = p["ADM0_A3"] == "VNM"
        rings = []
        biggest = max(polys, key=lambda poly: len(poly[0]))
        for poly in polys:
            ring = poly[0]
            xs, ys = [c[0] for c in ring], [c[1] for c in ring]
            size = max(max(xs) - min(xs), max(ys) - min(ys))
            # Đảo vụn dưới ~0,3° bỏ qua, TRỪ của Việt Nam và mảnh lớn nhất của mỗi nước.
            if size < 0.3 and not vietnam and poly is not biggest:
                continue
            tol = 0.004 if size < 0.3 else 0.06
            s = simplify(ring, tol)
            if len(s) >= 4:
                rings.append([round(v, 3 if size < 0.3 else 2) for c in s for v in c[:2]])
        pop = p.get("POP_EST")
        out.append({
            "id": p["ADM0_A3"], "vi": p.get("NAME_VI") or p["NAME"], "en": p.get("NAME_EN") or p["NAME"],
            "cont": p["CONTINENT"], "sub": p["SUBREGION"],
            "pop": int(pop) if pop and pop > 0 else None, "popYear": p.get("POP_YEAR") or None,
            "x": round(p["LABEL_X"], 2), "y": round(p["LABEL_Y"], 2), "r": rings,
        })
    dump("countries.json", {"countries": out})


def build_gistemp(cache: Path) -> None:
    """Trung bình năm từ 12 tháng; ô thiếu quá 3 tháng thì để TRỐNG (giá trị 0)."""
    raw = gzip.decompress(get(URLS["gistemp.nc.gz"], cache / "gistemp.nc.gz"))
    nc_path = cache / "gistemp.nc"
    nc_path.write_bytes(raw)
    nc = netcdf_file(str(nc_path), mmap=False)
    var = nc.variables["tempanomaly"]
    data = var.data.astype("f4")
    data[data == 32767] = np.nan
    data *= 0.01
    epoch = dt.date(1800, 1, 1)
    months = [epoch + dt.timedelta(days=int(d)) for d in nc.variables["time"].data]
    lat = nc.variables["lat"].data.astype("f8")
    years = range(GIS_FIRST, GIS_LAST + 1)
    grids = []
    for y in years:
        idx = [i for i, m in enumerate(months) if m.year == y]
        assert len(idx) == 12, (y, len(idx))
        block = data[idx]
        count = np.sum(~np.isnan(block), axis=0)
        with np.errstate(all="ignore"):
            mean = np.nansum(block, axis=0) / count
        mean[count < 9] = np.nan
        grids.append(mean[::-1])  # hàng 0 = cực Bắc
    cube = np.stack(grids)
    # Mã hoá: 0 = không có số liệu; 1..255 ↔ (v − 128) × 0,1 °C.
    code = np.where(np.isnan(cube), 0, np.clip(np.round(np.nan_to_num(cube) * 10) + 128, 1, 255)).astype("u1")
    cols = 12
    rows = math.ceil(len(grids) / cols)
    sheet = np.zeros((rows * 90, cols * 180), "u1")
    for i, g in enumerate(code):
        r, c = divmod(i, cols)
        sheet[r * 90 : r * 90 + 90, c * 180 : c * 180 + 180] = g
    Image.fromarray(sheet, "L").save(OUT / "gistemp-annual.png", optimize=True)
    print(f"gistemp-annual.png: {(OUT / 'gistemp-annual.png').stat().st_size / 1024:.0f} KB")

    # Số dùng trong lời dẫn: trung bình có trọng số diện tích, thập kỷ 2016–2025.
    w = np.cos(np.radians(lat[::-1]))[:, None] * np.ones((1, 180))
    decade = np.nanmean(cube[-10:], axis=0)
    ok = ~np.isnan(decade)
    lats = lat[::-1][:, None] * np.ones((1, 180))

    def area_mean(mask):
        m = ok & mask
        return round(float((decade[m] * w[m]).sum() / w[m].sum()), 2)

    dump("gistemp-meta.json", {
        "first": GIS_FIRST, "last": GIS_LAST, "cols": cols, "gridWidth": 180, "gridHeight": 90,
        "baseline": "1951-1980", "step": 0.1, "zero": 128, "missing": 0,
        "maxAbs": round(float(np.nanmax(np.abs(cube))), 1),
        "coverage": [round(float((~np.isnan(g) * w).sum() / w.sum()), 3) for g in cube],
        "globalMean": [round(float(np.nansum(np.nan_to_num(g) * w * ~np.isnan(g)) / (w * ~np.isnan(g)).sum()), 2) for g in cube],
        "decade": {"from": GIS_LAST - 9, "to": GIS_LAST, "global": area_mean(np.ones_like(ok)),
                   "arctic": area_mean(lats > 64), "tropics": area_mean(np.abs(lats) < 24)},
    })


# Bảng màu CÔNG BỐ của GIBS → chú giải. Đọc từ chính tệp colormap nên thang
# trên trang không thể lệch với màu trong ảnh. kelvin=True: đổi nhãn sang °C.
LEGENDS = {
    "airTemperature": ("MERRA2_2m_Air_Temperature_Monthly", "°C", True),
    "sst": ("GHRSST_Sea_Surface_Temperature", "°C", False),
    "sstAnomaly": ("GHRSST_Sea_Surface_Temperature_Anomalies", "°C", False),
    "precipitation": ("GPM_Precipitation_Rate", "mm/h", False),
    "seaIce": ("GHRSST_Sea_Ice_Concentration", "%", False),
    "currents": ("OSCAR_Sea_Surface_Currents_Zonal", "m/s", False),
    "landCover": ("MODIS_IGBP_Land_Cover_Type", "", False),
}


def build_stars(cache: Path) -> None:
    """Sao tới cấp 5,2 của Yale Bright Star Catalogue: [xích kinh°, xích vĩ°, cấp sao]… J2000."""
    text = gzip.decompress(get(URLS["bsc5.dat.gz"], cache / "bsc5.dat.gz")).decode("latin1")
    stars = []
    for line in text.splitlines():
        ra, dec, mag = line[75:83], line[83:90], line[102:107].strip()
        if not ra.strip() or not mag or float(mag) > 5.2:
            continue
        a = (int(ra[:2]) + int(ra[2:4]) / 60 + float(ra[4:]) / 3600) * 15
        d = (int(dec[1:3]) + int(dec[3:5]) / 60 + int(dec[5:7]) / 3600) * (-1 if dec[0] == "-" else 1)
        stars.append((float(mag), round(a, 2), round(d, 2)))
    stars.sort()
    dump("stars.json", [v for m, a, d in stars for v in (a, d, m)])


def build_legends(cache: Path) -> None:
    out = {}
    for key, (name, unit, kelvin) in LEGENDS.items():
        url = f"https://gibs.earthdata.nasa.gov/colormaps/v1.3/{name}.xml"
        root = ET.fromstring(get(url, cache / f"{name}.xml"))
        legends = [l for l in root.iter("Legend")]
        cont = [l for l in legends if l.get("type") == "continuous"]
        hexes = lambda e: "#%02x%02x%02x" % tuple(int(v) for v in e.get("rgb").split(","))
        if not cont:
            out[key] = {"unit": unit, "classes": [[hexes(e), e.get("tooltip")] for e in legends[0]]}
            continue
        entries = list(cont[0])
        n = len(entries)
        pick = lambda i: entries[min(n - 1, round(i * (n - 1)))]

        def value(e):
            v = float(re.search(r"-?\d+(?:\.\d+)?", e.get("tooltip")).group())
            return round(v - 273.15) if kelvin else round(v, 1)

        out[key] = {
            "unit": unit,
            "colors": [hexes(pick(i / 23)) for i in range(24)],
            "ticks": [value(pick(i / 4)) for i in range(5)],
        }
    dump("../../../src/lib/earth-explorer/legends.generated.json", out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, required=True)
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, fn in {"plates": build_plates, "volcanoes": build_volcanoes, "quakes": build_quakes,
                     "countries": build_countries, "gistemp": build_gistemp,
                     "stars": build_stars, "legends": build_legends}.items():
        if not args.only or name in args.only:
            fn(args.cache)
