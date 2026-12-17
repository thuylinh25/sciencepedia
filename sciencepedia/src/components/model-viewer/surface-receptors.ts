import * as THREE from "three";

/**
 * Dấu trình bày trên bề mặt tế bào (trang Tế bào lympho, ba chế độ
 * B / T / NK).
 *
 * Mô hình gốc không vẽ thụ thể; Sciencepedia bổ sung các dấu gieo lên
 * bề mặt thật của mesh chủ (vành bào tương) — điểm gieo lấy mẫu theo
 * diện tích tam giác, hướng theo pháp tuyến bề mặt, khoảng cách tối
 * thiểu giữa các dấu để phân bố đều. Mỗi dòng lympho một hình dấu:
 * BCR chữ Y (B), TCR cuống thẳng + cụm CD3 (T), thụ thể kích hoạt /
 * ức chế và hạt độc trong vành bào tương (NK). Đây là dấu trình bày
 * khái quát, đã công bố trong presentationNote của mô hình; kích
 * thước và số lượng được phóng đại để nhìn thấy ở cỡ khung hình,
 * không phải tỉ lệ thật.
 */

export type SurfaceMarkerSample = {
  position: THREE.Vector3;
  normal: THREE.Vector3;
  /** Góc xoay quanh pháp tuyến (rad) — dấu không đều tăm tắp. */
  roll: number;
  /** Hệ số cỡ 0.85–1.15. */
  scale: number;
};

/** Hình dấu trình bày: mỗi loại một hình học riêng (xem `markerGeometries`). */
export type SurfaceMarkerKind =
  | "bcr"
  | "tcr"
  | "nk-activating"
  | "nk-inhibitory"
  | "granule";

/**
 * Một nhóm dấu chọn được như một phần của mô hình. Nhiều nhóm cùng
 * bám một mesh chủ (NK: kích hoạt + ức chế + hạt); mọi nhóm dựng một
 * lần lúc nạp, chế độ nào hiện nhóm nào do `activeMarkerPartIds` ở
 * PartModel quyết định — chuyển chế độ không gieo lại.
 */
export type SurfaceMarkerGroupConfig = {
  /** Id phần chọn được của nhóm dấu (vd "bcr", "granules"). */
  partId: string;
  kind: SurfaceMarkerKind;
  count: number;
  color: string;
  /** Màu phụ của dấu hai màu (cụm CD3 nhạt hơn cuống TCR). */
  secondaryColor?: string;
  /** Seed gieo xác định; mặc định giữ phân bố BCR gốc. */
  seed?: number;
  /**
   * Gieo chung một hồ điểm rồi cắt lát: hai nhóm cùng `poolCount` +
   * `seed` (kích hoạt/ức chế NK) lấy hai nửa rời nhau của cùng một
   * phân bố Poisson — xen kẽ đều mà không bao giờ chồng điểm.
   */
  pool?: { count: number; offset: number };
};

export type SurfaceMarkersConfig = {
  /** Phần trong GLB mà dấu bám lên bề mặt (vd "cytoplasm"). */
  hostPartId: string;
  groups: SurfaceMarkerGroupConfig[];
};

/** Chiều cao chót dấu trên bề mặt (đơn vị mô hình, trước hệ số cỡ) —
 *  khung bao của phần dấu và khung nhà cộng thêm phần này để không
 *  cắt dấu ở mép. Hạt nằm trong vành nên chót = chính vị trí hạt. */
export const MARKER_TIP_HEIGHT: Record<SurfaceMarkerKind, number> = {
  bcr: 0.62,
  tcr: 0.6,
  "nk-activating": 0.5,
  "nk-inhibitory": 0.42,
  granule: 0,
};

/** RNG xác định (mulberry32) — cùng seed thì cùng phân bố ở mọi lượt tải. */
function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Triangle = {
  a: THREE.Vector3;
  b: THREE.Vector3;
  c: THREE.Vector3;
  na: THREE.Vector3;
  nb: THREE.Vector3;
  nc: THREE.Vector3;
  area: number;
};

/**
 * Lấy mẫu điểm trên bề mặt ngoài của các mesh chủ.
 *
 * Chỉ giữ tam giác có pháp tuyến hướng ra xa tâm mô hình — vỏ bào tương
 * của lympho có cả mặt trong của lớp vỏ; gieo lên mặt trong thì dấu bị
 * chôn dưới bề mặt. Ứng viên rút theo diện tích (tam giác lớn dễ trúng
 * hơn) rồi lọc khoảng cách tối thiểu kiểu Poisson để dấu trải đều thay
 * vì tụm lại theo mật độ lưới.
 */
