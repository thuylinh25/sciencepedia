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


def mitochondrion():
    scene = trimesh.Scene()
    # Màng ngoài: bao hình xúc xích trong mờ
    outer = sphere(1.0, scale=(4.0, 2.15, 2.15), subdiv=4)
    outer.visual.material = mat((0.95, 0.45, 0.25, 0.28), 0.5)
    scene.add_geometry(outer, node_name="outer-membrane")
    # Chất nền (matrix) bên trong màng trong
    matrix = sphere(1.0, scale=(3.55, 1.78, 1.78), subdiv=4)
    matrix.visual.material = mat((0.98, 0.75, 0.45, 0.16), 0.6)
    scene.add_geometry(matrix, node_name="matrix")
    # Màng trong gấp thành các nếp cristae dạng đĩa sóng
    plates = []
    for i, x in enumerate([-2.6, -1.75, -0.9, 0.0, 0.9, 1.75, 2.6]):
        r = 1.72 * math.sqrt(max(0.05, 1 - (x / 3.7) ** 2))
        plate = sphere(1.0, center=(x, 0.12 * math.sin(i * 1.7), 0.1 * math.cos(i * 2.3)),
                       scale=(0.16, r, r * 0.94), subdiv=3)
        plates.append(plate)
    cristae = trimesh.util.concatenate(plates)
    cristae.visual.material = mat((0.78, 0.22, 0.12, 1.0), 0.45)
    scene.add_geometry(cristae, node_name="cristae")
    # DNA ti thể: vài vòng tròn nhỏ trong chất nền
    rings = []
    for cx, cy, cz, rot in [(-1.3, 0.7, 0.6, 0.6), (1.4, -0.6, 0.7, 1.9), (0.2, 0.9, -0.7, 2.8)]:
        ring = trimesh.creation.torus(major_radius=0.42, minor_radius=0.055,
                                      major_sections=40, minor_sections=8)
        ring.apply_transform(trimesh.transformations.rotation_matrix(rot, [1, 0.4, 0.2]))
        ring.apply_translation((cx, cy, cz))
        rings.append(ring)
    mtdna = trimesh.util.concatenate(rings)
    mtdna.visual.material = mat((0.35, 0.75, 0.95, 1.0), 0.4)
    scene.add_geometry(mtdna, node_name="mtdna")
    # Ribosome ti thể: hạt nhỏ rải trong chất nền (seed cố định)
    rng = np.random.default_rng(20261218)
    dots = []
    for _ in range(160):
        x = rng.uniform(-3.3, 3.3)
        r_max = 1.6 * math.sqrt(max(0.0, 1 - (x / 3.6) ** 2))
        ang = rng.uniform(0, 2 * math.pi)
        rr = r_max * math.sqrt(rng.uniform(0, 1))
        dots.append(sphere(rng.uniform(0.05, 0.085),
                           center=(x, rr * math.cos(ang), rr * math.sin(ang)), subdiv=1))
    ribosomes = trimesh.util.concatenate(dots)
    ribosomes.visual.material = mat((0.45, 0.30, 0.75, 1.0), 0.55)
    scene.add_geometry(ribosomes, node_name="ribosomes")
    return scene


