"use client";

import { useEffect, useMemo, useRef } from "react";
import { useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import { ORGANELLE_IDS, organelleById } from "@/lib/cell/organelles";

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
};

export type CellBoundsMap = Record<string, GroupBounds> & {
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
 * Mô hình tế bào đã xử lý: 10 node đặt tên theo bào quan trong
 * `animal-cell.glb`. Mesh nhiều primitive được three.js nạp thành Group con
 * — nên gán nhóm bằng cách ĐI LÊN cây cha cho tới node có tên khớp, không
 * đọc thẳng `mesh.name`.
 *
 * Vật liệu được clone cho từng mesh trước khi sửa: GLB gốc dùng chung
 * material giữa các primitive, sửa trực tiếp sẽ làm highlight rò sang nhóm
 * khác.
 */
export function CellModel({
  url,
  selected,
  onSelect,
  onBounds,
}: {
  url: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBounds: (bounds: CellBoundsMap) => void;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });

  const tagged = useRef<TaggedMaterial[]>([]);

  const scene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const materials: TaggedMaterial[] = [];
    const groupRoots = new Map<string, THREE.Object3D>();

    const resolveGroup = (obj: THREE.Object3D): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (ORGANELLE_IDS.includes(cur.name)) return cur.name;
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

    const bounds: CellBoundsMap = {};
    const all = new THREE.Box3().setFromObject(root);
    const allCenter = all.getCenter(new THREE.Vector3());
    bounds.__all = {
      center: allCenter,
      radius: all.getSize(new THREE.Vector3()).length() / 2,
      size: all.getSize(new THREE.Vector3()),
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

    // Đám điểm cho khớp khung theo hình chiếu thật — cùng cách làm với
    // PartModel của Thế giới vi mô (chỉ đỉnh thật, không cộng góc hộp).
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
    // Báo lên ngoài trong effect riêng — không gọi setState của cha giữa render
    queueMicrotask(() => onBounds(bounds));
    return root;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf]);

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
        const color = organelleById(selected)?.color ?? "#ffffff";
        material.color.copy(base.color);
        material.emissive.set(color);
        material.emissiveIntensity = 0.65;
        material.opacity = base.opacity;
        material.transparent = base.transparent;
        material.depthWrite = base.depthWrite;
      } else {
        // Làm mờ bằng CẢ opacity lẫn màu tối đi: chỉ hạ opacity thì các
        // nhóm dày (đám ribosome hàng nghìn hạt chồng nhau) vẫn bão hoà
        // gần như nguyên vẹn sau khi cộng alpha qua nhiều lớp.
        material.color.copy(base.color).multiplyScalar(0.3);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = base.emissiveIntensity;
        material.opacity = base.opacity * 0.1;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }
  }, [selected, scene]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // R3F vẫn bắn onClick sau thao tác kéo xoay — delta là số pixel con trỏ
    // đã đi; chỉ tính là "bấm chọn" khi gần như đứng yên.
    if (e.delta > 6) return;
    const gid = e.object.userData.groupId as string | undefined;
    if (gid) {
      e.stopPropagation();
      onSelect(gid);
    }
  };

  return <primitive object={scene} onClick={handleClick} />;
}
