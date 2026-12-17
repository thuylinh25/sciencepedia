"use client";

import { useEffect, useMemo, useRef } from "react";
import { useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  buildSurfaceReceptors,
  sampleSurfaceMarkers,
  type SurfaceMarkersConfig,
} from "./surface-receptors";

export type { SurfaceMarkersConfig };

export type GroupBounds = {
  center: THREE.Vector3;
  radius: number;
  /** Kích thước đầy đủ của hộp bao — camera khớp khung theo hộp thật
   * (xem `boxFitDistance` ở lib/camera-fit), không chỉ theo cầu bao. */
  size: THREE.Vector3;
  /** Đám điểm đỉnh lấy mẫu (toạ độ world, xyz nối tiếp) — hình chiếu
   * thật của mô hình, chặt hơn hộp bao; camera ưu tiên khớp theo điểm
   * (xem `pointsFitDistance`). */
  points?: Float32Array;
  /** Tỉ lệ dài nhất / nhì của hộp bao — chỉ đặt cho __all; mô hình càng
   * thuôn dài, khung hình mặc định càng phải lùi xa để khỏi cắt đầu đuôi. */
  elongation?: number;
};

export type PartBoundsMap = Record<string, GroupBounds> & {
  __all?: GroupBounds;
};

type MaterialBase = {
  color: THREE.Color;
  emissive: THREE.Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
};

type TaggedMaterial = {
  material: THREE.MeshStandardMaterial;
  groupId: string;
  base: MaterialBase;
};

/**
 * Mô hình 3D đã xử lý dùng chung cho trang Tế bào động vật và các trang
 * loại tế bào: mỗi node gốc trong GLB mang tên một "phần" (`fibers`,
 * `nuclei`, `body`, `nucleus`, tên bào quan như `nucleus`/`golgi`, hoặc
 * `cell` khi mô hình là một khối liền). Mesh nhiều primitive được three.js
 * nạp thành Group con — gán phần bằng cách ĐI LÊN cây cha tới node có tên
 * khớp trong `partIds`.
 *
 * Vật liệu được clone theo từng mesh trước khi sửa (GLB dùng chung material
 * giữa các primitive; sửa trực tiếp sẽ làm highlight rò sang phần khác).
 */
