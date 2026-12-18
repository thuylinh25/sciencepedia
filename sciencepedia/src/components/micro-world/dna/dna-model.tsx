"use client";

import { useEffect, useMemo, useRef } from "react";
import { useLoader, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import {
  BACKBONE_COLOR,
  BASE_COLORS,
  HBOND_COLOR,
  baseAt,
  emphasisedMeshes,
  type DnaFocus,
} from "@/lib/cell/dna-experience";
import type { PartBoundsMap } from "@/components/model-viewer/part-model";

const BASE_KEY = /^s[12]-\d+$/;

type TaggedMesh = {
  mesh: THREE.Mesh;
  key: string;
  material: THREE.MeshStandardMaterial;
  base: {
    color: THREE.Color;
    emissive: THREE.Color;
    emissiveIntensity: number;
    opacity: number;
    transparent: boolean;
    depthWrite: boolean;
  };
  glow: THREE.Color;
};

function glowColorFor(key: string): THREE.Color {
  if (key === "backbone") return new THREE.Color(BACKBONE_COLOR);
  if (key === "hbonds") return new THREE.Color(HBOND_COLOR);
  const m = /^s([12])-(\d+)$/.exec(key);
  if (m) return new THREE.Color(BASE_COLORS[baseAt(Number(m[1]) as 1 | 2, Number(m[2]))]);
  return new THREE.Color("#ffffff");
}

/**
 * Mô hình DNA 1BNA: mỗi mesh mang khoá riêng (`backbone`, `hbonds`, hoặc
 * từng base `s1-<n>`/`s2-<n>`) — highlight theo TẬP mesh của `DnaFocus`
 * (một base kéo theo base bắt cặp của nó), ẩn/hiện theo 3 công tắc hiển
 * thị, và tính khung bao cho từng phần + từng cặp + 4 điểm neo hotspot.
 * Vật liệu được clone theo từng mesh như `part-model.tsx`.
 */
export function DnaModel({
  url,
  focus,
  showBases,
  showBackbone,
  showHbonds,
  onPickMesh,
  onBounds,
}: {
  url: string;
  focus: DnaFocus | null;
  showBases: boolean;
  showBackbone: boolean;
  showHbonds: boolean;
  onPickMesh: (key: string) => void;
  onBounds: (bounds: PartBoundsMap) => void;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const tagged = useRef<TaggedMesh[]>([]);

  const scene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const items: TaggedMesh[] = [];
    const meshesByKey = new Map<string, THREE.Mesh[]>();

    const resolveKey = (obj: THREE.Object3D): string | null => {
      let cur: THREE.Object3D | null = obj;
      while (cur) {
        if (cur.name === "backbone" || cur.name === "hbonds" || BASE_KEY.test(cur.name)) {
          return cur.name;
        }
        cur = cur.parent;
      }
      return null;
    };

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const key = resolveKey(obj);
      if (!key) return;
      const mat = (obj.material as THREE.MeshStandardMaterial).clone();
      // Chỉnh vật liệu theo vai trò (đợt nâng hình 2026-12-18): khung
      // xương bóng hơn để bắt phản xạ môi trường, base satin kèm ánh
      // màu nghỉ rất nhẹ để 4 màu A/T/G/C đọc rõ cả phía khuất sáng,
      // liên kết hydro phát sáng nhẹ. Màu gốc giữ nguyên — chỉ độ
      // bóng/ánh nghỉ thay đổi, không đổi mã màu base.
      if (key === "backbone") {
        mat.roughness = 0.32;
        mat.metalness = 0.05;
        mat.envMapIntensity = 0.9;
      } else if (key === "hbonds") {
        mat.roughness = 0.5;
        mat.envMapIntensity = 0.5;
        mat.emissive.set(HBOND_COLOR);
        mat.emissiveIntensity = 0.18;
      } else {
        mat.roughness = 0.42;
        mat.envMapIntensity = 0.7;
        mat.emissive.copy(glowColorFor(key));
        mat.emissiveIntensity = 0.07;
      }
      obj.material = mat;
      obj.userData.meshKey = key;
      const list = meshesByKey.get(key) ?? [];
      list.push(obj);
      meshesByKey.set(key, list);
      items.push({
        mesh: obj,
        key,
        material: mat,
        base: {
          color: mat.color.clone(),
          emissive: mat.emissive.clone(),
          emissiveIntensity: mat.emissiveIntensity,
          opacity: mat.opacity,
          transparent: mat.transparent,
          depthWrite: mat.depthWrite,
        },
        glow: glowColorFor(key),
      });
    });
    tagged.current = items;

    // ---- Khung bao ----
    const bounds: PartBoundsMap = {};
    const boxOf = (meshes: THREE.Mesh[]) => {
      const box = new THREE.Box3();
      for (const m of meshes) box.union(new THREE.Box3().setFromObject(m));
      return box;
    };
    const toBounds = (box: THREE.Box3) => {
      const size = box.getSize(new THREE.Vector3());
      return {
        center: box.getCenter(new THREE.Vector3()),
        radius: Math.max(size.length() / 2, 0.35),
        size,
      };
    };
    const allMeshes = [...meshesByKey.values()].flat();
    const allBox = boxOf(allMeshes);
    const allSize = allBox.getSize(new THREE.Vector3());
    const dims = [allSize.x, allSize.y, allSize.z].sort((a, b) => b - a);
    bounds.__all = {
      ...toBounds(allBox),
      elongation: dims[1] > 0 ? dims[0] / dims[1] : 1,
    };
    for (const [key, meshes] of meshesByKey) {
      bounds[key] = toBounds(boxOf(meshes));
    }
    // Nhóm theo loại base (node type-* trong GLB)
    for (const t of ["a", "t", "g", "c"]) {
      const node = root.getObjectByName(`type-${t}`);
      if (node) bounds[`type-${t}`] = toBounds(new THREE.Box3().setFromObject(node));
    }
    // Gộp toàn bộ base + từng cặp base
    const baseMeshes = [...meshesByKey.entries()]
      .filter(([k]) => BASE_KEY.test(k))
      .flatMap(([, v]) => v);
    if (baseMeshes.length) bounds.__bases = toBounds(boxOf(baseMeshes));
    const pairCenters: THREE.Vector3[] = [];
    for (let i = 1; i <= 12; i++) {
      const pairMeshes = [
        ...(meshesByKey.get(`s1-${i}`) ?? []),
        ...(meshesByKey.get(`s2-${13 - i}`) ?? []),
      ];
      if (pairMeshes.length) {
        bounds[`pair-${i}`] = toBounds(boxOf(pairMeshes));
        pairCenters[i] = bounds[`pair-${i}`].center.clone();
      }
    }
    // Điểm neo hotspot: tâm của một cặp làm mốc, đẩy ra xa trục xoắn một
    // đoạn để chấm neo nằm gần bề mặt thay vì chìm giữa mô hình.
    const anchor = (pairIndex: number, radialScale: number) => {
      const c = pairCenters[pairIndex];
      if (!c) return null;
      const radial = new THREE.Vector3(c.x, 0, c.z);
      if (radial.lengthSq() < 1e-6) radial.set(1, 0, 0);
      radial.normalize();
      const pairRadius = bounds[`pair-${pairIndex}`]?.radius ?? 1;
      const p = c.clone().add(radial.multiplyScalar(pairRadius * radialScale));
      return {
        center: p,
        radius: 0.3,
        size: new THREE.Vector3(0.1, 0.1, 0.1),
      };
    };
    // Các cặp neo được chọn để 4 điểm khám phá xếp theo thứ tự 1→4 từ
    // trên xuống (cặp 1 ở đỉnh mô hình): khung cặp 2, base cặp 5,
    // liên kết hydro cặp 7, cặp base cặp 10.
    const a1 = anchor(2, 0.95);
    if (a1) bounds["hotspot-backbone"] = a1;
    const a2 = anchor(5, 0.55);
    if (a2) bounds["hotspot-bases"] = a2;
    const a3 = anchor(7, 0.55);
    if (a3) bounds["hotspot-hbonds"] = a3;
    const a4 = anchor(10, 0.55);
    if (a4) bounds["hotspot-pair"] = a4;

    // Đám điểm đỉnh cho khớp khung theo hình chiếu thật (như part-model)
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
    if (bounds.__all) bounds.__all.points = samplePoints(allMeshes, 6000);
    for (const [key, meshes] of meshesByKey) {
      if (bounds[key]) bounds[key].points = samplePoints(meshes, 1200);
    }
    queueMicrotask(() => onBounds(bounds));
    return root;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf]);

  // Highlight / làm mờ theo focus
  useEffect(() => {
    const lit = focus ? emphasisedMeshes(focus) : null;
    for (const item of tagged.current) {
      const { material, base } = item;
      if (!lit || lit.has(item.key)) {
        material.color.copy(base.color);
        material.opacity = base.opacity;
        material.transparent = base.transparent;
        material.depthWrite = base.depthWrite;
        if (lit) {
          material.emissive.copy(item.glow);
          material.emissiveIntensity = 0.5;
        } else {
          material.emissive.copy(base.emissive);
          material.emissiveIntensity = base.emissiveIntensity;
        }
      } else {
        // Công thức làm mờ của part-model: tối màu + hạ opacity cùng lúc.
        // Ánh màu nghỉ cũng tắt hẳn — phần mờ không được phát sáng.
        material.color.copy(base.color).multiplyScalar(0.3);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = 0;
        material.opacity = base.opacity * 0.1;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }
  }, [focus, scene]);

  // Công tắc hiển thị
  useEffect(() => {
    for (const item of tagged.current) {
      item.mesh.visible =
        item.key === "backbone"
          ? showBackbone
          : item.key === "hbonds"
            ? showHbonds
            : showBases;
    }
  }, [showBases, showBackbone, showHbonds, scene]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    const key = e.object.userData.meshKey as string | undefined;
    if (key) {
      e.stopPropagation();
      onPickMesh(key);
    }
  };

  return <primitive object={scene} onClick={handleClick} />;
}
