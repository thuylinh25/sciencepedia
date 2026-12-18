#!/usr/bin/env python3
"""Dựng mô hình SƠ ĐỒ tế bào mỡ (adipocyte) + tế bào đài (goblet cell)
+ tế bào nội mô (endothelial cell) + 6 mô hình thực vật/vi sinh:
tế bào khí khổng (guard-cells), hạt phấn (pollen-grain), mạch gỗ
(xylem-vessel), tế bào lông hút (root-hair-cell), tảo lục đơn bào
(chlamydomonas) và vi khuẩn lam dạng sợi (cyanobacterium).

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


def mat(rgba, roughness=0.55, double=False):
    return PBRMaterial(
        baseColorFactor=[int(c * 255) for c in rgba],
        roughnessFactor=roughness,
        metallicFactor=0.0,
        alphaMode="BLEND" if rgba[3] < 1.0 else "OPAQUE",
        doubleSided=double,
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


def _align_z(mesh, direction):
    """Xoay trục +Z của mesh (trục hình trụ/nón trimesh) về `direction`."""
    d = np.asarray(direction, dtype=float)
    d = d / np.linalg.norm(d)
    axis = np.cross([0, 0, 1], d)
    if np.linalg.norm(axis) < 1e-8:
        if d[2] < 0:
            mesh.apply_transform(
                trimesh.transformations.rotation_matrix(math.pi, [1, 0, 0]))
        return mesh
    angle = math.acos(max(-1.0, min(1.0, d[2])))
    mesh.apply_transform(trimesh.transformations.rotation_matrix(angle, axis))
    return mesh


def tube(points, radii, sections=12, joint_subdiv=2, joints=True):
    """Ống dọc đường gấp khúc; `radii` là số hoặc danh sách theo điểm."""
    pts = [np.asarray(p, dtype=float) for p in points]
    if np.isscalar(radii):
        radii = [radii] * len(pts)
    parts = []
    for i in range(len(pts) - 1):
        seg = pts[i + 1] - pts[i]
        cyl = trimesh.creation.cylinder(
            radius=(radii[i] + radii[i + 1]) / 2,
            height=np.linalg.norm(seg), sections=sections)
        _align_z(cyl, seg)
        cyl.apply_translation((pts[i] + pts[i + 1]) / 2)
        parts.append(cyl)
    for p, r in zip(pts, radii) if joints else []:
        parts.append(sphere(r, center=tuple(p), subdiv=joint_subdiv))
    return trimesh.util.concatenate(parts)


def cut(mesh, keep):
    """Giữ các mặt mà tâm mặt thỏa `keep(centroids) -> bool array` (cắt mở)."""
    centroids = mesh.triangles.mean(axis=1)
    faces = mesh.faces[keep(centroids)]
    return trimesh.Trimesh(vertices=mesh.vertices.copy(), faces=faces,
                           process=False)


def ring(major, minor, center, axis=(0, 1, 0), sections=(48, 8)):
    """Vòng torus với trục lỗ hướng theo `axis` (mặc định torus quanh Z)."""
    m = trimesh.creation.torus(major_radius=major, minor_radius=minor,
                               major_sections=sections[0], minor_sections=sections[1])
    _align_z(m, axis)
    m.apply_translation(center)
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


def guard_cells():
    scene = trimesh.Scene()
    # Tế bào biểu bì lát nền (pavement) phẳng quanh khí khổng làm ngữ cảnh
    pavement = []
    rng = np.random.default_rng(20261218)
    for gx in (-2.85, -0.95, 0.95, 2.85):
        for gz in (-2.84, -1.42, 0.0, 1.42, 2.84):
            if abs(gx) < 2.2 and abs(gz) < 3.0:
                continue  # chừa chỗ cho cặp tế bào bảo vệ
            jx, jz = rng.uniform(-0.14, 0.14, 2)
            pavement.append(sphere(
                1.0, center=(gx + jx, -0.42, gz + jz),
                scale=(1.02, 0.3, 0.84), subdiv=2))
    cells = trimesh.util.concatenate(pavement)
    cells.visual.material = mat((0.3, 0.58, 0.3, 0.92), 0.6)
    scene.add_geometry(cells, node_name="pavement-cells")
    # Cặp tế bào bảo vệ hình hạt đậu ôm lỗ khí mở ở giữa (khe dọc trục Z)
    bodies, chloroplasts, vacuoles, nuclei = [], [], [], []
    for side in (-1, 1):
        # Ellipsoid uốn cong: giữa phình ra ngoài, hai đầu chụm lại
        # ôm lỗ khí hình thấu kính ở giữa
        cell = sphere(1.0, scale=(0.92, 0.76, 2.9), subdiv=4)
        v = cell.vertices.copy()
        v[:, 0] += side * (0.3 + 1.2 * (1 - (v[:, 2] / 2.9) ** 2))
        cell.vertices = v
        bodies.append(cell)
        # Lục lạp: đĩa xanh nằm sát mặt trên trong từng tế bào
        for t in (0.16, 0.3, 0.44, 0.58, 0.72, 0.86):
            z = -2.85 + 5.7 * t
            x = side * (0.3 + 1.2 * (1 - (z / 2.9) ** 2)) + side * 0.2
            chloroplasts.append(sphere(
                1.0, center=(x, 0.6, z),
                scale=(0.38, 0.17, 0.27), subdiv=2))
        # Không bào lớn trong mờ kéo dài theo thân tế bào
        vacuoles.append(sphere(
            1.0, center=(side * 1.5, 0.12, -0.5),
            scale=(0.5, 0.52, 1.5), subdiv=3))
        nuclei.append(sphere(0.44, center=(side * 1.32, 0.38, 1.5), subdiv=3))
    body = trimesh.util.concatenate(bodies)
    body.visual.material = mat((0.22, 0.62, 0.28, 0.52), 0.5)
    scene.add_geometry(body, node_name="guard-cells")
    chloro = trimesh.util.concatenate(chloroplasts)
    chloro.visual.material = mat((0.08, 0.5, 0.18, 1.0), 0.45)
    scene.add_geometry(chloro, node_name="chloroplasts")
    vac = trimesh.util.concatenate(vacuoles)
    vac.visual.material = mat((0.45, 0.82, 0.9, 0.65), 0.35)
    scene.add_geometry(vac, node_name="vacuoles")
    nuc = trimesh.util.concatenate(nuclei)
    nuc.visual.material = mat((0.42, 0.3, 0.78, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nuclei")
    return scene


def pollen_grain():
    scene = trimesh.Scene()
    # Hướng nêm cắt mở hướng về phía người xem (+X/+Z, hơi lên)
    wedge = np.array([1.0, 0.95, 0.4])
    aperture_dirs = [np.asarray(d, float) / np.linalg.norm(d) for d in
                     [(-0.55, -0.15, 0.82), (0.05, -0.92, 0.4),
                      (-0.2, 0.3, -0.95)]]
    wedge = wedge / np.linalg.norm(wedge)

    def outside_wedge(cos_limit):
        return lambda c: (c / np.linalg.norm(c, axis=1, keepdims=True)
                          @ wedge) < cos_limit

    # Vỏ ngoài exine có gai (echinate), cắt nêm để thấy lớp trong
    shell = cut(sphere(3.15, subdiv=4), outside_wedge(0.62))
    spikes = []
    rng = np.random.default_rng(20261218)
    n = 150
    for i in range(n):  # phân bố Fibonacci đều trên mặt cầu
        y = 1 - 2 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1 - y * y))
        theta = i * 2.399963
        d = np.array([r * math.cos(theta), y, r * math.sin(theta)])
        if d @ wedge > 0.6 or any(d @ a > 0.9 for a in aperture_dirs):
            continue
        cone = trimesh.creation.cone(radius=0.27, height=0.95, sections=8)
        _align_z(cone, d)  # gốc nón ở gốc toạ độ, đỉnh hướng ra ngoài
        cone.apply_translation(d * 3.02)
        spikes.append(cone)
    exine = trimesh.util.concatenate([shell] + spikes)
    exine.visual.material = mat((0.85, 0.52, 0.12, 1.0), 0.55, double=True)
    scene.add_geometry(exine, node_name="exine")
    # Ba lỗ nảy mầm (aperture) sẫm màu trên vỏ, tránh nêm cắt
    apertures = []
    for d in aperture_dirs:
        d = np.asarray(d, dtype=float)
        d = d / np.linalg.norm(d)
        patch = sphere(1.0, scale=(0.8, 0.8, 0.3), subdiv=3)
        _align_z(patch, d)
        patch.apply_translation(d * 3.16)
        apertures.append(patch)
    ap = trimesh.util.concatenate(apertures)
    ap.visual.material = mat((0.34, 0.17, 0.05, 1.0), 0.6)
    scene.add_geometry(ap, node_name="apertures")
    # Lớp trong intine mỏng, cắt nêm rộng hơn exine
    intine = cut(sphere(2.82, subdiv=4), outside_wedge(0.45))
    intine.visual.material = mat((0.98, 0.88, 0.66, 1.0), 0.5, double=True)
    scene.add_geometry(intine, node_name="intine")
    # Tế bào sinh dưỡng lớn trong mờ chứa tế bào sinh sản hình thoi
    vegetative = cut(sphere(2.42, subdiv=4), outside_wedge(0.22))
    vegetative.visual.material = mat((0.9, 0.58, 0.16, 0.9), 0.5,
                                     double=True)
    scene.add_geometry(vegetative, node_name="vegetative-cell")
    generative = sphere(1.0, center=(0.78, 0.62, 0.32),
                        scale=(1.05, 0.68, 0.6), subdiv=3)
    generative.visual.material = mat((0.88, 0.3, 0.15, 1.0), 0.45)
    scene.add_geometry(generative, node_name="generative-cell")
    return scene


def xylem_vessel():
    scene = trimesh.Scene()
    # Ba đoạn mạch (vessel element) xếp chồng, thành rỗng, cắt bỏ 1/4
    # phía trước (+X/+Z) để thấy lòng mạch và đĩa thủng bên trong
    segments = []
    for y0, y1 in [(-4.0, -1.42), (-1.24, 1.24), (1.42, 4.0)]:
        profile = [(1.92, y0), (1.92, y1), (1.52, y1), (1.52, y0), (1.92, y0)]
        segments.append(cut(lathe(profile, sections=56),
                            lambda c: ~((c[:, 0] > 0.05) & (c[:, 2] > 0.05))))
    vessel = trimesh.util.concatenate(segments)
    vessel.visual.material = mat((0.78, 0.6, 0.4, 0.92), 0.6, double=True)
    scene.add_geometry(vessel, node_name="vessel-elements")
    # Đĩa thủng (perforation plate) ở hai khớp nối: vành + thanh ngang
    plates = []
    for y in (-1.33, 1.33):
        plates.append(cut(
            lathe([(1.52, y - 0.09), (1.52, y + 0.09), (0.88, y + 0.09),
                   (0.88, y - 0.09), (1.52, y - 0.09)], sections=64),
            lambda c: ~((c[:, 0] > 0.05) & (c[:, 2] > 0.05))))
        for off in (-0.44, 0.0, 0.44):
            bar = trimesh.creation.box(extents=(1.76, 0.13, 0.16))
            bar.apply_translation((0, y, off))
            plates.append(bar)
    plate = trimesh.util.concatenate(plates)
    plate.visual.material = mat((0.55, 0.36, 0.18, 1.0), 0.55)
    scene.add_geometry(plate, node_name="perforation-plate")
    # Dày hoá lignin dạng xoắn ốc bám mặt trong thành mạch
    helix = []
    for i in range(121):
        t = i / 120
        ang = t * 5 * 2 * math.pi
        helix.append((1.5 * math.cos(ang), -3.85 + 7.7 * t,
                      1.5 * math.sin(ang)))
    lignin = tube(helix, 0.15, sections=10, joints=False)
    lignin.visual.material = mat((0.4, 0.19, 0.09, 1.0), 0.5)
    scene.add_geometry(lignin, node_name="lignin-thickening")
    # Lỗ thông có viền (bordered pit): vòng nổi + chấm sẫm trên thành ngoài
    pits = []
    rng = np.random.default_rng(20261218)
    for row, y in enumerate(np.linspace(-3.5, 3.5, 8)):
        for k in range(6):
            ang = 2 * math.pi * (k + 0.5 * (row % 2)) / 6 + rng.uniform(-0.06, 0.06)
            d = np.array([math.cos(ang), 0, math.sin(ang)])
            if d[0] > 0.1 and d[2] > 0.1:
                continue  # tránh phần tư đã cắt
            pits.append(ring(0.21, 0.07, tuple(d * 1.93 + [0, y, 0]),
                             axis=tuple(d), sections=(28, 7)))
            dot = sphere(1.0, scale=(0.11, 0.11, 0.06), subdiv=2)
            _align_z(dot, d)
            dot.apply_translation(d * 1.94 + [0, y, 0])
            pits.append(dot)
    pit_mesh = trimesh.util.concatenate(pits)
    pit_mesh.visual.material = mat((0.36, 0.2, 0.1, 1.0), 0.55)
    scene.add_geometry(pit_mesh, node_name="bordered-pits")
    return scene


def root_hair_cell():
    scene = trimesh.Scene()
    # Thân tế bào biểu bì rễ (khối bên trái), trong mờ thấy bào quan
    body = sphere(1.0, center=(-2.35, 0, 0), scale=(1.55, 2.05, 1.55),
                  subdiv=4)
    body.visual.material = mat((0.25, 0.65, 0.32, 0.45), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    # Lông hút: ống dài cong nhẹ vươn sang phải, đầu tròn
    hair_pts = [(-1.1, 0.25, 0), (0.2, 0.42, 0), (1.6, 0.62, 0),
                (2.8, 0.85, 0), (3.62, 1.05, 0)]
    hair = trimesh.util.concatenate([
        tube(hair_pts, [0.58, 0.5, 0.44, 0.4, 0.36], sections=16,
             joints=False),
        sphere(0.36, center=hair_pts[-1], subdiv=3),
        sphere(0.58, center=hair_pts[0], subdiv=3),
    ])
    hair.visual.material = mat((0.42, 0.78, 0.42, 0.42), 0.5)
    scene.add_geometry(hair, node_name="root-hair")
    # Không bào trung tâm lớn, kéo dài vào tận lông hút
    vac_parts = [sphere(1.0, center=(-2.45, -0.15, 0),
                        scale=(1.05, 1.6, 1.05), subdiv=3),
                 tube([(-1.4, 0.28, 0), (0.2, 0.42, 0), (1.6, 0.62, 0),
                       (2.75, 0.84, 0)],
                      [0.36, 0.3, 0.26, 0.2], sections=12, joints=False)]
    vacuole = trimesh.util.concatenate(vac_parts)
    vacuole.visual.material = mat((0.35, 0.75, 0.88, 0.55), 0.35)
    scene.add_geometry(vacuole, node_name="vacuole")
    # Nhân nằm trong lông hút (di chuyển theo đầu lông khi mọc)
    nucleus = sphere(0.46, center=(2.35, 0.78, 0), subdiv=3)
    nucleus.visual.material = mat((0.42, 0.3, 0.78, 1.0), 0.5)
    scene.add_geometry(nucleus, node_name="nucleus")
    # Ti thể: bầu dục nhỏ màu cam rải ở thân và dọc lông hút
    rng = np.random.default_rng(20261218)
    mitos = []
    for _ in range(10):
        mitos.append(sphere(
            1.0, center=(-2.35 + rng.uniform(-1.0, 1.0),
                         rng.uniform(-1.7, 1.7), rng.uniform(-0.9, 0.9)),
            scale=(0.3, 0.17, 0.17), subdiv=2))
    for x in (-0.2, 0.9, 1.9, 3.05):
        y = 0.42 + 0.17 * x
        mitos.append(sphere(1.0, center=(x, y + 0.18, 0.12),
                            scale=(0.27, 0.15, 0.15), subdiv=2))
    mito = trimesh.util.concatenate(mitos)
    mito.visual.material = mat((0.85, 0.3, 0.02, 1.0), 0.45)
    scene.add_geometry(mito, node_name="mitochondria")
    return scene


def chlamydomonas():
    scene = trimesh.Scene()
    # Thân hình trứng trong mờ, cực trước (có roi) ở trên
    body = sphere(1.0, center=(0, -0.72, 0), scale=(2.0, 2.82, 2.0),
                  subdiv=4)
    body.visual.material = mat((0.42, 0.78, 0.48, 0.28), 0.45)
    scene.add_geometry(body, node_name="cell-body")
    # Hai roi cong vươn lên từ cực trước
    flagella = []
    for side in (-1, 1):
        pts = []
        for i in range(13):  # đường cong Bézier bậc hai cho roi mượt
            t = i / 12
            x = ((1 - t) ** 2 * 0.34 + 2 * (1 - t) * t * 0.7
                 + t ** 2 * 2.45)
            y = ((1 - t) ** 2 * 1.95 + 2 * (1 - t) * t * 3.9
                 + t ** 2 * 4.22)
            pts.append((side * x, y, 0.1 * t))
        flagella.append(tube(pts, [0.1 - 0.045 * i / 12 for i in range(13)],
                             sections=8, joints=False))
    flag = trimesh.util.concatenate(flagella)
    flag.visual.material = mat((0.1, 0.45, 0.42, 1.0), 0.5)
    scene.add_geometry(flag, node_name="flagella")
    # Lục lạp hình chén ôm nửa dưới tế bào, miệng chén mở lên trên
    cup = sphere(1.0, center=(0, -1.15, 0), scale=(1.68, 2.05, 1.68),
                 subdiv=4)
    cup = cut(cup, lambda c: (c[:, 1] < 0.55)
              & ~((c[:, 2] > 0.8) & (c[:, 1] < -0.9)))
    cup.visual.material = mat((0.09, 0.52, 0.19, 0.95), 0.5, double=True)
    scene.add_geometry(cup, node_name="chloroplast")
    # Hạch tạo bột (pyrenoid) ở đáy chén lục lạp
    pyrenoid = sphere(0.64, center=(0, -2.05, 0), subdiv=3)
    pyrenoid.visual.material = mat((0.82, 0.92, 0.6, 1.0), 0.45)
    scene.add_geometry(pyrenoid, node_name="pyrenoid")
    # Nhân ở giữa, phía trên miệng chén
    nucleus = sphere(0.64, center=(0, 0.72, 0), subdiv=3)
    nucleus.visual.material = mat((0.42, 0.3, 0.78, 1.0), 0.5)
    scene.add_geometry(nucleus, node_name="nucleus")
    # Điểm mắt (eyespot) cam đỏ áp sát thành bên
    eyespot = sphere(1.0, scale=(0.42, 0.28, 0.14), subdiv=3)
    _align_z(eyespot, (0.78, 0.25, 0.58))
    eyespot.apply_translation((1.58, 0.42, 0.92))
    eyespot.visual.material = mat((0.96, 0.45, 0.08, 1.0), 0.4)
    scene.add_geometry(eyespot, node_name="eyespot")
    return scene


def cyanobacterium():
    scene = trimesh.Scene()
    # Sợi 8 tế bào hình hạt chuỗi; 2 tế bào đầu cắt mở mặt trước
    centers = [-2.87 + 0.82 * i for i in range(8)]
    cells = []
    for i, x in enumerate(centers):
        if i == 6:
            continue  # dị bào riêng ở dưới
        cell = sphere(0.88, center=(x, 0, 0), scale=(0.56, 1.0, 1.0),
                      subdiv=3)
        if i in (0, 1):
            cell = cut(cell, lambda c: c[:, 2] < 0.18)
        cells.append(cell)
    filament = trimesh.util.concatenate(cells)
    filament.visual.material = mat((0.07, 0.57, 0.49, 0.45), 0.5,
                                   double=True)
    scene.add_geometry(filament, node_name="filament-cells")
    # Dị bào (heterocyst): tế bào lớn hơn, nhạt màu, thành dày (vòng viền)
    hetero = trimesh.util.concatenate([
        sphere(1.02, center=(centers[6], 0, 0), scale=(0.62, 1.0, 1.0),
               subdiv=3),
        ring(1.0, 0.09, (centers[6], 0, 0), axis=(1, 0, 0)),
    ])
    hetero.visual.material = mat((0.88, 0.9, 0.62, 0.95), 0.55)
    scene.add_geometry(hetero, node_name="heterocyst")
    # Bao nhầy (sheath) trong mờ bọc quanh cả sợi
    sheath = sphere(1.0, scale=(4.0, 1.12, 1.12), subdiv=3)
    sheath.visual.material = mat((0.65, 0.88, 0.82, 0.25), 0.4)
    scene.add_geometry(sheath, node_name="sheath")
    # Màng thylakoid: vòng xếp chồng trong 2 tế bào cắt mở
    rings = []
    for i in (0, 1):
        for dx in (-0.24, -0.08, 0.08, 0.24):
            rings.append(ring(0.42, 0.1, (centers[i] + dx, 0, -0.18),
                              axis=(1, 0, 0)))
    thylakoids = trimesh.util.concatenate(rings)
    thylakoids.visual.material = mat((0.06, 0.48, 0.3, 1.0), 0.5)
    scene.add_geometry(thylakoids, node_name="thylakoids")
    # Vùng nhân (nucleoid): cụm sợi ADN khuếch tán, KHÔNG phải cầu đặc —
    # nhiều hạt nhỏ bất định hình trong 2 tế bào giữa sợi
    rng = np.random.default_rng(20261218)
    blobs = []
    for i in (3, 4):
        for _ in range(22):
            blobs.append(sphere(
                rng.uniform(0.12, 0.23),
                center=(centers[i] + rng.uniform(-0.22, 0.22),
                        rng.uniform(-0.42, 0.42),
                        rng.uniform(-0.42, 0.42)),
                subdiv=1))
    nucleoid = trimesh.util.concatenate(blobs)
    nucleoid.visual.material = mat((0.5, 0.34, 0.92, 0.95), 0.6)
    scene.add_geometry(nucleoid, node_name="nucleoid")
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


def cone_cell():
    """Tế bào nón: đoạn ngoài hình nón (đĩa màng thuôn dần, khác đoạn
    ngoài hình que của tế bào que), đoạn trong giàu ti thể, nhân và
    đầu synap dạng chân (pedicle) dẹt."""
    scene = trimesh.Scene()
    # Đoạn ngoài: chồng đĩa màng đường kính giảm dần lên đỉnh -> hình nón
    discs = []
    for i in range(26):
        t = i / 25
        y = 1.55 + t * 2.35
        r = 0.95 - 0.62 * t
        discs.append(sphere(1.0, center=(0, y, 0), scale=(r, 0.055, r), subdiv=2))
    outer = trimesh.util.concatenate(discs)
    outer.visual.material = mat((0.85, 0.22, 0.30, 1.0), 0.45)
    scene.add_geometry(outer, node_name="outer-segment")
    # Ti thể cụm ở đoạn trong (ellipsoid) ngay dưới đoạn ngoài
    rng = np.random.default_rng(20261218)
    mitos = []
    for _ in range(26):
        ang = rng.uniform(0, 2 * math.pi)
        rr = 0.72 * math.sqrt(rng.uniform(0, 1))
        y = rng.uniform(0.15, 1.35)
        mitos.append(sphere(0.30, center=(rr * math.cos(ang), y, rr * math.sin(ang)),
                            scale=(0.62, 1.25, 0.62), subdiv=2))
    mito_mesh = trimesh.util.concatenate(mitos)
    mito_mesh.visual.material = mat((0.95, 0.45, 0.08, 1.0), 0.5)
    scene.add_geometry(mito_mesh, node_name="mitochondria")
    # Nhân ở thân dưới
    nuc = sphere(0.72, center=(0, -1.15, 0), subdiv=4)
    nuc.visual.material = mat((0.45, 0.32, 0.80, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Đầu synap (pedicle): chân dẹt + túi synap nhỏ bên trong
    pedicle = sphere(1.0, center=(0, -3.45, 0), scale=(1.05, 0.5, 0.8), subdiv=3)
    ves = []
    for _ in range(40):
        ang = rng.uniform(0, 2 * math.pi)
        rr = 0.8 * math.sqrt(rng.uniform(0, 1))
        ves.append(sphere(0.11, center=(rr * math.cos(ang),
                                        rng.uniform(-3.75, -3.2),
                                        rr * 0.7 * math.sin(ang)), subdiv=1))
    terminal = trimesh.util.concatenate([pedicle] + ves)
    terminal.visual.material = mat((0.95, 0.68, 0.15, 1.0), 0.45)
    scene.add_geometry(terminal, node_name="synaptic-terminal")
    # Thân tế bào trong mờ: đoạn trong phình + sợi trục mảnh xuống pedicle
    profile = [
        (0.02, -3.9), (0.95, -3.85), (1.05, -3.45), (0.55, -3.0),
        (0.34, -2.5), (0.62, -1.9), (0.85, -1.15), (0.8, -0.45),
        (1.02, 0.25), (1.05, 0.95), (0.95, 1.5), (0.6, 1.72),
        (0.02, 1.78),
    ]
    body = lathe(profile)
    body.visual.material = mat((0.55, 0.75, 0.95, 0.20), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    return scene


def schwann_cell():
    """Tế bào Schwann: một tế bào quấn myelin quanh MỘT đoạn sợi trục
    ngoại biên; khe hở giữa hai đoạn myelin là eo Ranvier; nhân nằm ở
    lớp bào tương ngoài cùng, bao ngoài là màng đáy (basal lamina)."""
    scene = trimesh.Scene()
    # Sợi trục: hai đoạn dưới myelin (đoạn giữa là eo Ranvier riêng)
    axon_parts = []
    for x0, x1 in [(-4.0, -0.42), (0.42, 4.0)]:
        axon_parts.append(tube([(x0, 0, 0), (x1, 0, 0)], 0.52, sections=24, joints=False))
    axon = trimesh.util.concatenate(axon_parts)
    axon.visual.material = mat((0.98, 0.75, 0.45, 1.0), 0.5)
    scene.add_geometry(axon, node_name="axon")
    # Eo Ranvier: đoạn sợi trục trần giữa hai bao myelin, màu sáng hơn
    node = tube([(-0.42, 0, 0), (0.42, 0, 0)], 0.54, sections=24, joints=False)
    node.visual.material = mat((0.99, 0.45, 0.30, 1.0), 0.4)
    scene.add_geometry(node, node_name="node-of-ranvier")
    # Bao myelin: hai đoạn ống nhiều lớp (vòng đồng tâm ở mặt cắt hai đầu)
    myelin_parts = []
    for x0, x1 in [(-3.55, -0.5), (0.5, 3.55)]:
        myelin_parts.append(tube([(x0, 0, 0), (x1, 0, 0)], 1.32, sections=36, joints=False))
        for xe in (x0, x1):
            for r in (0.72, 0.95, 1.18):
                myelin_parts.append(ring(r, 0.07, (xe, 0, 0), axis=(1, 0, 0)))
    myelin = trimesh.util.concatenate(myelin_parts)
    myelin.visual.material = mat((0.92, 0.85, 0.62, 1.0), 0.5)
    scene.add_geometry(myelin, node_name="myelin-sheath")
    # Nhân dẹt trong lớp bào tương ngoài của đoạn myelin phải
    nuc = sphere(0.62, center=(1.9, 1.28, 0.55), scale=(1.5, 0.5, 0.9), subdiv=3)
    nuc.visual.material = mat((0.45, 0.32, 0.80, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Màng đáy bao ngoài hai đoạn Schwann (ống trong mờ)
    lamina_parts = []
    for x0, x1 in [(-3.62, -0.44), (0.44, 3.62)]:
        lamina_parts.append(tube([(x0, 0, 0), (x1, 0, 0)], 1.48, sections=36, joints=False))
    lamina = trimesh.util.concatenate(lamina_parts)
    lamina.visual.material = mat((0.55, 0.80, 0.95, 0.16), 0.55)
    scene.add_geometry(lamina, node_name="basal-lamina")
    return scene


def microglia():
    """Vi bào đệm ở trạng thái nghỉ (ramified): thân nhỏ, nhiều nhánh
    phân cành mảnh vươn ra quét môi trường quanh; lysosome trong thân."""
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261219)
    # Nhánh phân cành: cây đệ quy xác định từ thân
    branches = []

    def grow(start, direction, length, radius, depth):
        end = start + direction * length
        branches.append(tube([tuple(start), tuple(end)],
                             [radius, radius * 0.72], sections=7,
                             joint_subdiv=1))
        if depth == 0:
            branches.append(sphere(radius * 0.9, center=tuple(end), subdiv=1))
            return
        for _ in range(2):
            jitter = rng.normal(size=3)
            jitter -= jitter.dot(direction) * direction
            nd = direction + 0.75 * jitter / (np.linalg.norm(jitter) + 1e-9)
            nd = nd / np.linalg.norm(nd)
            grow(end, nd, length * rng.uniform(0.68, 0.82),
                 radius * 0.7, depth - 1)

    for i in range(8):
        # hướng ban đầu theo lưới Fibonacci quanh thân (đều mọi phía)
        phi = math.acos(1 - 2 * (i + 0.5) / 8)
        theta = math.pi * (1 + math.sqrt(5)) * i
        v = np.array([math.sin(phi) * math.cos(theta), math.cos(phi),
                      math.sin(phi) * math.sin(theta)])
        grow(v * 0.7, v, 1.30, 0.23, 3)
    processes = trimesh.util.concatenate(branches)
    processes.visual.material = mat((0.12, 0.62, 0.48, 1.0), 0.5)
    scene.add_geometry(processes, node_name="processes")
    # Thân tế bào (soma) nhỏ ở giữa
    soma = sphere(1.05, scale=(1.15, 0.9, 1.0), subdiv=3)
    soma.visual.material = mat((0.25, 0.62, 0.52, 0.55), 0.55)
    scene.add_geometry(soma, node_name="soma")
    # Nhân lệch tâm
    nuc = sphere(0.55, center=(-0.25, 0.12, 0.2), scale=(1.2, 0.85, 0.95), subdiv=3)
    nuc.visual.material = mat((0.45, 0.32, 0.80, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Lysosome: hạt enzyme tiêu hoá trong thân
    lysos = []
    for _ in range(22):
        v = rng.normal(size=3)
        v = v / np.linalg.norm(v) * rng.uniform(0.45, 0.85)
        lysos.append(sphere(rng.uniform(0.13, 0.22),
                            center=(v[0] * 1.1, v[1] * 0.85, v[2]), subdiv=2))
    lyso_mesh = trimesh.util.concatenate(lysos)
    lyso_mesh.visual.material = mat((0.95, 0.42, 0.08, 1.0), 0.45)
    scene.add_geometry(lyso_mesh, node_name="lysosomes")
def dendritic_cell():
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261218)
    # Thân tế bào trung tâm trong mờ
    body = sphere(1.55, scale=(1.15, 0.95, 1.0), subdiv=3)
    body.visual.material = mat((0.20, 0.62, 0.68, 0.38), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    # Nhân lệch tâm, hình hạt đậu
    nuc = sphere(0.85, center=(-0.35, -0.25, 0.2), scale=(1.15, 0.8, 0.9), subdiv=3)
    nuc.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Tua nhánh (dendrite): 14 tua chính toả mọi hướng, mỗi tua chẻ 2 nhánh con
    dendrites = []
    tips = []
    for i in range(14):
        # hướng đều trên mặt cầu (Fibonacci) + nhiễu seed cố định
        y = 1 - 2 * (i + 0.5) / 14
        r = math.sqrt(max(0.0, 1 - y * y))
        theta = i * 2.399963 + rng.uniform(-0.15, 0.15)
        d = np.array([r * math.cos(theta), y, r * math.sin(theta)])
        mid = d * rng.uniform(2.3, 2.7) + rng.normal(0, 0.18, 3)
        end = d * rng.uniform(3.3, 3.7) + rng.normal(0, 0.25, 3)
        dendrites.append(tube([tuple(d * 0.9), tuple(mid), tuple(end)],
                              [0.30, 0.19, 0.09], sections=8, joint_subdiv=1))
        tips.append(end)
        for _ in range(2):
            bd = end + rng.normal(0, 0.55, 3) + d * rng.uniform(0.3, 0.7)
            bd = bd / np.linalg.norm(bd) * min(np.linalg.norm(bd), 3.75)
            dendrites.append(tube([tuple(mid), tuple((mid + bd) / 2), tuple(bd)],
                                  [0.13, 0.09, 0.05], sections=7, joint_subdiv=1))
            tips.append(bd)
    dend = trimesh.util.concatenate(dendrites)
    dend.visual.material = mat((0.16, 0.55, 0.62, 1.0), 0.55)
    scene.add_geometry(dend, node_name="dendrites")
    # Phân tử MHC II trên đầu tua: cuống ngắn + chạc hai đầu kẹp mảnh kháng nguyên
    mhc = []
    antigens = []
    for tip in tips[::2]:
        d = tip / np.linalg.norm(tip)
        base = tip - d * 0.05
        top = tip + d * 0.34
        mhc.append(tube([tuple(base), tuple(top)], [0.055, 0.055], sections=5, joint_subdiv=1))
        side = np.cross(d, [0, 1, 0])
        if np.linalg.norm(side) < 0.2:
            side = np.cross(d, [1, 0, 0])
        side = side / np.linalg.norm(side)
        for s in (-1, 1):
            prong_end = top + d * 0.22 + side * 0.13 * s
            mhc.append(tube([tuple(top), tuple(prong_end)], [0.045, 0.04], sections=5, joint_subdiv=1))
        antigens.append(sphere(0.11, center=tuple(top + d * 0.20), subdiv=1))
    mhc_mesh = trimesh.util.concatenate(mhc)
    mhc_mesh.visual.material = mat((0.98, 0.72, 0.22, 1.0), 0.45)
    scene.add_geometry(mhc_mesh, node_name="mhc-molecules")
    ag_mesh = trimesh.util.concatenate(antigens)
    ag_mesh.visual.material = mat((0.90, 0.25, 0.30, 1.0), 0.45)
    scene.add_geometry(ag_mesh, node_name="antigen-fragments")
    return scene


def mast_cell():
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261219)
    # Thân tròn trong mờ
    body = sphere(3.55, subdiv=3)
    body.visual.material = mat((0.92, 0.45, 0.62, 0.20), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    # Hạt histamine: hàng trăm hạt tím-hồng lấp đầy bào tương
    granules = []
    for _ in range(260):
        v = rng.normal(0, 1, 3)
        v = v / np.linalg.norm(v) * 3.15 * (rng.uniform(0, 1) ** (1 / 3))
        if np.linalg.norm(v - np.array([0.7, -0.5, 0.3])) < 1.25:
            continue  # chừa chỗ cho nhân
        granules.append(sphere(rng.uniform(0.20, 0.34), center=tuple(v), subdiv=1))
    gran = trimesh.util.concatenate(granules)
    gran.visual.material = mat((0.62, 0.22, 0.72, 1.0), 0.45)
    scene.add_geometry(gran, node_name="histamine-granules")
    # Nhân tròn, thường bị hạt che khuất một phần
    nuc = sphere(1.05, center=(0.7, -0.5, 0.3), subdiv=3)
    nuc.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Thụ thể IgE hình chữ Y trên màng
    receptors = []
    for i in range(46):
        y = 1 - 2 * (i + 0.5) / 46
        r = math.sqrt(max(0.0, 1 - y * y))
        theta = i * 2.399963
        d = np.array([r * math.cos(theta), y, r * math.sin(theta)])
        base = d * 3.5
        top = d * 3.8
        receptors.append(tube([tuple(base), tuple(top)], [0.05, 0.05], sections=5, joint_subdiv=1))
        side = np.cross(d, [0, 1, 0])
        if np.linalg.norm(side) < 0.2:
            side = np.cross(d, [1, 0, 0])
        side = side / np.linalg.norm(side)
        for s in (-1, 1):
            receptors.append(tube([tuple(top), tuple(top + d * 0.26 + side * 0.15 * s)],
                                  [0.04, 0.035], sections=5, joint_subdiv=1))
    rec = trimesh.util.concatenate(receptors)
    rec.visual.material = mat((0.98, 0.72, 0.22, 1.0), 0.45)
    scene.add_geometry(rec, node_name="ige-receptors")
    return scene


def osteoblast():
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261220)
    # Chất nền xương đã khoáng hoá: phiến dưới cùng, màu ngà
    matrix = sphere(1.0, center=(0, -3.35, 0), scale=(4.0, 0.65, 2.6), subdiv=3)
    matrix.visual.material = mat((0.88, 0.80, 0.62, 1.0), 0.7)
    scene.add_geometry(matrix, node_name="bone-matrix")
    # Osteoid: lớp chất nền mới tiết, chưa khoáng hoá, nằm trên phiến xương
    osteoid = sphere(1.0, center=(0, -2.45, 0), scale=(3.7, 0.42, 2.35), subdiv=3)
    osteoid.visual.material = mat((0.96, 0.88, 0.70, 0.75), 0.6)
    scene.add_geometry(osteoid, node_name="osteoid")
    # Thân tế bào hình khối lập phương dẹt ngồi trên osteoid
    body = sphere(1.0, center=(0, -0.55, 0), scale=(2.5, 1.55, 1.9), subdiv=3)
    body.visual.material = mat((0.30, 0.62, 0.85, 0.42), 0.55)
    scene.add_geometry(body, node_name="cell-body")
    # Nhân ở phía xa bề mặt xương (cực đỉnh)
    nuc = sphere(0.85, center=(-0.9, 0.15, 0.2), scale=(1.1, 0.85, 0.95), subdiv=3)
    nuc.visual.material = mat((0.42, 0.30, 0.78, 1.0), 0.5)
    scene.add_geometry(nuc, node_name="nucleus")
    # Lưới nội chất hạt phát triển mạnh: chồng túi dẹt quanh nhân
    er = []
    for i in range(6):
        er.append(sphere(1.0, center=(0.55 + 0.12 * math.sin(i * 1.7), -1.25 + i * 0.42, -0.15),
                         scale=(1.55 - i * 0.1, 0.16, 1.05 - i * 0.06), subdiv=3))
    er_mesh = trimesh.util.concatenate(er)
    er_mesh.visual.material = mat((0.20, 0.65, 0.55, 1.0), 0.5)
    scene.add_geometry(er_mesh, node_name="endoplasmic-reticulum")
    # Bộ máy Golgi cạnh nhân, phía hướng về osteoid
    golgi_parts = []
    for i in range(4):
        golgi_parts.append(sphere(1.0, center=(1.55, -1.55 + i * 0.34, 0.75),
                                  scale=(0.85 - i * 0.08, 0.13, 0.6 - i * 0.05), subdiv=3))
    golgi_mesh = trimesh.util.concatenate(golgi_parts)
    golgi_mesh.visual.material = mat((0.55, 0.85, 0.35, 1.0), 0.5)
    scene.add_geometry(golgi_mesh, node_name="golgi-apparatus")
    # Tua bào tương mảnh xuyên vào osteoid
    processes = []
    for _ in range(26):
        x = rng.uniform(-2.2, 2.2)
        z = rng.uniform(-1.6, 1.6)
        processes.append(tube([(x, -1.9, z), (x + rng.normal(0, 0.15), -2.75, z + rng.normal(0, 0.15))],
                              [0.06, 0.04], sections=5, joint_subdiv=1))
    proc = trimesh.util.concatenate(processes)
    proc.visual.material = mat((0.30, 0.62, 0.85, 1.0), 0.55)
    scene.add_geometry(proc, node_name="cell-processes")
    return scene


def ribosome():
    scene = trimesh.Scene()
    # Tiểu đơn vị lớn: khối trên, hơi lệch, có gờ trung tâm
    large = trimesh.util.concatenate([
        sphere(1.0, center=(0, 1.35, 0), scale=(2.9, 1.7, 2.45), subdiv=4),
        sphere(1.0, center=(-1.9, 0.55, 0.5), scale=(1.15, 1.25, 1.3), subdiv=3),
        sphere(1.0, center=(2.0, 0.7, -0.4), scale=(1.05, 1.15, 1.2), subdiv=3),
    ])
    large.visual.material = mat((0.50, 0.30, 0.85, 0.78), 0.5)
    scene.add_geometry(large, node_name="large-subunit")
    # Tiểu đơn vị nhỏ: khối dưới dẹt hơn, mRNA luồn qua khe giữa hai đơn vị
    small = trimesh.util.concatenate([
        sphere(1.0, center=(0.1, -1.7, 0), scale=(2.45, 1.2, 2.1), subdiv=4),
        sphere(1.0, center=(-1.7, -1.0, -0.4), scale=(0.95, 0.95, 1.05), subdiv=3),
    ])
    small.visual.material = mat((0.30, 0.50, 0.95, 0.82), 0.5)
    scene.add_geometry(small, node_name="small-subunit")
    # mRNA: sợi uốn qua khe, hai đầu thò ra ngoài
    mrna_pts = [(-4.0, -0.75, 0.9), (-2.6, -0.45, 0.45), (-1.2, -0.35, 0.15),
                (0.2, -0.4, 0.0), (1.6, -0.35, -0.2), (2.8, -0.55, -0.55),
                (4.0, -0.95, -0.95)]
    mrna = tube(mrna_pts, 0.13, sections=10)
    mrna.visual.material = mat((0.95, 0.42, 0.08, 1.0), 0.4)
    scene.add_geometry(mrna, node_name="mrna")
    # tRNA: ba phân tử hình chữ L đứng trong khe, đầu mang amino acid
    trnas = []
    for x, tilt in [(-1.15, -0.18), (0.05, 0.0), (1.25, 0.18)]:
        stem = tube([(x, -0.35, 0.95), (x + tilt, 0.75, 0.95),
                     (x + tilt * 2.2, 1.55, 1.0)], [0.17, 0.15, 0.13], sections=10)
        arm = tube([(x + tilt, 0.75, 0.95), (x + tilt + 0.55, 1.05, 1.25)],
                   [0.13, 0.11], sections=10)
        bead = sphere(0.24, center=(x + tilt * 2.2, 1.72, 1.0), subdiv=2)
        trnas += [stem, arm, bead]
    trna_mesh = trimesh.util.concatenate(trnas)
    trna_mesh.visual.material = mat((0.20, 0.80, 0.65, 1.0), 0.45)
    scene.add_geometry(trna_mesh, node_name="trna")
    # Đường hầm thoát: ống xuyên tiểu đơn vị lớn + chuỗi protein mới sinh thò ra
    tunnel = tube([(0.1, 1.5, -0.2), (0.55, 2.6, -0.55), (1.0, 3.45, -0.85)],
                  [0.34, 0.36, 0.38], sections=14)
    chain_pts = [(0.1, 1.45, -0.2), (0.55, 2.6, -0.55), (1.05, 3.6, -0.9),
                 (1.75, 3.95, -0.7), (2.45, 3.8, -0.15), (2.9, 3.25, 0.35)]
    chain = tube(chain_pts, 0.15, sections=10)
    beads = [sphere(0.21, center=p, subdiv=2) for p in chain_pts[2:]]
    exit_mesh = trimesh.util.concatenate([tunnel, chain] + beads)
    exit_mesh.visual.material = mat((0.98, 0.80, 0.30, 1.0), 0.4)
    scene.add_geometry(exit_mesh, node_name="exit-tunnel")
    return scene


def endoplasmic_reticulum():
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261218)
    # Lưới nội chất hạt: các túi dẹt xếp lớp quanh nhân, mặt ngoài gắn ribosome
    sheets, lumens, dots = [], [], []
    for i, (y, rx, rz) in enumerate([(-1.9, 3.5, 2.5), (-0.95, 3.75, 2.65),
                                     (0.0, 3.85, 2.7), (0.95, 3.6, 2.55)]):
        sheets.append(sphere(1.0, center=(-0.55, y, 0), scale=(rx, 0.34, rz), subdiv=3))
        lumens.append(sphere(1.0, center=(-0.55, y, 0),
                             scale=(rx * 0.94, 0.17, rz * 0.94), subdiv=3))
        for _ in range(46):
            ang = rng.uniform(0, 2 * math.pi)
            rr = math.sqrt(rng.uniform(0.25, 1.0))
            x = -0.55 + rx * rr * math.cos(ang)
            z = rz * rr * math.sin(ang)
            side = 1 if rng.uniform() < 0.5 else -1
            dots.append(sphere(rng.uniform(0.11, 0.16),
                               center=(x, y + side * 0.42, z), subdiv=1))
    rough = trimesh.util.concatenate(sheets)
    rough.visual.material = mat((0.15, 0.42, 0.85, 0.92), 0.5)
    scene.add_geometry(rough, node_name="rough-er")
    lumen = trimesh.util.concatenate(lumens)
    lumen.visual.material = mat((0.35, 0.65, 0.95, 0.45), 0.55)
    scene.add_geometry(lumen, node_name="lumen")
    ribo = trimesh.util.concatenate(dots)
    ribo.visual.material = mat((0.55, 0.35, 0.85, 1.0), 0.5)
    scene.add_geometry(ribo, node_name="attached-ribosomes")
    # Lưới nội chất trơn: mạng ống uốn ở phía bên, không ribosome
    tubules = []
    for k in range(7):
        y0 = -2.3 + k * 0.72
        pts = [(2.2, y0, -1.2 + 0.35 * k), (3.1, y0 + 0.35, -0.7 + 0.3 * k),
               (3.75, y0 - 0.15, 0.15 + 0.22 * k), (3.3, y0 + 0.5, 0.95 + 0.15 * k)]
        tubules.append(tube(pts, 0.26, sections=12, joints=False))
    smooth = trimesh.util.concatenate(tubules)
    smooth.visual.material = mat((0.25, 0.75, 0.70, 0.9), 0.5)
    scene.add_geometry(smooth, node_name="smooth-er")
    # Màng nhân: nửa cầu phía trái nối liền với lưới hạt
    envelope = sphere(2.55, center=(-2.2, 0, 0), subdiv=4)
    envelope = cut(envelope, lambda c: c[:, 0] < -1.35)
    envelope.visual.material = mat((0.55, 0.40, 0.90, 0.35), 0.5, double=True)
    scene.add_geometry(envelope, node_name="nuclear-envelope")
    return scene


def lysosome():
    scene = trimesh.Scene()
    rng = np.random.default_rng(20261218)
    # Bên trong axit: lõi trong mờ màu ấm
    interior = sphere(3.45, subdiv=3)
    interior.visual.material = mat((0.98, 0.55, 0.20, 0.22), 0.6)
    scene.add_geometry(interior, node_name="acidic-interior")
    # Màng đơn bao ngoài, trong mờ để thấy enzyme
    membrane = sphere(3.85, subdiv=3)
    membrane.visual.material = mat((0.90, 0.35, 0.45, 0.22), 0.45)
    scene.add_geometry(membrane, node_name="membrane")
    # Enzyme thủy phân axit: hạt đặc rải trong lòng
    enzymes = []
    for _ in range(130):
        v = rng.normal(size=3)
        v = v / np.linalg.norm(v) * 3.1 * (rng.uniform(0, 1) ** (1 / 3))
        enzymes.append(sphere(rng.uniform(0.17, 0.30), center=tuple(v), subdiv=1))
    enzyme_mesh = trimesh.util.concatenate(enzymes)
    enzyme_mesh.visual.material = mat((0.80, 0.15, 0.45, 1.0), 0.45)
    scene.add_geometry(enzyme_mesh, node_name="acid-hydrolases")
    # Bơm proton trên màng: núm nhỏ hướng ra ngoài, giữ pH ~4,5-5
    pumps = []
    for _ in range(42):
        v = rng.normal(size=3)
        v = v / np.linalg.norm(v)
        pumps.append(sphere(0.20, center=tuple(3.85 * v), subdiv=2))
        pumps.append(sphere(0.13, center=tuple(4.12 * v), subdiv=2))
    pump_mesh = trimesh.util.concatenate(pumps)
    pump_mesh.visual.material = mat((0.98, 0.80, 0.30, 1.0), 0.4)
    scene.add_geometry(pump_mesh, node_name="proton-pumps")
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
        "ribosome-80s": ribosome,
        "endoplasmic-reticulum": endoplasmic_reticulum,
        "lysosome": lysosome,
        "guard-cells": guard_cells,
        "pollen-grain": pollen_grain,
        "xylem-vessel": xylem_vessel,
        "root-hair-cell": root_hair_cell,
        "chlamydomonas": chlamydomonas,
        "cyanobacterium": cyanobacterium,
        "cone-cell": cone_cell,
        "schwann-cell": schwann_cell,
        "microglia": microglia,
        "dendritic-cell": dendritic_cell,
        "mast-cell": mast_cell,
        "osteoblast": osteoblast,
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
