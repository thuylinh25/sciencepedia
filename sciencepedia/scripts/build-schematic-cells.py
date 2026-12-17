#!/usr/bin/env python3
"""Dựng mô hình SƠ ĐỒ tế bào mỡ (adipocyte) + tế bào đài (goblet cell)
+ tế bào nội mô (endothelial cell).

Khảo sát vòng 7 (2026-12-17) không tìm được mô hình giấy phép sạch đạt
chuẩn cho các loại này (ứng viên nội mô duy nhất bị loại vì hình thái
không bảo vệ được), nên Sciencepedia tự dựng hình học sơ đồ từ cấu
trúc sách giáo khoa (OpenStax Anatomy and Physiology 2e, ch. 4 — mô mỡ
trắng một giọt lipid lớn, nhân dẹt sát rìa, biểu mô lát đơn; ch. 20 —
nội mô lót lòng mạch; ch. 23/24 — tế bào đài hình chén, hạt mucin ở
cực đỉnh, nhân ở đáy). Trang hiển thị ghi rõ đây là mô hình sơ đồ,
không phải tế bào thật được quét.

Mỗi phần là một node GLB mang tên khớp `parts[].id` trong
src/lib/cell/cell-types.json. Kích thước chuẩn hoá như các mô hình vi
mô khác: tâm gốc toạ độ, cạnh dài nhất = 8.

Chạy: python3 scripts/build-schematic-cells.py [thư-mục-ra]
Mặc định ghi vào assets/models/ để đẩy bằng `npm run assets:upload`.
"""
import math
import os
import sys

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial


def mat(rgba, roughness=0.55):
    return PBRMaterial(
        baseColorFactor=[int(c * 255) for c in rgba],
        roughnessFactor=roughness,
        metallicFactor=0.0,
        alphaMode="BLEND" if rgba[3] < 1.0 else "OPAQUE",
    )


def sphere(radius, center=(0, 0, 0), scale=(1, 1, 1), subdiv=4):
    m = trimesh.creation.icosphere(subdivisions=subdiv, radius=radius)
    m.apply_scale(scale)
    m.apply_translation(center)
    return m


def lathe(profile, sections=72):
    """profile: [(r, y), ...] từ đáy lên đỉnh; trục quay là Y."""
    pts = np.array([[r, y] for r, y in profile], dtype=float)
    m = trimesh.creation.revolve(pts, sections=sections)
    # revolve quay quanh trục Z trong trimesh -> xoay về trục Y
    m.apply_transform(trimesh.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0]))
    return m


def adipocyte():
    scene = trimesh.Scene()
    # Giọt lipid duy nhất chiếm gần hết tế bào (mỡ trắng một giọt)
    droplet = sphere(3.42, subdiv=4)
    droplet.visual.material = mat((0.97, 0.72, 0.22, 1.0), 0.35)
    scene.add_geometry(droplet, node_name="lipid-droplet")
    # Vành bào tương mỏng ôm giọt lipid
    rim = sphere(3.78, subdiv=4)
    rim.visual.material = mat((0.96, 0.55, 0.62, 0.18), 0.6)
    scene.add_geometry(rim, node_name="cytoplasm-rim")
    # Nhân dẹt bị giọt lipid ép sát rìa
    nucleus = sphere(1.0, center=(2.55, 1.55, 2.35), scale=(0.95, 0.55, 0.95), subdiv=4)
    nucleus.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nucleus, node_name="nucleus")
    # Màng tế bào trong mờ ngoài cùng
    membrane = sphere(4.0, subdiv=4)
    membrane.visual.material = mat((0.98, 0.72, 0.78, 0.08), 0.4)
    scene.add_geometry(membrane, node_name="membrane")
    return scene


