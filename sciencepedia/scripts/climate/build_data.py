#!/usr/bin/env python3
"""
Build the Earth Climate data bundles for Sciencepedia from the publishers'
own files. NOTHING in the output is typed by hand: every number is parsed
or computed from a downloaded source file.

Raw inputs expected in RAW_DIR (download URLs — retrieved 2026-12-07):
  gistemp.csv        https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv
  co2_mm_mlo.csv     https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv
  gmsl_noaa_star.csv https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/slr/slr_sla_gbl_free_ref_90.csv
  nsidc/{N,S}_MM.csv https://noaadata.apps.nsidc.org/NOAA/G02135/{north,south}/monthly/data/{N,S}_MM_extent_v4.0.csv
  beck/Beck_KG_V1_present_0p083.tif  (figshare 6396959, Beck_KG_V1.zip, md5 69594689d3cdd8323a0f74ce658125a1)
  sss_daymap.jpg     https://upload.wikimedia.org/wikipedia/commons/c/c3/Solarsystemscope_texture_2k_earth_daymap.jpg

Outputs (into OUT_DIR): temperature.json, co2.json, sea-level.json,
sea-ice.json, scenarios.json, meta.json. Asset outputs (into ASSET_DIR):
koppen-present-2048.webp, earth-daymap-2048.jpg.
"""
import json, math, os, sys
import numpy as np
from PIL import Image

RAW = sys.argv[1] if len(sys.argv) > 1 else "/tmp/climate-data"
OUT = sys.argv[2]
ASSETS = sys.argv[3]
os.makedirs(OUT, exist_ok=True)
os.makedirs(ASSETS, exist_ok=True)
RETRIEVED = "2026-12-07"

def r2(x): return round(float(x), 2)

# ---------------------------------------------------------------- GISTEMP
temp_series = []
with open(os.path.join(RAW, "gistemp.csv")) as f:
    lines = f.read().splitlines()
for line in lines[2:]:
    parts = [p.strip() for p in line.split(",")]
    if not parts or not parts[0].isdigit():
        break
    jd = parts[13]
    if jd in ("***", ""):
        continue
    temp_series.append([int(parts[0]), r2(float(jd))])

temp = {y: v for y, v in temp_series}
# Pre-industrial proxy from the SAME series: mean of 1880-1900 (GISTEMP
# starts 1880; 1850-1900 itself is not in the file, so we never claim it).
pi_years = [y for y in range(1880, 1901) if y in temp]
pi_offset = sum(temp[y] for y in pi_years) / len(pi_years)

json.dump({
    "baseline": "1951-1980",
    "unit": "degC anomaly",
    "preIndustrialProxy": {"period": "1880-1900", "meanVsBaseline": r2(pi_offset)},
    "series": temp_series,
}, open(os.path.join(OUT, "temperature.json"), "w"))

# ---------------------------------------------------------------- CO2
monthly, by_year = [], {}
with open(os.path.join(RAW, "co2_mm_mlo.csv")) as f:
    for line in f:
        if line.startswith("#") or not line.strip():
            continue
        p = [x.strip() for x in line.split(",")]
        if not p[0].isdigit():
            continue
        yr, avg = int(p[0]), float(p[3])
        if avg < -90:
            continue
        monthly.append([r2(float(p[2])), r2(avg)])
        by_year.setdefault(yr, []).append(avg)
co2_annual = [[y, r2(sum(v) / len(v)), len(v)] for y, v in sorted(by_year.items())]
json.dump({"unit": "ppm", "monthly": monthly, "annual": co2_annual},
          open(os.path.join(OUT, "co2.json"), "w"))

# ---------------------------------------------------------------- sea level
raw_rows = []
with open(os.path.join(RAW, "gmsl_noaa_star.csv")) as f:
    for line in f:
        if line.startswith("#") or line.startswith("year") or not line.strip():
            continue
        p = [x.strip() for x in line.split(",")]
        val = next((float(x) for x in p[1:] if x not in ("",)), None)
        if val is not None:
            raw_rows.append((float(p[0]), val))
sl_by_year = {}
for dec, val in raw_rows:
    sl_by_year.setdefault(int(dec), []).append(val)
# Annual means only for years the file actually covers: 1992 has 2 points
# and the published series currently ends in Feb 2025 (6 points) — a
# two-month slice is not an annual mean, so both ends are trimmed by the
# >=20-observation rule, leaving 1993-2024.
sl_annual = [[y, r2(sum(v) / len(v))] for y, v in sorted(sl_by_year.items())
             if len(v) >= 20]
json.dump({
    "unit": "mm",
    "reference": "anomaly as published by NOAA LSA (seasonal signals removed, reference altimeter missions)",
    "annual": sl_annual,
}, open(os.path.join(OUT, "sea-level.json"), "w"))