export function sampleSurfaceMarkers(
  meshes: THREE.Mesh[],
  center: THREE.Vector3,
  count: number,
  seed = 20261217,
): SurfaceMarkerSample[] {
  const triangles: Triangle[] = [];
  let totalArea = 0;
  const pa = new THREE.Vector3();
  const pb = new THREE.Vector3();
  const pc = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const faceNormal = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    const pos = mesh.geometry.attributes.position;
    const nor = mesh.geometry.attributes.normal;
    const index = mesh.geometry.index;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const triCount = index ? index.count / 3 : pos.count / 3;
    const readVertex = (
      i: number,
      outPos: THREE.Vector3,
      outNor: THREE.Vector3,
    ) => {
      outPos.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (nor) {
        outNor
          .fromBufferAttribute(nor, i)
          .applyMatrix3(normalMatrix)
          .normalize();
      }
    };
    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      const na = new THREE.Vector3();
      const nb = new THREE.Vector3();
      const nc = new THREE.Vector3();
      readVertex(i0, pa, na);
      readVertex(i1, pb, nb);
      readVertex(i2, pc, nc);
      ab.subVectors(pb, pa);
      ac.subVectors(pc, pa);
      faceNormal.crossVectors(ab, ac);
      const area = faceNormal.length() / 2;
      if (area <= 0) continue;
      faceNormal.normalize();
      centroid.copy(pa).add(pb).add(pc).divideScalar(3);
      // Mặt hướng vào trong (mặt trong của vỏ) thì bỏ.
      if (faceNormal.dot(centroid.clone().sub(center)) <= 0) continue;
      if (!nor) {
        na.copy(faceNormal);
        nb.copy(faceNormal);
        nc.copy(faceNormal);
      }
      triangles.push({
        a: pa.clone(),
        b: pb.clone(),
        c: pc.clone(),
        na,
        nb,
        nc,
        area,
      });
      totalArea += area;
    }
  }
  if (triangles.length === 0 || totalArea <= 0) return [];

  const cumulative = new Float64Array(triangles.length);
  let acc = 0;
  triangles.forEach((tri, i) => {
    acc += tri.area;
    cumulative[i] = acc;
  });
  const pickTriangle = (r: number) => {
    const target = r * totalArea;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return triangles[lo];
  };

  const rng = seededRng(seed);
  const spacing = Math.sqrt(totalArea / count);
  let minDist = spacing * 0.62;

  const candidates: SurfaceMarkerSample[] = [];
  const candidateBudget = count * 60;
  for (let i = 0; i < candidateBudget; i++) {
    const tri = pickTriangle(rng());
    // Toạ độ barycentric đều trên tam giác (phương pháp căn bậc hai).
    const r1 = Math.sqrt(rng());
    const r2 = rng();
    const wa = 1 - r1;
    const wb = r1 * (1 - r2);
    const wc = r1 * r2;
    const position = tri.a
      .clone()
      .multiplyScalar(wa)
      .addScaledVector(tri.b, wb)
      .addScaledVector(tri.c, wc);
    const normal = tri.na
      .clone()
      .multiplyScalar(wa)
      .addScaledVector(tri.nb, wb)
      .addScaledVector(tri.nc, wc)
      .normalize();
    // Pháp tuyến đỉnh lệch hẳn vào trong thì điểm nằm ở nếp gấp —
    // dấu ở đó sẽ cắm ngược vào tế bào, bỏ qua.
    if (normal.dot(position.clone().sub(center).normalize()) < 0.2) continue;
    candidates.push({
      position,
      normal,
      roll: rng() * Math.PI * 2,
      scale: 0.85 + rng() * 0.3,
    });
  }

  // Lọc khoảng cách tối thiểu; chưa đủ số thì nới dần (mô hình méo
  // nhiều thì diện tích thật nhỏ hơn cầu tương đương).
  for (let attempt = 0; attempt < 6; attempt++) {
    const accepted: SurfaceMarkerSample[] = [];
    for (const cand of candidates) {
      if (accepted.length >= count) break;
      let ok = true;
      for (const other of accepted) {
        if (cand.position.distanceToSquared(other.position) < minDist * minDist) {
          ok = false;
          break;
        }
      }
      if (ok) accepted.push(cand);
    }
    if (accepted.length >= count || attempt === 5) return accepted;
    minDist *= 0.8;
  }
  return [];
}

