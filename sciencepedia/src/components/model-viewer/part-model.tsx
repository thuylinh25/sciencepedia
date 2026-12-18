"use client";

import { useEffect, useMemo, useRef } from "react";
import { useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { enhanceModelMaterials } from "./material-enhance";
import {
  buildMarkerGroup,
  MARKER_TIP_HEIGHT,
  sampleMarkerGroup,
  type SurfaceMarkerSample,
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
  activeMarkerPartIds,
  partOpacity,
  selectablePartIds,
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onBounds: (bounds: PartBoundsMap) => void;
  /** Dấu trình bày gieo lên bề mặt một phần (thụ thể lympho) — xem
   *  `surface-receptors.ts`. Mọi nhóm dựng một lần; dấu là phần chọn
   *  được như phần thật. */
  surfaceMarkers?: SurfaceMarkersConfig;
  /** Nhóm dấu đang hiện (chế độ B/T/NK); bỏ trống = hiện tất cả.
   *  Nhóm ẩn cũng tắt raycast — three.js/R3F không tự bỏ qua vật
   *  `visible=false` khi bắt bấm. */
  activeMarkerPartIds?: string[];
  /** Độ mờ ghi đè theo phần (NK: vành bào tương trong mờ hơn để thấy
   *  hạt độc bên trong). Ghi đè kèm `transparent` + tắt `depthWrite`. */
  partOpacity?: Record<string, number>;
  /** Phần bấm chọn được lúc này; bỏ trống = mọi phần. NK không có
   *  chip vành bào tương nên bấm vào vành không chọn gì. */
  selectablePartIds?: string[];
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
  /** Nhóm dấu theo partId + raycast gốc của từng mesh dấu, để bật/tắt
   *  theo chế độ mà không gieo/dựng lại. */
  const markerGroups = useRef<
    Map<string, { group: THREE.Group; raycasts: Map<THREE.Object3D, THREE.Object3D["raycast"]> }>
  >(new Map());

  const { scene, ownedMaterials } = useMemo(() => {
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
        obj.userData.groupId = gid;
      }
    });

    // Nâng cấp vật liệu dùng chung (physical + sheen/clearcoat nhẹ +
    // kẹp PBR + anisotropy — material-enhance.ts): mọi mesh đều được
    // bản clone riêng, kể cả mesh không thuộc phần nào; chỉ vật liệu
    // Standard/Physical của phần có tên mới gắn thẻ highlight (vật
    // liệu Basic cố ý phẳng thì để yên, không ép PBR). Vật liệu mảng
    // nhiều primitive gắn thẻ từng phần tử.
    const ownedMaterials = enhanceModelMaterials(
      root,
      maxAnisotropy,
      ({ mesh, materials: meshMaterials }) => {
        const gid = mesh.userData.groupId as string | undefined;
        if (!gid) return;
        for (const mat of meshMaterials) {
          if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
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
      },
    );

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

    // Dấu trình bày trên bề mặt (lympho B/T/NK): gieo theo hình học
    // thật của phần chủ, đứng cạnh gốc mô hình trong toạ độ world đã
    // đo (lồng vào root sẽ áp xoay ban đầu hai lần). Mọi nhóm của mọi
    // chế độ dựng một lần ở đây; chuyển chế độ chỉ bật/tắt hiển thị
    // (effect dưới) nên không gieo lại. Vật liệu dấu đăng ký như một
    // phần thường nên highlight/mờ/bấm chọn dùng chung cơ chế — dấu
    // hai màu (TCR + CD3) đăng ký cả hai vật liệu cùng một phần.
    let markerGroup: THREE.Group | null = null;
    markerGroups.current = new Map();
    if (surfaceMarkers) {
      const hostMeshes = meshesByGroup.get(surfaceMarkers.hostPartId) ?? [];
      const hostBounds = bounds[surfaceMarkers.hostPartId] ?? bounds.__all;
      const poolCache = new Map<string, SurfaceMarkerSample[]>();
      const allTipPoints: number[] = [];
      for (const groupConfig of surfaceMarkers.groups) {
        const samples = sampleMarkerGroup(
          hostMeshes,
          hostBounds.center,
          groupConfig,
          poolCache,
        );
        if (samples.length === 0) continue;
        const built = buildMarkerGroup(samples, groupConfig);
        const raycasts = new Map<THREE.Object3D, THREE.Object3D["raycast"]>();
        built.group.traverse((obj) => {
          obj.userData.groupId = groupConfig.partId;
          raycasts.set(obj, obj.raycast);
        });
        markerGroups.current.set(groupConfig.partId, {
          group: built.group,
          raycasts,
        });
        markerGroup ??= new THREE.Group();
        markerGroup.add(built.group);
        for (const mat of built.materials) {
          materials.push({
            material: mat,
            groupId: groupConfig.partId,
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
        // Khung bay-tới của dấu = khung phần chủ nới thêm chiều cao
        // dấu; điểm khớp khung gồm cả chót dấu (hạt: chính vị trí hạt)
        // để khung nhà không cắt dấu ở mép — cộng chót của MỌI nhóm
        // vào __all để khung nhà ổn định qua các chế độ.
        const tipHeight = MARKER_TIP_HEIGHT[groupConfig.kind];
        const tipPoints: number[] = [];
        for (const s of samples) {
          const tip = s.position
            .clone()
            .addScaledVector(s.normal, tipHeight * s.scale);
          tipPoints.push(tip.x, tip.y, tip.z);
        }
        allTipPoints.push(...tipPoints);
        bounds[groupConfig.partId] = {
          center: hostBounds.center.clone(),
          radius: hostBounds.radius + tipHeight,
          size: hostBounds.size.clone().addScalar(tipHeight * 2),
          points: new Float32Array([
            ...(hostBounds.points ?? []),
            ...tipPoints,
          ]),
        };
      }
      if (bounds.__all.points && allTipPoints.length > 0) {
        bounds.__all.points = new Float32Array([
          ...bounds.__all.points,
          ...allTipPoints,
        ]);
      }
    }

    // Báo lên ngoài trong microtask — không setState của cha giữa render
    queueMicrotask(() => onBounds(bounds));
    // Vật liệu sở hữu của lần mount này (clone nâng cấp + dấu) để
    // dispose khi gỡ cảnh; geometry/texture dùng chung cache loader
    // nên không dispose ở đây.
    const owned = [
      ...ownedMaterials,
      ...materials
        .map((t) => t.material)
        .filter((m) => !ownedMaterials.includes(m)),
    ];
    if (!markerGroup) return { scene: root, ownedMaterials: owned };
    const wrapper = new THREE.Group();
    wrapper.add(root, markerGroup);
    return { scene: wrapper, ownedMaterials: owned };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, modelRotationY, surfaceMarkers, maxAnisotropy]);

  // Bật/tắt nhóm dấu theo chế độ: ẩn hẳn + tắt raycast từng mesh dấu
  // (three.js Raycaster và R3F đều không tự bỏ qua vật visible=false,
  // dấu ẩn vẫn bắt bấm nếu chỉ ẩn). Không gieo/dựng lại khi chuyển.
  useEffect(() => {
    for (const [partId, entry] of markerGroups.current) {
      const visible =
        !activeMarkerPartIds || activeMarkerPartIds.includes(partId);
      entry.group.visible = visible;
      entry.group.traverse((obj) => {
        const original = entry.raycasts.get(obj);
        if (original) obj.raycast = visible ? original : () => {};
      });
    }
  }, [activeMarkerPartIds, scene]);

  // Dọn vật liệu clone khi cảnh bị thay/gỡ (trước đây rò mỗi lần
  // mount trang mô hình). Cleanup bắt đúng mảng của lần mount cũ.
  useEffect(
    () => () => {
      for (const mat of ownedMaterials) mat.dispose();
    },
    [ownedMaterials],
  );

  useEffect(() => {
    for (const { material, groupId, base } of tagged.current) {
      // Độ mờ ghi đè (NK: vành bào tương) thay opacity gốc và luôn
      // kèm transparent + tắt depthWrite để thấy hạt bên trong.
      const override = partOpacity?.[groupId];
      const baseOpacity = override ?? base.opacity;
      const baseTransparent = override !== undefined ? true : base.transparent;
      const baseDepthWrite = override !== undefined ? false : base.depthWrite;
      if (!selected) {
        material.color.copy(base.color);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = base.emissiveIntensity;
        material.opacity = baseOpacity;
        material.transparent = baseTransparent;
        material.depthWrite = baseDepthWrite;
      } else if (groupId === selected) {
        material.color.copy(base.color);
        material.emissive.set(accentById[groupId] ?? "#ffffff");
        material.emissiveIntensity = 0.65;
        material.opacity = baseOpacity;
        material.transparent = baseTransparent;
        material.depthWrite = baseDepthWrite;
      } else {
        // Mờ bằng CẢ màu tối đi lẫn opacity — chỉ hạ opacity thì các lớp
        // hình học chồng nhau vẫn cộng alpha về gần như cũ (bài học từ đám
        // ribosome của trang Tế bào động vật).
        material.color.copy(base.color).multiplyScalar(0.3);
        material.emissive.copy(base.emissive);
        material.emissiveIntensity = base.emissiveIntensity;
        material.opacity = baseOpacity * 0.1;
        material.transparent = true;
        material.depthWrite = false;
      }
      material.needsUpdate = true;
    }
  }, [selected, scene, accentById, partOpacity]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // R3F vẫn bắn onClick sau thao tác kéo xoay — chỉ tính là bấm chọn khi
    // con trỏ gần như đứng yên (delta là số pixel đã di chuyển).
    if (e.delta > 6) return;
    const gid = e.object.userData.groupId as string | undefined;
    // Mô hình một khối (`cell`) không có phần để chọn — bấm vào nó không
    // làm gì, tránh highlight vô nghĩa. Phần ngoài danh sách chọn được
    // của chế độ hiện tại (vành bào tương ở NK) cũng vậy.
    if (
      gid &&
      gid !== "cell" &&
      (!selectablePartIds || selectablePartIds.includes(gid))
    ) {
      e.stopPropagation();
      onSelect(gid);
    }
  };

  return <primitive object={scene} onClick={handleClick} />;
}