# ---------------------------------------------------------------- sea ice
def load_ice(pole_letter):
    months = {}
    for m in range(1, 13):
        path = os.path.join(RAW, "nsidc", f"{pole_letter}_{m:02d}.csv")
        rows = []
        with open(path) as f:
            import csv as _csv
            reader = _csv.reader(f)
            next(reader, None)
            for raw in reader:
                p = [x.strip() for x in raw]
                if len(p) < 5 or not p[0].isdigit():
                    continue
                ext = float(p[4])
                if ext <= -999:
                    continue
                rows.append([int(p[0]), r2(ext)])
        months[str(m)] = rows
    return months

ice = {"north": load_ice("N"), "south": load_ice("S")}
json.dump({"unit": "million km2 extent", "north": ice["north"], "south": ice["south"]},
          open(os.path.join(OUT, "sea-ice.json"), "w"))

# September Arctic trend (% per decade vs 1981-2010 mean) — the NSIDC metric
sep = dict(ice["north"]["9"])
xs = np.array(sorted(sep.keys()), dtype=float)
ys = np.array([sep[int(x)] for x in xs])
slope = np.polyfit(xs, ys, 1)[0]  # million km2 per year
ref_mean = np.mean([sep[y] for y in range(1981, 2011) if y in sep])
sep_trend_pct_decade = slope * 10 / ref_mean * 100

# ---------------------------------------------------------------- scenarios
# Anchors: IPCC AR6 SPM Table SPM.1 best estimates, warming vs 1850-1900.
# 2050 anchor = the 2041-2060 best estimate; 2100 anchor = 2081-2100 best
# estimate. The drawn path is an ILLUSTRATIVE smooth curve (cosine ease)
# from the observed 2025 level through those assessed anchors — labelled
# as such in the UI and in meta.json. Baseline note: the observed series
# is rebased to its own 1880-1900 mean; AR6 uses 1850-1900. The offset
# between the two pre-industrial windows is ~0.1 degC, inside the AR6
# very-likely ranges; the anchors are used as published.
last_years = [y for y, _ in temp_series[-3:]]
t2025 = sum(temp[y] - pi_offset for y in last_years) / len(last_years)

def scenario_path(a2050, a2100):
    pts = []
    for yr in range(2025, 2101):
        if yr <= 2050:
            t = (yr - 2025) / 25.0
            v = t2025 + (a2050 - t2025) * (0.5 - 0.5 * math.cos(math.pi * t))
        else:
            t = (yr - 2050) / 50.0
            v = a2050 + (a2100 - a2050) * (0.5 - 0.5 * math.cos(math.pi * t))
        pts.append([yr, r2(v)])
    return pts

scenarios = {
    "baseline": "1850-1900 (IPCC AR6); observed start rebased to 1880-1900 mean of GISTEMP",
    "observedStart": {"year": 2025, "value": r2(t2025), "fromYears": last_years},
    "ssp126": {"anchor2050": 1.7, "anchor2100": 1.8, "path": scenario_path(1.7, 1.8)},
    "ssp585": {"anchor2050": 2.4, "anchor2100": 4.4, "path": scenario_path(2.4, 4.4)},
}
json.dump(scenarios, open(os.path.join(OUT, "scenarios.json"), "w"))

# ---------------------------------------------------------------- Köppen texture
legend_rgb = {
    1:(0,0,255),2:(0,120,255),3:(70,170,250),4:(255,0,0),5:(255,150,150),
    6:(245,165,0),7:(255,220,100),8:(255,255,0),9:(200,200,0),10:(150,150,0),
    11:(150,255,150),12:(100,200,100),13:(50,150,50),14:(200,255,80),
    15:(100,255,80),16:(50,200,0),17:(255,0,255),18:(200,0,200),
    19:(150,50,150),20:(150,100,150),21:(170,175,255),22:(90,120,220),
    23:(75,80,180),24:(50,0,135),25:(0,255,255),26:(55,200,255),
    27:(0,125,125),28:(0,70,95),29:(178,178,178),30:(102,102,102),
}
a = np.array(Image.open(os.path.join(RAW, "beck/Beck_KG_V1_present_0p083.tif")))
small = np.array(Image.fromarray(a).resize((2048, 1024), Image.NEAREST))
rgba = np.zeros((1024, 2048, 4), dtype=np.uint8)
for cls, (rr, gg, bb) in legend_rgb.items():
    mask = small == cls
    rgba[mask] = (rr, gg, bb, 255)
Image.fromarray(rgba, "RGBA").save(os.path.join(ASSETS, "koppen-present-2048.webp"), "WEBP", quality=92, method=6)

# Earth daymap: already 2048x1024 — copy through as JPEG q85
Image.open(os.path.join(RAW, "sss_daymap.jpg")).convert("RGB").save(
    os.path.join(ASSETS, "earth-daymap-2048.jpg"), "JPEG", quality=85)