/**
 * Kéo điểm gieo trên bề mặt vào trong vành bào tương (hạt độc NK):
 * vị trí = tâm + (điểm bề mặt − tâm) × hệ số 0,80–0,86 (suy từ hệ số
 * cỡ đã gieo nên vẫn xác định theo seed). Hạt vì thế nằm giữa nhân
 * và màng, không lồi ra ngoài bề mặt.
 */
export function insetSamples(
  samples: SurfaceMarkerSample[],
  center: THREE.Vector3,
): SurfaceMarkerSample[] {
  return samples.map((s) => {
    const factor = 0.8 + ((s.scale - 0.85) / 0.3) * 0.06;
    return {
      ...s,
      position: center
        .clone()
        .add(s.position.clone().sub(center).multiplyScalar(factor)),
    };
  });
}

/**
 * Gieo điểm cho một nhóm dấu theo cấu hình của nó: hồ chung thì cắt
 * lát, hạt thì kéo vào trong vành. `poolCache` để hai nhóm cùng hồ
 * (kích hoạt/ức chế NK) chỉ gieo hồ một lần.
 */
export function sampleMarkerGroup(
  meshes: THREE.Mesh[],
  center: THREE.Vector3,
  group: SurfaceMarkerGroupConfig,
  poolCache?: Map<string, SurfaceMarkerSample[]>,
): SurfaceMarkerSample[] {
  let samples: SurfaceMarkerSample[];
  if (group.pool) {
    const key = `${group.seed ?? "default"}:${group.pool.count}`;
    let pool = poolCache?.get(key);
    if (!pool) {
      pool = sampleSurfaceMarkers(meshes, center, group.pool.count, group.seed);
      poolCache?.set(key, pool);
    }
    samples = pool.slice(group.pool.offset, group.pool.offset + group.count);
  } else {
    samples = sampleSurfaceMarkers(meshes, center, group.count, group.seed);
  }
  return group.kind === "granule" ? insetSamples(samples, center) : samples;
}

type MarkerPiece = {
  geometry: THREE.BufferGeometry;
  /** "secondary" = màu phụ (cụm CD3); còn lại dùng màu chính của nhóm. */
  role: "primary" | "secondary";
};

/**
 * Hình dấu cục bộ theo loại: trục +Y là hướng ra ngoài bề mặt, gốc ở
 * chân dấu (hạt: gốc ở tâm hạt). Đọc được ở cỡ nhỏ mà không cần chi
 * tiết phân tử; chiều cao tổng ~0,5–0,6 đơn vị mô hình (tế bào đường
 * kính ~8), hạt đường kính ~0,26.
 */