export function PartModel({
  url,
  partIds,
  accentById,
  selected,
  onSelect,
  onBounds,
  modelRotationY,
  surfaceMarkers,
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBounds: (bounds: PartBoundsMap) => void;
  /** Dấu trình bày gieo lên bề mặt một phần (thụ thể lympho) — xem
   *  `surface-receptors.ts`. Dấu là một phần chọn được như phần thật. */
  surfaceMarkers?: SurfaceMarkersConfig;
  /** Xoay Y ban đầu (rad) áp lên cả mô hình trước khi đo khung — xem
   *  `detailAngle` trong registry hub. Khung bao đo SAU khi xoay nên
   *  camera nhà và khung bay-tới-từng-phần vẫn khớp với mô hình đã xoay. */
  modelRotationY?: number;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });

  const tagged = useRef<TaggedMaterial[]>([]);
  // Đợt nét 2026-12-17: anisotropy tối đa của GPU (kẹp 8) + mipmap cho
  // mọi texture của mô hình — bề mặt nhìn xiên không bị nhoè/moire.
  const maxAnisotropy = useThree((state) =>
    Math.min(8, state.gl.capabilities.getMaxAnisotropy()),
  );

  const scene = useMemo(() => {
    const root = gltf.scene.clone(true);
    if (modelRotationY) root.rotation.y = modelRotationY;
    const materials: TaggedMaterial[] = [];
    const groupRoots = new Map<string, THREE.Object3D>();
    const partSet = new Set(partIds);

    const resolveGroup = (obj: THREE.Object3D): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (partSet.has(cur.name)) return cur.name;
        cur = cur.parent;
      }
      return null;
    };

    const meshesByGroup = new Map<string, THREE.Mesh[]>();
    const allMeshes: THREE.Mesh[] = [];

    root.traverse((obj) => {
      const groupId = resolveGroup(obj);
      if (groupId && obj === root.getObjectByName(groupId)) {
        groupRoots.set(groupId, obj);
      }
      if (obj instanceof THREE.Mesh) {
        allMeshes.push(obj);
        const gid = resolveGroup(obj);
        if (!gid) return;
        const list = meshesByGroup.get(gid) ?? [];
        list.push(obj);
        meshesByGroup.set(gid, list);
        const mat = (obj.material as THREE.MeshStandardMaterial).clone();
        for (const tex of [
          mat.map,
          mat.normalMap,
          mat.roughnessMap,
          mat.metalnessMap,
          mat.emissiveMap,
          mat.aoMap,
        ]) {
          if (!tex) continue;
          tex.anisotropy = maxAnisotropy;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.needsUpdate = true;
        }
        obj.material = mat;
        obj.userData.groupId = gid;
        materials.push({
          material: mat,
          groupId: gid,
          base: {
            color: mat.color.clone(),
            emissive: mat.emissive.clone(),
            emissiveIntensity: mat.emissiveIntensity,
            opacity: mat.opacity,
            transparent: mat.transparent,
            depthWrite: mat.depthWrite,
          },
        });
      }
    });

    tagged.current = materials;

    const bounds: PartBoundsMap = {};
    const all = new THREE.Box3().setFromObject(root);
    const allSize = all.getSize(new THREE.Vector3());
    const dims = [allSize.x, allSize.y, allSize.z].sort((a, b) => b - a);
    bounds.__all = {
      center: all.getCenter(new THREE.Vector3()),
      radius: allSize.length() / 2,
      size: allSize.clone(),
      elongation: dims[1] > 0 ? dims[0] / dims[1] : 1,
    };
    for (const [gid, groupRoot] of groupRoots) {
      const box = new THREE.Box3().setFromObject(groupRoot);
      const partSize = box.getSize(new THREE.Vector3());
      bounds[gid] = {
        center: box.getCenter(new THREE.Vector3()),
        radius: Math.max(partSize.length() / 2, 0.35),
        size: partSize,
      };
    }

    // Đám điểm cho khớp khung theo hình chiếu thật: lấy mẫu đỉnh theo
    // stride với ngân sách điểm cố định. KHÔNG cộng góc hộp của mesh —
    // góc hộp là điểm ma (không có bề mặt ở đó), cộng vào thì khớp theo
    // điểm thoái hoá thành khớp theo hộp. Chạy một lần lúc nạp, ma trận
    // world đã cập nhật qua các lần setFromObject ở trên.
    const samplePoints = (meshes: THREE.Mesh[], budget: number) => {
      let total = 0;
      for (const m of meshes) total += m.geometry.attributes.position.count;
      const stride = Math.max(1, Math.floor(total / budget));
      const out: number[] = [];
      const v = new THREE.Vector3();
      for (const m of meshes) {
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += stride) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          out.push(v.x, v.y, v.z);
        }
      }
      return new Float32Array(out);
    };
    bounds.__all.points = samplePoints(allMeshes, 6000);
    for (const gid of groupRoots.keys()) {
      const meshes = meshesByGroup.get(gid);
      if (meshes && bounds[gid]) {
        bounds[gid].points = samplePoints(meshes, 2000);
      }
    }

    // Dấu thụ thể trên bề mặt (lympho): gieo theo hình học thật của
    // phần chủ, đứng cạnh gốc mô hình trong toạ độ world đã đo (lồng
    // vào root sẽ áp xoay ban đầu hai lần). Vật liệu dấu đăng ký như
    // một phần thường nên highlight/mờ/bấm chọn dùng chung cơ chế.
    let markerGroup: THREE.Group | null = null;
    if (surfaceMarkers) {
      const hostMeshes = meshesByGroup.get(surfaceMarkers.hostPartId) ?? [];
      const hostBounds = bounds[surfaceMarkers.hostPartId] ?? bounds.__all;
      const samples = sampleSurfaceMarkers(
        hostMeshes,
        hostBounds.center,
        surfaceMarkers.count ?? 90,
      );
      if (samples.length > 0) {
        const built = buildSurfaceReceptors(
          samples,
          surfaceMarkers.color ?? "#f5b942",
        );
        markerGroup = built.group;
        markerGroup.traverse((obj) => {
          obj.userData.groupId = surfaceMarkers.partId;
        });
        const mat = built.material;
        materials.push({
          material: mat,
          groupId: surfaceMarkers.partId,
          base: {
            color: mat.color.clone(),
            emissive: mat.emissive.clone(),
            emissiveIntensity: mat.emissiveIntensity,
            opacity: mat.opacity,
            transparent: mat.transparent,
            depthWrite: mat.depthWrite,
          },
        });
        // Khung bay-tới của dấu = khung phần chủ nới thêm chiều cao dấu;
        // điểm khớp khung gồm cả chót dấu để khung nhà không cắt dấu ở mép.
        const tipPoints: number[] = [];
        for (const s of samples) {
          const tip = s.position
            .clone()
            .addScaledVector(s.normal, 0.62 * s.scale);
          tipPoints.push(tip.x, tip.y, tip.z);
        }
        bounds[surfaceMarkers.partId] = {
          center: hostBounds.center.clone(),
          radius: hostBounds.radius + 0.6,
          size: hostBounds.size.clone().addScalar(1.2),
          points: new Float32Array([
            ...(hostBounds.points ?? []),
            ...tipPoints,
          ]),
        };
        if (bounds.__all.points) {
          bounds.__all.points = new Float32Array([
            ...bounds.__all.points,
            ...tipPoints,
          ]);
        }
      }
    }

    // Báo lên ngoài trong microtask — không setState của cha giữa render
    queueMicrotask(() => onBounds(bounds));
    if (!markerGroup) return root;
    const wrapper = new THREE.Group();
    wrapper.add(root, markerGroup);
    return wrapper;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, modelRotationY, surfaceMarkers, maxAnisotropy]);

  useEffect(() => {
    for (const { material, groupId, base } of tagged.current) {
      if (!selected) {
        material.color.copy(base.color);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = base.emissiveIntensity;
        material.opacity = base.opacity;
        material.transparent = base.transparent;
        material.depthWrite = base.depthWrite;
      } else if (groupId === selected) {
        material.color.copy(base.color);
        material.emissive.set(accentById[groupId] ?? "#ffffff");
        material.emissiveIntensity = 0.65;
        material.opacity = base.opacity;
        material.transparent = base.transparent;
        material.depthWrite = base.depthWrite;
      } else {
        // Mờ bằng CẢ màu tối đi lẫn opacity — chỉ hạ opacity thì các lớp
        // hình học chồng nhau vẫn cộng alpha về gần như cũ (bài học từ đám
        // ribosome của trang Tế bào động vật).
        material.color.copy(base.color).multiplyScalar(0.3);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = base.emissiveIntensity;
        material.opacity = base.opacity * 0.1;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }
  }, [selected, scene, accentById]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // R3F vẫn bắn onClick sau thao tác kéo xoay — chỉ tính là bấm chọn khi
    // con trỏ gần như đứng yên (delta là số pixel đã di chuyển).
    if (e.delta > 6) return;
    const gid = e.object.userData.groupId as string | undefined;
    // Mô hình một khối (`cell`) không có phần để chọn — bấm vào nó không
    // làm gì, tránh highlight vô nghĩa.
    if (gid && gid !== "cell") {
      e.stopPropagation();
      onSelect(gid);
    }
  };

  return <primitive object={scene} onClick={handleClick} />;
}
