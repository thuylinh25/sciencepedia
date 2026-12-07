"use client";

import { useEffect, useMemo, useRef } from "react";
import { useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export type GroupBounds = {
  center: THREE.Vector3;
  radius: number;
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
 * Mô hình tế bào người đã xử lý: mỗi node gốc trong GLB mang tên một "phần"
 * (`fibers`, `nuclei`, `body`, `nucleus`, hoặc `cell` khi mô hình là một
 * khối liền). Mesh nhiều primitive được three.js nạp thành Group con — gán
 * phần bằng cách ĐI LÊN cây cha tới node có tên khớp, như `cell-model.tsx`
 * của trang Tế bào động vật.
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
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBounds: (bounds: PartBoundsMap) => void;
  /** Xoay Y ban đầu (rad) áp lên cả mô hình trước khi đo khung — xem
   *  `detailAngle` trong registry hub. Khung bao đo SAU khi xoay nên
   *  camera nhà và khung bay-tới-từng-phần vẫn khớp với mô hình đã xoay. */
  modelRotationY?: number;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });

  const tagged = useRef<TaggedMaterial[]>([]);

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

    root.traverse((obj) => {
      const groupId = resolveGroup(obj);
      if (groupId && obj === root.getObjectByName(groupId)) {
        groupRoots.set(groupId, obj);
      }
      if (obj instanceof THREE.Mesh) {
        const gid = resolveGroup(obj);
        if (!gid) return;
        const mat = (obj.material as THREE.MeshStandardMaterial).clone();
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
      elongation: dims[1] > 0 ? dims[0] / dims[1] : 1,
    };
    for (const [gid, groupRoot] of groupRoots) {
      const box = new THREE.Box3().setFromObject(groupRoot);
      bounds[gid] = {
        center: box.getCenter(new THREE.Vector3()),
        radius: Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.35),
      };
    }
    // Báo lên ngoài trong microtask — không setState của cha giữa render
    queueMicrotask(() => onBounds(bounds));
    return root;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, modelRotationY]);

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