function markerGeometries(kind: SurfaceMarkerKind): MarkerPiece[] {
  switch (kind) {
    case "bcr": {
      // Chữ Y: thân ngắn, hai nhánh chĩa lên, đầu nhánh có nút tròn.
      const stem = new THREE.CylinderGeometry(0.04, 0.052, 0.34, 8);
      stem.translate(0, 0.13, 0); // chân chìm 0.04 dưới bề mặt
      const armAngle = 0.65;
      const armLength = 0.3;
      const forkY = 0.28;
      const makeArm = (side: 1 | -1) => {
        const geo = new THREE.CylinderGeometry(0.032, 0.04, armLength, 8);
        geo.translate(0, armLength / 2, 0);
        geo.rotateZ(side * -armAngle);
        geo.translate(0, forkY, 0);
        return geo;
      };
      const makeTip = (side: 1 | -1) => {
        const geo = new THREE.SphereGeometry(0.082, 12, 10);
        geo.translate(
          side * Math.sin(armAngle) * armLength,
          forkY + Math.cos(armAngle) * armLength,
          0,
        );
        return geo;
      };
      return [stem, makeArm(1), makeArm(-1), makeTip(1), makeTip(-1)].map(
        (geometry) => ({ geometry, role: "primary" as const }),
      );
    }
    case "tcr": {
      // Cuống thẳng + đầu tròn; hai chấm CD3 nhạt ở hai bên chân.
      const stalk = new THREE.CylinderGeometry(0.042, 0.055, 0.44, 8);
      stalk.translate(0, 0.18, 0);
      const head = new THREE.SphereGeometry(0.11, 14, 12);
      head.translate(0, 0.47, 0);
      const makeCd3 = (side: 1 | -1) => {
        const geo = new THREE.SphereGeometry(0.056, 10, 8);
        geo.translate(side * 0.13, 0.05, 0);
        return geo;
      };
      return [
        { geometry: stalk, role: "primary" },
        { geometry: head, role: "primary" },
        { geometry: makeCd3(1), role: "secondary" },
        { geometry: makeCd3(-1), role: "secondary" },
      ];
    }
    case "nk-activating": {
      // Cuống + núm tròn xanh lá ("thúc giết").
      const stalk = new THREE.CylinderGeometry(0.04, 0.052, 0.36, 8);
      stalk.translate(0, 0.14, 0);
      const knob = new THREE.SphereGeometry(0.1, 14, 12);
      knob.translate(0, 0.4, 0);
      return [
        { geometry: stalk, role: "primary" },
        { geometry: knob, role: "primary" },
      ];
    }
    case "nk-inhibitory": {
      // Cuống + thanh ngang đỏ ("phanh") — khác hẳn núm tròn kích hoạt.
      const stalk = new THREE.CylinderGeometry(0.04, 0.052, 0.32, 8);
      stalk.translate(0, 0.12, 0);
      const bar = new THREE.CapsuleGeometry(0.045, 0.24, 4, 10);
      bar.rotateZ(Math.PI / 2);
      bar.translate(0, 0.34, 0);
      return [
        { geometry: stalk, role: "primary" },
        { geometry: bar, role: "primary" },
      ];
    }
    case "granule": {
      // Hạt độc trong vành bào tương — cầu hồng, gốc ở tâm hạt.
      return [
        { geometry: new THREE.SphereGeometry(0.13, 14, 12), role: "primary" },
      ];
    }
  }
}

function markerMaterial(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.45,
    metalness: 0,
    emissive: new THREE.Color(color),
    emissiveIntensity: 0.18,
  });
}

/**
 * Dựng một nhóm dấu: mỗi bộ phận của dấu là một InstancedMesh dùng
 * chung ma trận instance (vị trí + hướng pháp tuyến + roll + cỡ).
 * Vật liệu theo vai (chính/phụ) trả về để PartModel đăng ký
 * highlight/mờ như phần thường — dấu hai màu vẫn chọn là một phần.
 * Toạ độ mẫu là toạ độ world của mô hình đã nạp — nhóm này đứng cạnh
 * gốc mô hình chứ không lồng trong nó (tránh áp xoay hai lần).
 */
export function buildMarkerGroup(
  samples: SurfaceMarkerSample[],
  group: Pick<SurfaceMarkerGroupConfig, "kind" | "color" | "secondaryColor">,
): { group: THREE.Group; materials: THREE.MeshStandardMaterial[] } {
  const primary = markerMaterial(group.color);
  const secondary = group.secondaryColor
    ? markerMaterial(group.secondaryColor)
    : primary;
  const materials =
    secondary === primary ? [primary] : [primary, secondary];
  const root = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const rollQuat = new THREE.Quaternion();
  const scaleVec = new THREE.Vector3();
  const matrices = samples.map((s) => {
    quat.setFromUnitVectors(up, s.normal);
    rollQuat.setFromAxisAngle(up, s.roll);
    quat.multiply(rollQuat);
    scaleVec.setScalar(s.scale);
    // Chìm chân dấu một chút vào bề mặt để không hở khe ở chỗ cong;
    // hạt nằm trong vành thì giữ nguyên tâm đã kéo vào.
    const pos =
      group.kind === "granule"
        ? s.position.clone()
        : s.position.clone().addScaledVector(s.normal, -0.02);
    return matrix.compose(pos, quat, scaleVec).clone();
  });
  for (const piece of markerGeometries(group.kind)) {
    const instanced = new THREE.InstancedMesh(
      piece.geometry,
      piece.role === "secondary" ? secondary : primary,
      samples.length,
    );
    matrices.forEach((m, i) => instanced.setMatrixAt(i, m));
    instanced.instanceMatrix.needsUpdate = true;
    root.add(instanced);
  }
  return { group: root, materials };
}