def nucleus():
    scene = trimesh.Scene()
    # Màng nhân kép: hai lớp cầu trong mờ
    outer = sphere(4.0, subdiv=3)
    outer.visual.material = mat((0.55, 0.40, 0.90, 0.16), 0.45)
    scene.add_geometry(outer, node_name="nuclear-envelope")
    inner = sphere(3.68, subdiv=3)
    inner.visual.material = mat((0.55, 0.40, 0.90, 0.22), 0.45)
    scene.add_geometry(inner, node_name="inner-membrane")
    # Lỗ nhân: vòng nhỏ xuyên màng, hướng theo bán kính (seed cố định)
    rng = np.random.default_rng(20261218)
    pores = []
    for _ in range(64):
        v = rng.normal(size=3)
        v = v / np.linalg.norm(v)
        pore = trimesh.creation.torus(major_radius=0.21, minor_radius=0.075,
                                      major_sections=16, minor_sections=6)
        # torus nằm trong mặt XY, pháp tuyến Z -> xoay Z về hướng v
        z = np.array([0.0, 0.0, 1.0])
        axis = np.cross(z, v)
        if np.linalg.norm(axis) > 1e-6:
            angle = math.acos(float(np.clip(np.dot(z, v), -1, 1)))
            pore.apply_transform(trimesh.transformations.rotation_matrix(angle, axis))
        pore.apply_translation(tuple(3.84 * v))
        pores.append(pore)
    pore_mesh = trimesh.util.concatenate(pores)
    pore_mesh.visual.material = mat((0.98, 0.80, 0.35, 1.0), 0.45)
    scene.add_geometry(pore_mesh, node_name="nuclear-pores")
    # Chất nhiễm sắc: sợi xoắn ngẫu nhiên có kiểm soát trong nhân
    strands = []
    rng2 = np.random.default_rng(42)
    for _ in range(18):
        p = rng2.normal(size=3)
        p = p / np.linalg.norm(p) * rng2.uniform(0.5, 2.2)
        for _step in range(12):
            strands.append(sphere(0.13, center=tuple(p), subdiv=1))
            step = rng2.normal(size=3)
            step = step / np.linalg.norm(step) * 0.34
            p = p + step
            if np.linalg.norm(p) > 3.3:
                p = p / np.linalg.norm(p) * 3.3
    chromatin = trimesh.util.concatenate(strands)
    chromatin.visual.material = mat((0.38, 0.26, 0.80, 1.0), 0.55)
    scene.add_geometry(chromatin, node_name="chromatin")
    # Hạch nhân: khối đặc lệch tâm
    nucleolus = sphere(1.05, center=(1.15, 0.75, 0.9), subdiv=3)
    nucleolus.visual.material = mat((0.85, 0.35, 0.55, 1.0), 0.5)
    scene.add_geometry(nucleolus, node_name="nucleolus")
    return scene


def golgi():
    scene = trimesh.Scene()
    # Chồng túi dẹt cong: mặt cis (dưới, nhận) -> trans (trên, xuất)
    cis, medial, trans = [], [], []
    layers = [
        (-2.2, 3.3, 2.25), (-1.45, 3.55, 2.45), (-0.7, 3.7, 2.55),
        (0.05, 3.65, 2.5), (0.8, 3.45, 2.35), (1.55, 3.1, 2.1), (2.25, 2.6, 1.8),
    ]
    for i, (y, rx, rz) in enumerate(layers):
        sac = sphere(1.0, center=(0.14 * math.sin(i * 1.3), y, 0),
                     scale=(rx, 0.30, rz), subdiv=3)
        (cis if i < 2 else medial if i < 5 else trans).append(sac)
    cis_mesh = trimesh.util.concatenate(cis)
    cis_mesh.visual.material = mat((0.20, 0.65, 0.55, 1.0), 0.5)
    scene.add_geometry(cis_mesh, node_name="cis-cisternae")
    medial_mesh = trimesh.util.concatenate(medial)
    medial_mesh.visual.material = mat((0.30, 0.75, 0.45, 1.0), 0.5)
    scene.add_geometry(medial_mesh, node_name="medial-cisternae")
    trans_mesh = trimesh.util.concatenate(trans)
    trans_mesh.visual.material = mat((0.55, 0.85, 0.35, 1.0), 0.5)
    scene.add_geometry(trans_mesh, node_name="trans-cisternae")
    # Túi vận chuyển: hạt cầu quanh rìa, nhiều ở mặt trans (seed cố định)
    rng = np.random.default_rng(20261218)
    vesicles = []
    for _ in range(90):
        y = rng.uniform(-3.1, 3.4)
        ang = rng.uniform(0, 2 * math.pi)
        rr = rng.uniform(3.1, 3.95)
        vesicles.append(sphere(rng.uniform(0.16, 0.34),
                               center=(rr * math.cos(ang) * 0.95, y, rr * math.sin(ang) * 0.68),
                               subdiv=1))
    vesicle_mesh = trimesh.util.concatenate(vesicles)
    vesicle_mesh.visual.material = mat((0.98, 0.80, 0.40, 1.0), 0.45)
    scene.add_geometry(vesicle_mesh, node_name="vesicles")
    return scene



def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "assets/models"
    os.makedirs(out, exist_ok=True)
    builders = {
        "adipocyte": adipocyte,
        "goblet-cell": goblet,
        "endothelial-cell": endothelial,
        "mitochondrion": mitochondrion,
        "cell-nucleus": nucleus,
        "golgi-apparatus": golgi,
    }
    only = sys.argv[2:] if len(sys.argv) > 2 else list(builders)
    for name in only:
        scene = builders[name]()
        path = os.path.join(out, f"{name}.glb")
        scene.export(path)
        check = trimesh.load(path)
        nodes = sorted(n for n in check.graph.nodes_geometry)
        print(path, os.path.getsize(path), "bytes; nodes:", nodes,
              "bounds:", np.round(check.bounds, 2).tolist())


if __name__ == "__main__":
    main()