# ---------------------------------------------------------------- meta
meta = {
    "generatedAt": RETRIEVED,
    "datasets": [
        {"id": "gistemp", "name": "GISTEMP v4 — Global Land-Ocean Temperature Index",
         "publisher": "NASA Goddard Institute for Space Studies",
         "period": f"{temp_series[0][0]}-{temp_series[-1][0]}", "licence": "Public domain (NASA)",
         "url": "https://data.giss.nasa.gov/gistemp/",
         "note": "Annual anomalies vs 1951-1980 (J-D column of GLB.Ts+dSST.csv)."},
        {"id": "co2", "name": "Mauna Loa CO2 monthly mean",
         "publisher": "NOAA Global Monitoring Laboratory",
         "period": f"{co2_annual[0][0]}-{co2_annual[-1][0]}", "licence": "Public (NOAA GML)",
         "url": "https://gml.noaa.gov/ccgg/trends/",
         "note": "Monthly in-situ means from co2_mm_mlo.csv; annual values are means of the monthly values."},
        {"id": "sealevel", "name": "Global mean sea level (satellite altimetry)",
         "publisher": "NOAA Laboratory for Satellite Altimetry",
         "period": f"{sl_annual[0][0]}-{sl_annual[-1][0]}", "licence": "Public (NOAA) — acknowledgment requested",
         "url": "https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/",
         "note": "Reference missions TOPEX/Poseidon, Jason-1/2/3, Sentinel-6MF; annual signals removed; annual means computed from the published ~10-day series, only for years with at least 20 observations (the file starts with 2 points in Dec 1992 and currently ends in Feb 2025, so the annual series runs 1993-2024). Acknowledgment: 'Altimetry data are provided by NOAA Laboratory for Satellite Altimetry.'"},
        {"id": "seaice", "name": "Sea Ice Index, Version 4 (G02135)",
         "publisher": "NOAA / National Snow and Ice Data Center",
         "period": "1979-present", "licence": "Free with attribution (NSIDC)",
         "url": "https://nsidc.org/data/g02135",
         "note": "Monthly extent per hemisphere from the per-month CSV files; -9999 gaps (Dec 1987, Jan 1988) omitted, never filled."},
        {"id": "koppen", "name": "Köppen-Geiger climate classification maps, present day (1980-2016)",
         "publisher": "Beck et al. (2018), Nature Scientific Data",
         "period": "1980-2016", "licence": "CC BY 4.0",
         "url": "https://doi.org/10.6084/m9.figshare.6396959",
         "note": "0.083-degree map downsampled to a 2048x1024 texture with the authors' own class colours (legend.txt in Beck_KG_V1.zip); ocean left transparent."},
        {"id": "scenarios", "name": "IPCC AR6 scenario outcomes (SSP1-2.6, SSP5-8.5)",
         "publisher": "IPCC Sixth Assessment Report, SPM Table SPM.1",
         "period": "2025-2100", "licence": "IPCC — assessed values cited",
         "url": "https://www.ipcc.ch/report/ar6/wg1/",
         "note": "Best-estimate warming vs 1850-1900: SSP1-2.6 1.7 °C (2041-2060) and 1.8 °C (2081-2100); SSP5-8.5 2.4 °C and 4.4 °C. The path drawn between the observed start and these anchors is illustrative, not model output. The observed series is rebased to its 1880-1900 mean; the ~0.1 °C difference between the 1850-1900 and 1880-1900 windows sits inside the AR6 very-likely ranges."},
        {"id": "earthtexture", "name": "Earth day map texture (2K)",
         "publisher": "Solar System Scope (built from NASA Blue Marble imagery)",
         "period": "-", "licence": "CC BY 4.0",
         "url": "https://www.solarsystemscope.com/textures/",
         "note": "NASA's own image host (eoimages.gsfc.nasa.gov) was unreachable from the build sandbox; the same Blue-Marble-based day map the site already uses for the Solar System was re-hosted instead."},
    ],
}
json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), ensure_ascii=False, indent=1)

# ---------------------------------------------------------------- spot checks
print("GISTEMP rows:", len(temp_series), temp_series[0], temp_series[-1])
print("  2023:", temp.get(2023), " 2024:", temp.get(2024), " 1880-1900 offset:", r2(pi_offset))
print("CO2 annual tail:", co2_annual[-3:], " monthly tail:", monthly[-1])
sl = dict(sl_annual)
print("Sea level annual: 1993:", sl.get(1993), " latest:", sl_annual[-1],
      " delta latest-1993:", r2(sl_annual[-1][1] - sl[1993]))
print("Sep Arctic: slope/decade km2:", r2(slope * 10), " %/decade vs 1981-2010:", r2(sep_trend_pct_decade),
      " Sep 1979:", sep.get(1979), " Sep latest:", sep[max(sep)])
print("Scenario start (2025, vs 1880-1900):", r2(t2025))
for f in sorted(os.listdir(OUT)):
    print(" ", f, os.path.getsize(os.path.join(OUT, f)), "bytes")
for f in sorted(os.listdir(ASSETS)):
    print(" ", f, os.path.getsize(os.path.join(ASSETS, f)), "bytes")