def goblet():
    scene = trimesh.Scene()
    # Thân hình chén: đáy hẹp, phình dần lên miệng (cực đỉnh)
    profile = [
        (0.02, -4.0), (0.85, -3.98), (1.05, -3.7), (1.12, -3.0),
        (1.18, -2.0), (1.35, -1.0), (1.7, 0.2), (2.15, 1.4),
        (2.5, 2.6), (2.62, 3.5), (2.55, 3.95), (2.3, 4.0),
    ]
    body = lathe(profile)
    body.visual.material = mat((0.16, 0.55, 0.55, 0.34), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    # Hạt mucin đóng gói ở chén đỉnh — lưới cầu nhỏ xác định (seed cố định)
    rng = np.random.default_rng(20261217)
    granules = []
    for _ in range(210):
        y = rng.uniform(0.6, 3.75)
        # bán kính trong tại độ cao y (nội suy profile, trừ viền)
        r_max = np.interp(y, [p[1] for p in profile], [p[0] for p in profile]) - 0.42
        if r_max <= 0.1:
            continue
        ang = rng.uniform(0, 2 * math.pi)
        rr = r_max * math.sqrt(rng.uniform(0, 1))
        rad = rng.uniform(0.24, 0.4)
        granules.append(sphere(rad, center=(rr * math.cos(ang), y, rr * math.sin(ang)), subdiv=1))
    mucin = trimesh.util.concatenate(granules)
    mucin.visual.material = mat((0.98, 0.88, 0.72, 1.0), 0.45)
    scene.add_geometry(mucin, node_name="mucin-granules")
    # Nhân ở đáy hẹp
    nucleus = sphere(0.78, center=(0, -3.05, 0), scale=(1.0, 0.85, 1.0), subdiv=4)
    nucleus.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nucleus, node_name="nucleus")
    # Vi nhung mao ngắn quanh miệng chén
    villi = []
    rng2 = np.random.default_rng(7)
    for i in range(56):
        ang = 2 * math.pi * i / 56 + rng2.uniform(-0.03, 0.03)
        rr = rng2.uniform(1.7, 2.35)
        cyl = trimesh.creation.cylinder(radius=0.055, height=0.42, sections=6)
        cyl.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
        cyl.apply_translation((rr * math.cos(ang), 4.12, rr * math.sin(ang)))
        villi.append(cyl)
    microvilli = trimesh.util.concatenate(villi)
    microvilli.visual.material = mat((0.25, 0.62, 0.6, 1.0), 0.6)
    scene.add_geometry(microvilli, node_name="microvilli")
    return scene


def endothelial():
    scene = trimesh.Scene()
    # Thân lát dẹt kéo dài theo dòng chảy: dài 8, rộng 3.4, mỏng dần ra rìa
    body = sphere(1.0, scale=(4.0, 0.42, 1.7), subdiv=4)
    body.visual.material = mat((0.88, 0.38, 0.44, 0.5), 0.5)
    scene.add_geometry(body, node_name="cell-body")
    # Nhân phồng ở giữa — nơi dày nhất của tế bào lát đơn
    nucleus = sphere(1.0, center=(0, 0.1, 0), scale=(1.3, 0.62, 0.88), subdiv=4)
    nucleus.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nucleus, node_name="nucleus")
    # Viền nối tế bào quanh chu vi — chỗ tế bào này khóa với tế bào kề
    ring = trimesh.creation.torus(
        major_radius=1.0, minor_radius=0.085, major_sections=96, minor_sections=12
    )
    ring.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
    ring.apply_scale((3.68, 1.5, 1.52))
    ring.visual.material = mat((0.62, 0.16, 0.34, 1.0), 0.45)
    scene.add_geometry(ring, node_name="junctions")
    # Lớp glycocalyx: hạt nhỏ trên mặt hướng vào lòng mạch (seed cố định)
    rng = np.random.default_rng(20261217)
    dots = []
    for _ in range(240):
        x = rng.uniform(-3.7, 3.7)
        z = rng.uniform(-1.5, 1.5)
        q = (x / 4.0) ** 2 + (z / 1.7) ** 2
        if q > 0.92 or (abs(x) < 1.45 and abs(z) < 1.0):
            continue
        y = 0.42 * math.sqrt(max(0.0, 1 - q)) + 0.05
        dots.append(
            sphere(rng.uniform(0.045, 0.075), center=(x, y, z), subdiv=1)
        )
    glycocalyx = trimesh.util.concatenate(dots)
    glycocalyx.visual.material = mat((0.98, 0.85, 0.55, 1.0), 0.6)
    scene.add_geometry(glycocalyx, node_name="glycocalyx")
    return scene


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "assets/models"
    os.makedirs(out, exist_ok=True)
    for name, scene in [
        ("adipocyte", adipocyte()),
        ("goblet-cell", goblet()),
        ("endothelial-cell", endothelial()),
    ]:
        path = os.path.join(out, f"{name}.glb")
        scene.export(path)
        check = trimesh.load(path)
        nodes = sorted(n for n in check.graph.nodes_geometry)
        print(path, os.path.getsize(path), "bytes; nodes:", nodes,
              "bounds:", np.round(check.bounds, 2).tolist())


if __name__ == "__main__":
    main()
